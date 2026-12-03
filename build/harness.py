"""Shared plumbing for the Playwright suites (build/t*.py).

Run one suite with `python build/t3.py`, or all of them with `python build/run_tests.py`.
Screenshots and exported files go to <system temp>/folio-tests/; set FOLIO_TEST_OUT to use another folder.
"""
import json, os, pathlib, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUBLIC_FILE = ROOT / 'dist' / 'Folio_Studio.html'          # the release that is shared: the PEACH kit's pages and illustrations, none of its character text
PEACH_FILE = ROOT / 'dist' / 'Folio_Studio_PEACH.html'     # the owner's own copy: the same plus the character text (only on a machine that has private/peach/)
# FOLIO_EDITION = public | peach picks which one a suite tests. Left unset, a machine with the kit tests that, and anywhere else (CI) the public one.
EDITION = os.environ.get('FOLIO_EDITION') or ('peach' if PEACH_FILE.is_file() else 'public')
if EDITION not in ('public', 'peach') or (EDITION == 'peach' and not PEACH_FILE.is_file()):
    sys.exit('FOLIO_EDITION must be "public", or "peach" on a machine with private/peach/ (python build/build.py makes dist/Folio_Studio_PEACH.html)')
# Words that must appear nowhere (build/build.py, t25, t26), kept in the git-ignored private folder so no project file contains them.
def _forbidden():
    try: return [w for w in json.loads((ROOT / 'private' / 'forbidden-names.json').read_text(encoding='utf-8')) if isinstance(w, str) and len(w) >= 3]
    except (OSError, ValueError): return []
FORBIDDEN = _forbidden()
COPY = EDITION == 'peach'   # the kit's character text ("Fill with original PEACH copy"): only in the owner's own copy
PEACH = True               # the kit itself (its pages, the PEACH theme, the Summertime illustrations) is in every edition now
APP = (PEACH_FILE if COPY else PUBLIC_FILE).as_uri()
# The start-screen card the suites that need a ready-made multi-element page use: the 13 PEACH pages.
KIT_CARD = '.hkind:has-text("PEACH Summertime kit")'
FIXTURES = ROOT / 'build' / 'fixtures'
ART = str(FIXTURES / 'art.png')    # generated test illustration (fixtures/make_art.py)
FONTS = FIXTURES / 'fonts'         # open-licence fonts, see fixtures/README.md
OUT = pathlib.Path(os.environ.get('FOLIO_TEST_OUT') or pathlib.Path(tempfile.gettempdir()) / 'folio-tests')
OUT.mkdir(parents=True, exist_ok=True)
SP = str(OUT) + os.sep             # the suites write their files as SP+'name.png'

for _s in (sys.stdout, sys.stderr): _s.reconfigure(encoding='utf-8', errors='replace')  # Windows consoles default to cp1252

_failed, _warned = [], []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m, flush=True)
    if not c: _failed.append(m)

def watch(pg):
    """Collect page errors and console errors; console warnings are listed but don't fail the suite."""
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
    def on_console(m):
        if m.type == 'error': errs.append('console.error: ' + m.text)
        elif m.type == 'warning': _warned.append('console.warning: ' + m.text)
    pg.on('console', on_console)
    return errs

async def open_blank(browser, watched, viewport=(1440, 900), helpers=None):
    """A fresh tab with an empty Blank-page project open (start-screen tour skipped), ready for a test. `helpers` is JavaScript to run in it."""
    pg = await (await browser.new_context(viewport={'width': viewport[0], 'height': viewport[1]})).new_page()
    watched.append(watch(pg))
    await pg.goto(APP); await pg.wait_for_timeout(1500)
    await pg.click('.hkind:has-text("Blank page")'); await pg.click('text=Create project'); await pg.wait_for_timeout(1200)
    if await pg.locator('.tourcard').count(): await pg.click('.tourcard .btn >> text=Skip')
    if helpers: await pg.evaluate(helpers)
    return pg

# What the suites expect to find in page 1's headline after fill_copy (the kit's own first character, or a stand-in where there's no character text).
def _first_character():
    """The first page's character, read from the private text (so no character's name is written into the project)."""
    return json.loads((ROOT / 'private' / 'peach' / 'peach_copy.json').read_text(encoding='utf-8'))[0]['character'].upper()
HEAD = _first_character() if COPY else 'MIRA'
async def fill_copy(pg, wait=300):
    """Put real words on page 1. In the owner's copy that's the kit's original text; the release has none, so a name and a bio are typed in."""
    if COPY: await pg.click('text=Fill with original PEACH copy')
    else:
        await pg.evaluate(r"""folio.mutate(() => { const els = folio.P.pages[0].elements;
            const hd = els.find(e => e.role === 'headline'), bd = els.find(e => e.role === 'body');
            if (hd) hd.text = 'Mira'; if (bd) bd.text = 'A short bio that sits in the body text.\n\nA second paragraph, so there is more than one.'; }, null, { structure: true })""")
    await pg.wait_for_timeout(wait)

def skip(why):
    print('SKIP ' + why, flush=True)
    sys.exit(0)

def finish(errs=()):
    """Print the verdict and exit non-zero on any FAIL or console error."""
    for w in _warned: print('WARN ' + w)
    for e in errs: print('ERROR ' + e)
    print('no console errors' if not errs else '%d console error(s)' % len(errs), flush=True)
    sys.exit(1 if errs or _failed else 0)
