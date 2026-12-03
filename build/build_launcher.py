"""Make the zip friends unpack and double-click: dist/Folio-<version>.zip.

    python build/build_launcher.py

It holds the release of Folio (built here from src/: the PEACH kit, never its private character text), the launcher (src/launcher/launch.py, Python's
standard library only), a start script for each system, and a short README. Mac and Linux need the scripts marked executable, which a
zip made on Windows normally loses, so the permissions are written into the archive. Dates are fixed, so the same source always
makes the same zip.
"""
import pathlib, re, sys, zipfile
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import build as B

R, L = B.R, B.R / 'src' / 'launcher'
DATE = (2024, 1, 1, 0, 0, 0)
EXEC = {'start-macos.command', 'start-linux.sh'}


def version():
    return re.search(r"const APP_VERSION = '([^']+)'", (B.src / 'release.js').read_text(encoding='utf-8')).group(1)


def contents():
    """(path inside the zip, bytes, executable) for everything in it."""
    page = B.build('public').encode('utf-8')
    assert b'const TEMPLATES=[];' not in page and b'const PEACH_COPY=[];' in page, 'the launcher zip must hold the release: the PEACH kit, without its character text'
    def text(name, crlf=False):
        t = (L / name).read_text(encoding='utf-8').replace('\r\n', '\n')
        return (t.replace('\n', '\r\n') if crlf else t).encode('utf-8')   # a .bat wants Windows line endings; the rest want plain ones
    return [
        ('Folio/README.txt', text('README.txt', crlf=True), False),
        ('Folio/start-windows.bat', text('start-windows.bat', crlf=True), False),
        ('Folio/start-macos.command', text('start-macos.command'), True),
        ('Folio/start-linux.sh', text('start-linux.sh'), True),
        ('Folio/Folio_files/launch.py', text('launch.py'), False),
        ('Folio/Folio_files/Folio_Studio.html', page, False),
    ]


def build_zip(path):
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        for name, data, executable in contents():
            info = zipfile.ZipInfo(name, DATE)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 3                                    # Unix, so the permission bits below are honoured
            info.external_attr = (0o100755 if executable else 0o100644) << 16
            z.writestr(info, data)


if __name__ == '__main__':
    out = R / 'dist' / f'Folio-{version()}.zip'
    out.parent.mkdir(exist_ok=True)
    build_zip(out)
    print(out, out.stat().st_size, 'bytes')
