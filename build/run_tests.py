"""Build dist/Folio_Studio.html, then run every Playwright suite (build/t*.py).
Exits non-zero if a suite crashes, prints a FAIL line, or logs a console error.

    python build/run_tests.py              build, then run all suites (on both editions where this machine has the PEACH kit)
    python build/run_tests.py t3 t10       only these suites
    python build/run_tests.py --no-build   test dist/ as it stands
    python build/run_tests.py --edition public    only the public edition (what is shared, and all CI has)

There are two editions of the app (build/build.py): the public one, and the private one with the PEACH kit in it, built only
where private/peach/ exists. Every suite has to pass on both; a few checks only apply to one of them and say so.

One-time setup:  pip install -r build/requirements.txt   then   playwright install chromium
Screenshots and exports go to <system temp>/folio-tests/ (set FOLIO_TEST_OUT to change that).
"""
import argparse, os, pathlib, subprocess, sys, threading, time
from harness import OUT, PEACH_FILE

B = pathlib.Path(__file__).resolve().parent
ROOT = B.parent
SETUP = 'One-time setup:\n  pip install -r build/requirements.txt\n  playwright install chromium'


def preflight():
    try:
        from playwright.sync_api import sync_playwright
        import PIL  # noqa: F401  (t4 and t5 need it)
    except ImportError as e:
        sys.exit(f'Missing Python package: {e.name}\n{SETUP}')
    with sync_playwright() as p:
        try: p.chromium.launch().close()
        except Exception as e: sys.exit(f'Playwright could not start Chromium:\n{e}\n\n{SETUP}')


def pick(names):
    found = sorted(B.glob('t[0-9]*.py'), key=lambda p: int(p.stem[1:]))
    if not names: return found
    want = {n[:-3] if n.endswith('.py') else n for n in names}
    missing = want - {p.stem for p in found}
    if missing: sys.exit('No such suite: ' + ', '.join(sorted(missing)))
    return [p for p in found if p.stem in want]


def run_suite(path, timeout, edition):
    t0, lines = time.time(), []
    proc = subprocess.Popen([sys.executable, '-u', str(path)], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            text=True, encoding='utf-8', errors='replace', env={**os.environ, 'PYTHONUTF8': '1', 'FOLIO_EDITION': edition})
    def pump():
        for line in proc.stdout:
            lines.append(line.rstrip('\r\n')); print('   ' + lines[-1], flush=True)
    t = threading.Thread(target=pump, daemon=True); t.start()
    try: code = proc.wait(timeout=timeout)
    except subprocess.TimeoutExpired: proc.kill(); code = None
    t.join(10)
    fails = [l for l in lines if l.startswith('FAIL ')]
    errors = [l for l in lines if l.startswith('ERROR ')]
    if code is None: status = f'TIMEOUT after {timeout}s'
    elif fails or errors: status = 'FAILED'
    elif code != 0: status = f'CRASHED (exit {code})'
    elif any(l.startswith('SKIP ') for l in lines): status = 'skipped'
    else: status = 'ok'
    return dict(name=f'{path.stem}/{edition[:3]}', status=status, passed=sum(l.startswith('PASS ') for l in lines), fails=fails, errors=errors, secs=time.time() - t0)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('suites', nargs='*', help='suite names such as t3 (default: all)')
    ap.add_argument('--no-build', action='store_true', help='skip rebuilding dist/Folio_Studio.html')
    ap.add_argument('--edition', choices=['public', 'peach', 'both'], default='both', help='which edition to test (default: both where the PEACH kit is available, otherwise public)')
    ap.add_argument('--timeout', type=int, default=300, help='seconds allowed per suite (default 300)')
    a = ap.parse_args()
    chosen = pick(a.suites)
    preflight()
    if not a.no_build: subprocess.run([sys.executable, str(B / 'build.py')], check=True)
    have_peach = PEACH_FILE.is_file()
    editions = ['public', 'peach'] if a.edition == 'both' and have_peach else ['public'] if a.edition == 'both' else [a.edition]
    if 'peach' in editions and not have_peach: sys.exit('No PEACH edition here: it is built from private/peach/ (templates.json, peach_copy.json), which this machine does not have.')
    results = []
    for edition in editions:
        for path in chosen:
            print(f'\n== {path.stem} ({edition}) ==', flush=True)
            r = run_suite(path, a.timeout, edition); results.append(r)
            print(f'-- {r["name"]}: {r["status"]}', flush=True)
    print('\nSuite    Result                Checks  Time')
    for r in results: print(f'{r["name"]:<8} {r["status"]:<21} {r["passed"]:>6}  {r["secs"]:>4.0f}s')
    bad = [r for r in results if r['status'] not in ('ok', 'skipped')]
    for r in bad:
        print(f'\n{r["name"]}: {r["status"]}')
        for l in r['fails'] + r['errors']: print('  ' + l)
    print(f'\n{len(results) - len(bad)}/{len(results)} suites passed. Screenshots and exports: {OUT}')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
