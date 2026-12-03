import asyncio, json
from playwright.async_api import async_playwright
from harness import APP, ok, watch, finish
# Backing up everything and restoring it somewhere else (how projects move from the browser copy to the desktop app): one file with
# every project, its pictures, saved versions and the theme and layout libraries; restored into a separate browser profile that already
# has a project of its own (kept), a second restore changing nothing, a newer copy replacing an older one, and a hostile drawing cleaned.
PIC="""(async () => { const c = document.createElement('canvas'); c.width = 40; c.height = 40; const x = c.getContext('2d'); x.fillStyle = '#AA3300'; x.fillRect(0, 0, 40, 40);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); const a = await addAsset(blob, { kind: 'image', name: 'b' }); return a.id; })"""
async def fresh(b, watched):
    ctx=await b.new_context(viewport={'width':1440,'height':900},accept_downloads=True); pg=await ctx.new_page(); watched.append(watch(pg))
    await pg.goto(APP); await pg.wait_for_timeout(1500)
    await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
    if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
    return pg
async def main():
    watched=[]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        # ---- the old place: two projects, a picture, a saved version, a theme and a layout
        a=await fresh(b,watched); E=a.evaluate
        aid=await E(PIC+"()")
        await E("(aid => folio.mutate(() => { folio.P.name = 'First'; folio.P.pages[0].elements.push(newImage(100, 100, 400, 400, { asset: aid })); }, null, { structure: true }))",aid)
        await E("saveVersion('Before the edit')"); await E("folio.saveNow()")
        await E("(async () => { const p = makeProject('Second'); projects.push(p); await idbPut('projects', JSON.parse(JSON.stringify(p))); })()")
        await E("(() => { userThemes.push({ id: 'my-look', label: 'My look', colors: { paper: '#FFFFFF', key: '#111111', headline: '#CC0000', secondary: '#0000CC', tint: '#EEEEEE' }, fonts: { ...BASE_FONTS } }); saveUserThemes(); addUserLayout(layoutFromPage(folio.P.pages[0], 'My layout', false)); })()")
        await a.click('#projectBtn'); await a.wait_for_timeout(200)
        ok(await a.locator('.menu-pop >> text=Back up all projects…').count()==1 and await a.locator('.menu-pop >> text=Restore from a backup…').count()==1,'the project menu has Back up all projects and Restore from a backup')
        async with a.expect_download() as dl:
            await a.locator('.menu-pop >> text=Back up all projects…').click()
        d=await dl.value; path=await d.path(); data=json.loads(open(path,encoding='utf-8').read())
        ok(d.suggested_filename.startswith('Folio backup ') and d.suggested_filename.endswith('.folio-backup.json'),'it downloads “%s”'%d.suggested_filename)
        names=sorted(x['name'] for x in data['projects'])
        ok(data['format']=='FOLIO-BACKUP-1' and names==['First','Second'],'with every project in it: %s'%names)
        ok(any(x['id']==aid for x in data['assets']) and any(len(x.get('versions') or [])==1 for x in data['projects']),'their pictures and saved versions')
        ok(any(t['id']=='my-look' for t in data['themes']) and any(L['name']=='My layout' for L in data['layouts']),'and your themes and layouts')
        # ---- the new place: a separate profile with a project of its own
        c=await fresh(b,watched); C=c.evaluate
        await C("folio.mutate(() => { folio.P.name = 'Already here'; }, null, { structure: true })"); await C("folio.saveNow()")
        await C("(async t => importProjectFile(new File([t], 'backup.folio-backup.json')))", json.dumps(data))   # (what Open file… and Restore from a backup… call)
        await c.wait_for_timeout(1500)
        have=sorted(await C("projects.map(p => p.name)"))
        ok(have==['Already here','First','Second'],'restoring adds the two projects and keeps the one already there: %s'%have)
        ok('2 projects added' in await C("document.getElementById('toast').textContent"),'and says so: %s'%await C("document.getElementById('toast').textContent"))
        ok(await C("(id => !!assets.get(id))",aid) and await C("userThemes.some(t => t.id === 'my-look') && userLayouts.some(L => L.name === 'My layout')"),'the picture, the theme and the layout come too')
        ok(await C("(projects.find(p => p.name === 'First').versions || []).length")==1,'so does the saved version')
        # restoring again changes nothing
        await C("(async t => importProjectFile(new File([t], 'b.json')))", json.dumps(data)); await c.wait_for_timeout(800)
        ok(len(await C("projects"))==3 and await C("userThemes.filter(t => t.id === 'my-look').length")==1,'restoring the same backup again doubles nothing')
        ok('already here' in await C("document.getElementById('toast').textContent"),'it says they are already here')
        # a newer copy in a backup replaces an older one; an older one doesn't
        newer=json.loads(json.dumps(data)); fp=[x for x in newer['projects'] if x['name']=='First'][0]; fp['updatedAt']=fp['updatedAt']+100000; fp['pages'][0]['name']='Changed later'
        await C("(async t => importProjectFile(new File([t], 'b.json')))", json.dumps(newer)); await c.wait_for_timeout(800)
        ok(await C("projects.find(p => p.name === 'First').pages[0].name")=='Changed later','a newer copy of a project replaces the older one')
        await C("(async t => importProjectFile(new File([t], 'b.json')))", json.dumps(data)); await c.wait_for_timeout(800)
        ok(await C("projects.find(p => p.name === 'First').pages[0].name")=='Changed later','an older copy doesn’t')
        # a hostile drawing in a backup is cleaned
        bad=json.loads(json.dumps(data)); bp=bad['projects'][0]; bp['id']='hostile'; bp['name']='Hostile'; bp['updatedAt']=1; bp['symbols']={'x':{'markup':'<g><script>window.__pwned=1</script><circle r="5" onload="window.__pwned=2"/></g>','palette':{}}}
        await C("(async t => importProjectFile(new File([t], 'b.json')))", json.dumps(bad)); await c.wait_for_timeout(800)
        mk=await C("projects.find(p => p.id === 'hostile').symbols.x.markup")
        ok('<script' not in mk and 'onload' not in mk,'a drawing with a script in it arrives cleaned')
        await b.close()
    return [e for l in watched for e in l]
finish(asyncio.run(main()))
