import base64, json, pathlib, re, sys
from urllib.parse import quote
R =pathlib.Path(__file__).resolve().parent.parent
src = R / 'src'; b = R / 'build'
KIT = R / 'src' / 'peach'             # the PEACH kit's 13 pages and Summertime illustrations: in every edition
PRIVATE = R / 'private' / 'peach'   # the kit's character text (peach_copy.json): git-ignored, only in the owner's own copy
JS = ['core.js','fonts.js','color.js','layouts.js','packs.js','canvas.js','panels.js','dialogs.js','export.js','files.js','design.js','library.js','release.js','pwa.js','insert.js','pieces.js','images.js','comics.js','samples.js','home.js','main.js']
def read(p): return p.read_text(encoding='utf-8')  # explicit: Windows would otherwise read cp1252
def js_json(o): return json.dumps(o, ensure_ascii=False, separators=(',',':')).replace('</', '<\\/')
def peach_copy():
    """The kit's character text for the owner's own copy, or None on a machine that doesn't have it."""
    c = PRIVATE/'peach_copy.json'
    return json.loads(read(c)) if c.is_file() else None
# Words that must never appear in a built file. They're kept in private/forbidden-names.json (git-ignored, never published), so no file
# in the project contains them in any form; a machine without it builds without this step (t25 says so).
def never_words():
    try: return [w for w in json.loads(read(PRIVATE.parent / 'forbidden-names.json')) if isinstance(w, str) and len(w) >= 3]
    except (OSError, ValueError): return []
NEVER = never_words()
def unspell(js):
    """Long base64 runs (the embedded fonts and paper texture) can spell any short word by chance. Where one spells a word in NEVER,
    write its third letter as a JavaScript escape (\\xHH): the string's value is exactly the same, and the file never shows the word."""
    if not NEVER: return js
    words = re.compile('|'.join(re.escape(w) for w in NEVER), re.I)
    def fix(run): return words.sub(lambda m: m.group(0)[:2] + '\\x%02x' % ord(m.group(0)[2]) + m.group(0)[3:], run.group(0))
    return re.sub(r'[A-Za-z0-9+/=]{200,}', fix, js)
def build(edition='public'):
    """Every edition has the PEACH kit: its 13 pages, the PEACH theme and the Summertime illustrations (TEMPLATES).
    'public' is the release that gets shared: no character text (PEACH_COPY is empty and "Fill with original PEACH copy" is hidden).
    'peach' is the owner's own copy: the same app plus the character text from private/peach/."""
    templates = json.loads(read(KIT/'templates.json'))
    copy = (peach_copy() or sys.exit('No character text in private/peach/peach_copy.json')) if edition == 'peach' else []
    grain = read(b/'grain.txt').strip()
    fonts = json.loads(read(src/'fonts'/'fonts.json'))   # the bundled fonts (build/fetch_fonts.py): embedded as base64, with their licence texts
    kinds = {'.woff2': ('font/woff2', 'woff2'), '.woff': ('font/woff', 'woff'), '.otf': ('font/otf', 'opentype'), '.ttf': ('font/ttf', 'truetype')}   # what exports declare for each file
    def face(f):
        o = {k: f[k] for k in ('family', 'style', 'weight', 'stretch') if k in f}
        mime, fmt = kinds[pathlib.Path(f['file']).suffix.lower()]
        if fmt != 'woff2': o['mime'], o['format'] = mime, fmt
        return {**o, 'data': base64.b64encode((src/'fonts'/f['file']).read_bytes()).decode('ascii')}
    bundled = [face(f) for f in fonts['fonts']]
    licences = {f['family']: read(src/'fonts'/'licences'/f['licence']).strip() for f in fonts['fonts']}
    data = unspell(f"const TEMPLATES={js_json(templates)};\nconst PEACH_COPY={js_json(copy)};\nconst GRAIN={js_json(grain)};\n"
            f"const BUNDLED_FONTS={js_json(bundled)};\nconst BUNDLED_ALIASES={js_json(fonts['aliases'])};\nconst BUNDLED_LICENCES={js_json(licences)};\n")
    js = data + '\n'.join(read(src/f) for f in JS)
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Folio page studio</title>
<meta name="description" content="Local editorial page studio. Nothing is uploaded.">
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,{quote(read(src/'site'/'icon.svg').strip())}">
<style>
{read(src/'style.css')}
</style></head><body>
{read(src/'body.html')}
<script>
{js}
</script></body></html>"""
if __name__ == '__main__':
    out = R/'dist'
    out.mkdir(exist_ok=True)
    editions = [('public', 'Folio_Studio.html')] + ([('peach', 'Folio_Studio_PEACH.html')] if peach_copy() else [])
    for edition, name in editions:
        data = build(edition).encode('utf-8')
        (out/name).write_bytes(data)  # bytes, not write_text: Windows would turn every newline into CR LF
        print(out/name, len(data), 'bytes')
