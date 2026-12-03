# Folio page studio: building and testing

Notes for working on Folio itself. The user-facing README is the one at the top of the repository.

A local-first page studio for illustrated editorial pages: character profiles, zines and magazines, posters, social posts. It runs as one self-contained HTML file; nothing is uploaded.

- **Use it:** open `dist/Folio_Studio.html` in Chrome or Edge (Firefox and Safari work, but save by downloading).

## Build and test

The app has no dependencies. Only the tests do, so set those up once:

```
pip install -r build/requirements.txt
playwright install chromium
```

Then, from the repo root:

```
python build/build.py        # src/ → dist/Folio_Studio.html
python build/run_tests.py    # rebuilds, runs every suite, exits non-zero on any FAIL or console error
```

`dist/Folio_Studio.html` is the edition that gets shared. On a machine that has the owner's private `private/peach/` folder, the build also makes `dist/Folio_Studio_PEACH.html` with that kit in it, and the tests run on both (`--edition public` runs only the shared one). Everyone else only ever gets the shared edition.

Use `python3` instead of `python` on macOS and Linux. Screenshots from the tests land in your system temp folder under `folio-tests/`.
