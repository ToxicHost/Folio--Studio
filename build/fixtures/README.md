# Test fixtures

Used by the Playwright suites (`build/t*.py`). Nothing in this folder is part of the app or ends up in `dist/Folio_Studio.html`.

| File | What it is | Used by |
|---|---|---|
| `art.png` | 1200×1800 test illustration. Ours: drawn by `make_art.py`, no third-party content. | t4, t8 |
| `fonts/` | Open-licence fonts for the font-upload test (details below). | t2 |
| `PEACH_Page_Editor.html` | **Not included.** The original PEACH editor. t5 uses it if it's here (or at `PEACH_KIT_HTML`) and skips otherwise. Git-ignored. | t5 |

## Fonts

The three families are the ones the PEACH theme asks for (body, sans, calligraphy), so the test can check that uploading them counts as "added". Files are unmodified copies from the sources below.

| File | Source | Licence |
|---|---|---|
| `eb-garamond-latin-400-normal.woff2`<br>`eb-garamond-latin-400-italic.woff2` | npm [`@fontsource/eb-garamond@5.3.0`](https://www.npmjs.com/package/@fontsource/eb-garamond), `files/` | SIL Open Font License 1.1, see `LICENSE-EB-Garamond-OFL.txt` |
| `lato-latin-400-normal.woff2`<br>`lato-latin-700-normal.woff2` | npm [`@fontsource/lato@5.3.0`](https://www.npmjs.com/package/@fontsource/lato), `files/` | SIL Open Font License 1.1, see `LICENSE-Lato-OFL.txt` |
| `Z003-MediumItalic.otf` | [URW++ base35 fonts](https://github.com/ArtifexSoftware/urw-base35-fonts), `fonts/` (fetched 2026-10-04) | **AGPL-3.0 with a font exception**, see `LICENSE-URW-Z003.txt` and `COPYING-AGPL-3.0.txt` |

About Z003: the exception lets you embed the font in a PostScript or PDF document without the document becoming AGPL. It doesn't say anything about shipping the font inside a web app. So this file stays here, as a separate test-only file with its licence next to it, and **must not be bundled into the app** without checking the licence first (plan item 6.2).

SHA-256, so you can tell if a file was changed:

```
912929dba0faab5e151849ea5e988adba3080ad6d2bcc4dbff27aa427896498d  eb-garamond-latin-400-normal.woff2
fc5851c4466e73bec048bb62d65f8abadf70d602816687e6d364214e35fa8abb  eb-garamond-latin-400-italic.woff2
918b7dc3e2e2d015c16ce08b57bcb64d2253bafc1707658f361e72865498e537  lato-latin-400-normal.woff2
c447dd7677b419db7b21dbdfc6277c7816a913ffda76fd2e52702df538de0e49  lato-latin-700-normal.woff2
a04947e59fc9339ea3c4b34c31fd46764f22af7512afc2c074ce190e79ed7a09  Z003-MediumItalic.otf
```
