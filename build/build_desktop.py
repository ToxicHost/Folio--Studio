"""Make the desktop app (desktop/, Electron) into Windows installers, one per edition.

    python build/build_desktop.py              # both editions where the private one exists, else the public one
    python build/build_desktop.py public       # only the release ("Folio", with the PEACH kit)
    python build/build_desktop.py peach        # only the owner's copy ("Folio Private": the release plus the kit's character text)
    python build/build_desktop.py --prepare public   # only copy the page in (for `npm start` in desktop/, and the tests)

It builds the single files first (build.py), copies the edition's page and the icon into desktop/app/, and runs electron-builder,
which writes dist/desktop/<Name> Setup <version>.exe. One-time setup: Node.js, then `npm install` in desktop/.
The installers are unsigned: Windows shows "Windows protected your PC" the first time (More info, then Run anyway)."""
import json, pathlib, re, shutil, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DESK = ROOT / 'desktop'
EDITIONS = {
    'public': {'file': 'Folio_Studio.html', 'name': 'Folio', 'appId': 'app.folio.studio', 'peach': False},
    'peach': {'file': 'Folio_Studio_PEACH.html', 'name': 'Folio Private', 'appId': 'app.folio.private', 'peach': True},   # the owner's copy: the release plus the kit's character text
}


def version():
    """The app's version, from APP_VERSION in src/release.js ('1.4' becomes 1.4.0)."""
    v = re.search(r"APP_VERSION\s*=\s*'([\d.]+)'", (ROOT / 'src' / 'release.js').read_text(encoding='utf-8')).group(1)
    return '.'.join((v.split('.') + ['0', '0'])[:3])


def prepare(ed):
    """Put the edition's page, its name and the icon where main.js looks for them."""
    e = EDITIONS[ed]
    src = ROOT / 'dist' / e['file']
    if not src.is_file(): sys.exit(f'{src} is missing (the {ed} edition needs ' + ('private/peach/peach_copy.json' if e['peach'] else 'build.py') + ')')
    app = DESK / 'app'
    shutil.rmtree(app, ignore_errors=True); app.mkdir(parents=True)
    (app / 'index.html').write_bytes(src.read_bytes())
    (app / 'edition.json').write_text(json.dumps({'name': e['name'], 'peach': e['peach']}), encoding='utf-8')
    shutil.copyfile(ROOT / 'src' / 'site' / 'icon-512.png', DESK / 'icon.png')
    return e


def package(ed):
    e = prepare(ed)
    config = {
        'appId': e['appId'], 'productName': e['name'], 'copyright': 'Folio page studio',
        'directories': {'output': str(ROOT / 'dist' / 'desktop'), 'buildResources': str(DESK)},
        'files': ['main.js', 'preload.js', 'inbox.js', 'icon.png', 'app/**', 'package.json'],
        'extraMetadata': {'version': version(), 'name': 'folio-' + ed, 'description': e['name'], 'main': 'main.js'},
        'icon': 'icon.png', 'artifactName': '${productName} Setup ${version}.${ext}',
        'win': {'target': [{'target': 'nsis', 'arch': ['x64']}], 'icon': 'icon.png'},
        'nsis': {'oneClick': False, 'perMachine': False, 'allowToChangeInstallationDirectory': True, 'createDesktopShortcut': True, 'createStartMenuShortcut': True, 'shortcutName': e['name'], 'uninstallDisplayName': e['name']},
        'npmRebuild': False,
    }
    cfg = DESK / f'builder-{ed}.json'
    cfg.write_text(json.dumps(config, indent=1), encoding='utf-8')
    try:
        npx = 'npx.cmd' if sys.platform == 'win32' else 'npx'
        subprocess.run([npx, 'electron-builder', '--win', '--config', str(cfg)], cwd=DESK, check=True)
    finally: cfg.unlink(missing_ok=True)
    out = ROOT / 'dist' / 'desktop' / f"{e['name']} Setup {version()}.exe"
    print(out, f'{out.stat().st_size // (1024 * 1024)} MB' if out.exists() else '(not found)')


if __name__ == '__main__':
    args = sys.argv[1:]
    subprocess.run([sys.executable, str(ROOT / 'build' / 'build.py')], check=True)
    if args[:1] == ['--prepare']: prepare(args[1] if len(args) > 1 else 'public'); sys.exit(0)
    eds = args or [k for k in EDITIONS if (ROOT / 'dist' / EDITIONS[k]['file']).is_file()]
    for ed in eds: package(ed)
