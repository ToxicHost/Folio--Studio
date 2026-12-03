"""Builds site/, the hosted version of Folio: the same single file, plus what a browser needs to install it and run it offline.

    python build/build.py        # first: src/ -> dist/Folio_Studio.html
    python build/build_site.py   # then: dist/ -> site/

site/ holds index.html (the app, with the manifest link and the service worker registration added), Folio_Studio.html (the plain
single file, offered as a download), sw.js (with a fingerprint of the page, so each version gets its own cache), the manifest and the
icons. Put the folder on any static host; .github/workflows/pages.yml publishes it to GitHub Pages. The single file in dist/ itself is
untouched: opened from disk it has no manifest and no service worker."""
import hashlib, pathlib, shutil, sys
R = pathlib.Path(__file__).resolve().parent.parent
SRC = R / 'src' / 'site'
def build(out=None):
    out = pathlib.Path(out) if out else R / 'site'
    app = (R / 'dist' / 'Folio_Studio.html').read_text(encoding='utf-8')
    head = ('<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#2B272D">'
            '<link rel="apple-touch-icon" href="apple-touch-icon.png">')
    reg = "<script>if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});</script>"
    assert '</head>' in app and '</body>' in app
    index = app.replace('</head>', head + '</head>', 1)
    i = index.rindex('</body>'); index = index[:i] + reg + index[i:]
    build_id = hashlib.sha1(index.encode('utf-8')).hexdigest()[:10]
    if out.exists(): shutil.rmtree(out)
    out.mkdir(parents=True)
    (out / 'index.html').write_bytes(index.encode('utf-8'))               # bytes: no \r\n surprises on Windows
    (out / 'Folio_Studio.html').write_bytes(app.encode('utf-8'))
    (out / 'sw.js').write_bytes((SRC / 'sw.js').read_text(encoding='utf-8').replace('__BUILD__', build_id).encode('utf-8'))
    for name in ['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']:
        shutil.copyfile(SRC / name, out / name)
    (out / '.nojekyll').write_bytes(b'')                                   # GitHub Pages: serve every file as it is
    return out, build_id
if __name__ == '__main__':
    out, build_id = build(sys.argv[1] if len(sys.argv) > 1 else None)
    print(out, 'build', build_id)
