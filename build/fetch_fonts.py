"""Downloads the fonts Folio bundles (src/fonts/), from Google Fonts, and the licence text each family ships with.

    python build/fetch_fonts.py                         all families (only needed to refresh them)
    python build/fetch_fonts.py "Comic Neue" Bangers    just those families, leaving the other files and manifest entries as they are

Only needed to refresh them: the files are committed. All the families are under the SIL Open Font License 1.1, which allows embedding
them in software like this as long as the licence text travels with them (the Help menu's "Fonts and licences" shows it, and
src/fonts/licences/ keeps the files). The woff2 files are Google's Latin-alphabet subsets: Western European languages, no Cyrillic, Greek
or Vietnamese. src/fonts/fonts.json says what each file is and where it came from; build/build.py reads it.

Display faces that only come in one weight (Anton, Archivo Black, DM Serif Display) are declared as covering every weight, so the browser
never fakes a bolder one over them."""
import hashlib, json, pathlib, re, sys, urllib.request
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
OUT = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'fonts'
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'   # Google serves woff2 to current browsers
FAMILIES = [  # (family, google query, repo folder, weight to declare for 400-only display faces)
    ('Anton', 'Anton', 'anton', '100 900'),
    ('Archivo Black', 'Archivo+Black', 'archivoblack', '100 900'),
    ('Playfair Display', 'Playfair+Display:ital,wght@0,400..900;1,400..900', 'playfairdisplay', None),
    ('DM Serif Display', 'DM+Serif+Display:ital@0;1', 'dmserifdisplay', '100 900'),
    ('Space Grotesk', 'Space+Grotesk:wght@300..700', 'spacegrotesk', None),
    ('Inter', 'Inter:wght@100..900', 'inter', None),
    ('EB Garamond', 'EB+Garamond:ital,wght@0,400..800;1,400..800', 'ebgaramond', None),
    ('Lato', 'Lato:ital,wght@0,400;0,700;1,400;1,700', 'lato', None),
    ('Noto Serif Display', 'Noto+Serif+Display:wdth,wght@62.5..100,100..900', 'notoserifdisplay', None),
    ('Comic Neue', 'Comic+Neue:ital,wght@0,400;0,700;1,400;1,700', 'comicneue', None),   # lettering for comics: dialogue
    ('Bangers', 'Bangers', 'bangers', '100 900'),                                          # lettering for comics: sound effects
]
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60).read()
def main(only):
    (OUT / 'licences').mkdir(parents=True, exist_ok=True)
    prev = json.loads((OUT / 'fonts.json').read_text(encoding='utf-8')) if (OUT / 'fonts.json').is_file() else None
    old = prev if only else None
    files = [f for f in old['fonts'] if f['family'] not in only] if old else [f for f in (prev or {}).get('fonts', []) if f.get('manual')]   # fonts added by hand (Purisa, Z003) aren't on Google Fonts: keep them
    for family, query, folder, declare in FAMILIES:
        if only and family not in only: continue
        css = get('https://fonts.googleapis.com/css2?family=%s&display=swap' % query).decode('utf-8')
        for subset, body in re.findall(r'/\*\s*([\w-]+)\s*\*/\s*@font-face\s*\{(.*?)\}', css, re.S):
            if subset != 'latin': continue
            style = re.search(r'font-style:\s*(\w+)', body).group(1)
            weight = re.search(r'font-weight:\s*([^;]+);', body).group(1).strip()
            stretch = re.search(r'font-stretch:\s*([^;]+);', body)
            url = re.search(r'url\((https[^)]+)\)', body).group(1)
            data = get(url)
            slug = family.lower().replace(' ', '-')
            name = '%s-%s-%s%s.woff2' % (slug, style, weight.replace(' ', '-'), '-wdth' if stretch else '')
            (OUT / name).write_bytes(data)
            entry = {'family': family, 'file': name, 'style': style, 'weight': declare or weight, 'licence': folder + '-OFL.txt', 'source': url, 'sha256': hashlib.sha256(data).hexdigest()}
            if stretch: entry['stretch'] = stretch.group(1).strip()
            files.append(entry)
            print('%-20s %-7s %-9s %6.1f KB  %s' % (family, style, entry['weight'], len(data) / 1024, name))
        lic = get('https://raw.githubusercontent.com/google/fonts/main/ofl/%s/OFL.txt' % folder)
        (OUT / 'licences' / ('%s-OFL.txt' % folder)).write_bytes(lic.replace(b'\r\n', b'\n'))
    # PEACH's headline font is the Extra Condensed Black instance of Noto Serif Display: the same file, with the axes pinned
    aliases = old['aliases'] if old else [{'family': 'Noto Serif Display', 'alias': 'Noto Serif Display ExtraCondensed Black', 'weight': '900', 'stretch': '62.5%'}]
    manifest = {'note': (prev or {}).get('note') or 'Fonts bundled into Folio; see build/fetch_fonts.py. Licence: SIL Open Font License 1.1 (licences/).', 'fonts': files, 'aliases': aliases}
    (OUT / 'fonts.json').write_text(json.dumps(manifest, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
    print('%d files, %.0f KB' % (len(files), sum((OUT / f['file']).stat().st_size for f in files) / 1024))
if __name__ == '__main__':
    wanted = set(sys.argv[1:])
    unknown = wanted - {f[0] for f in FAMILIES}
    if unknown: sys.exit('Not one of the bundled families: ' + ', '.join(sorted(unknown)))
    main(wanted)
