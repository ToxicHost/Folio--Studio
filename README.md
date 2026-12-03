# Folio 1.4

**A page studio for illustrated pages: character profiles, zines and magazines, posters and prints, comics and manga, and social posts.**

![Folio's editor with a zine cover open: the Pages panel on the left, the inspector on the right](docs/images/editor-zine.png)

You bring the art. Folio gives you the page around it: layouts, type, colour themes, frames, balloons, textures and effects, and exports that are ready to post or print.

It works like the layout tools you may already know. Pages, layers, groups, guides, handles and keyboard shortcuts are where you'd expect them, so if you've used Photoshop you'll feel at home quickly.

> **Nothing leaves your computer.** Folio has no accounts and no sign-in, it doesn't need the internet, and it never uploads anything. Your projects, pictures and fonts stay on your own machine.

---

## What you can make

- **Character profiles**: art, a name, a short bio and a pull quote.
- **Zines and magazines**: covers, features and articles, and printable booklets.
- **Posters and prints**: one big page built around your art.
- **Comics and manga**: panel pages, balloons, captions and sound effects.
- **Social posts**: portrait (1080 × 1350), square and story sizes.
- **The PEACH Summertime kit**: 13 character-profile pages with their own theme, illustrations and fonts, ready to make your own.

Or start from a blank page and build it your way.

---

## Get Folio

There are three ways to run Folio. They are the same app; pick the one that suits you.

### 1. The Windows app (easiest on Windows)

1. Download **Folio-Setup-1.4.0.exe** from the [latest release](https://github.com/ToxicHost/Folio--Studio/releases/latest).
2. Double-click it. Windows will probably say **"Windows protected your PC"**. That's because the installer isn't signed with a paid certificate, not because anything is wrong. Click **More info**, then **Run anyway**.
3. Choose where to install it (or keep the suggestion). You get a desktop shortcut and a Start menu entry.

Folio opens in its own window. To update later, run the new installer; your projects stay where they are.

### 2. The launcher zip (Windows, macOS and Linux)

For people who already have **Python 3** (if you run Stable Diffusion tools, you almost certainly do).

1. Download **Folio-1.4.zip** from the [latest release](https://github.com/ToxicHost/Folio--Studio/releases/latest) and unzip it anywhere.
2. Start it:
   - **Windows:** double-click `start-windows.bat`
   - **macOS:** double-click `start-macos.command` (the first time, if macOS refuses because it came from the internet: right-click it, choose **Open**, then **Open** again)
   - **Linux:** run `./start-linux.sh` (if it won't run: `chmod +x start-linux.sh`)

Folio opens in its own window using Chrome, Edge, Brave or Chromium, whichever you have. Close that window and Folio quits. Nothing gets installed or downloaded.

If a start script won't run at all, open a terminal in the Folio folder and run:

```
python3 Folio_files/launch.py
```

(On Windows: `python Folio_files\launch.py`)

Your projects are kept in your user data folder, not in the unzipped folder, so you can move the folder or replace it with a newer version and lose nothing.

### 3. The single HTML file

Download **Folio_Studio.html** from the [latest release](https://github.com/ToxicHost/Folio--Studio/releases/latest) and open it in Chrome or Edge. That's it: the whole app is in that one file and runs offline.

This is the quickest way to try Folio, but it can't talk to Studio (see [Working with Studio](#working-with-studio)).

---

## Your first few minutes

![The start screen: "What are you making?" and "Try a sample"](docs/images/start-screen.png)

When Folio opens, the start screen asks **what you're making**. Double-click a card and you have a project with pages already laid out for it. Folio then opens the **Design tab**, where you choose the look.

Not sure where to start? **Try a sample** opens one of two finished projects of your own to poke around in: a four-page zine and a short two-page comic, with pictures Folio paints itself. Take them apart to see how they're built.

Help → **Take the tour** walks you round the screen, and Help → **Keyboard shortcuts** (or the **?** key) lists every shortcut.

---

## What's inside

### Pages and layouts

- Ready-made layouts in packs: Features & articles, Covers, Character profiles, Posters & prints, Social posts, Comic pages and PEACH Summertime. Every layout follows your theme's colours and fonts.
- **Try another layout** (in the page settings): your words and pictures move into each layout of the same size, one after another. One Ctrl+Z takes you back to your page.
- **Save any page as a layout** of your own, and share it with a friend as a file.
- **Master pages**: put page numbers, running heads and borders on one page and use it under all the others.
- The **Insert tab**: text styles, shapes, badges, frames, ornaments (including the Summertime illustrations), textures, comic balloons and your own saved pieces. Click one, or drag it onto the page.
- Layers you can hide, lock, rename and reorder; groups (Ctrl+G) you can move, resize and rotate as one, and double-click to edit inside.
- Smart guides that catch edges and show equal gaps, rulers you pull guides out of, margins and bleed for print.
- A **spread view** to see facing pages side by side.
- 200 steps of undo.

### Looks: themes and fonts

- Ten built-in themes: Studio, Pop, Riso Print, Mono Ink, Midnight Neon, Deep Forest, Coastal Paper, Citrus Modern, Night Garden and PEACH Summertime. Switch themes and every page follows.
- **Make your own theme**, customize a built-in one, or **make one from your art**: Folio picks a palette out of a picture.
- Share themes with friends as files.
- **Fonts come built in**, so a theme looks the same on every computer: Anton, Archivo Black, Bangers, Comic Neue, DM Serif Display, EB Garamond, Inter, Lato, Noto Serif Display, Playfair Display, Space Grotesk, Purisa and Z003.
- **Add your own fonts** (TTF, OTF, WOFF, WOFF2). They travel inside your project files and exports.
- Project swatches and a full colour picker with an eyedropper.

### Picture tools

- The **Images tab** keeps every picture you bring into a project. Click one to place it on the page or into the selected frame, or drag it onto a frame. It shows small thumbnails, so it stays quick with lots of big pictures.
- **Crop mode**: double-click a picture to move and zoom it inside its frame (the mouse wheel zooms).
- A readout of each picture's resolution at print size, so you know it will print sharp.
- Borders, mattes and rounded corners.
- Filters: black and white, duotone in your theme's colours, brightness and contrast.
- **Flip** left-right or up-down. A picture turns over inside its frame.
- Mark a frame as an **artwork slot** to export a foreground layer with a see-through window where the art goes.

### Text

- Full control of type: font, weight, size, leading, tracking, paragraph spacing, alignment (justify too), columns and stretch-to-width.
- Effects: outline (or outline only), highlight boxes behind each line, hard or soft shadow, and gradients.
- **Curved text**: bend a title into an arch or a smile.
- Put `*stars*` round words for **bold** and `_underscores_` for _italic_, or select them and press Ctrl+B or Ctrl+I.
- **Text styles**: make a named style from any text, use it on others, and change them all at once with Update.
- `{page}` and `{pages}` put page numbers into any text.

### Effects and textures

- **Blend modes** on every element: Multiply, Screen, Overlay, Soft light and the rest of Photoshop's list. They show while you work and in every export.
- **Clipping masks**, as in Photoshop: Ctrl+Alt+G (or Alt+click in Layers) clips something to the layer below, so a picture shows only inside a star, a circle or the letters of a title.
- **Drop shadows and outlines** on pictures, shapes, ornaments and groups. The outline follows what's drawn, so a cut-out character becomes a sticker.
- Shapes: star, burst, triangle, arrow, ribbon and speech bubble.
- **Insert → Textures**: screentone, halftone, hatching, crosshatch, speed lines, grain, paper mottle and a torn paper edge, in your theme's ink. Any texture can fade out.

### Comics

![A comic page with its panels filled and lettered, and Insert → Comics open](docs/images/comic.png)

- A **Comic or manga** start, and panel layouts (two of them on a slant).
- **Panel grid**: say how many panels go in each row, and set the gutter and the margin. Drag the gap between two panels to resize both at once.
- Diagonal panels: lean them, drag their corners, or split a panel on a slant.
- Put your pictures in order in the Images tab, then **Fill panels**, or **Make pages** from all of them at once.
- **Balloons** in Insert → Comics: speech, whisper, thought, shout, caption, Electric (a zigzag tail for phones and robots) and Wobbly. They grow as you type; drag the orange dot to aim the tail and the orange diamonds to resize the balloon.
- Sound effects, and two bundled lettering fonts.
- **Letter from a script**: paste PAGE, PANEL and NAME: lines, and every panel gets its balloons, captions and sound effects.
- Right-to-left reading for manga.
- **CBZ export** for comic reader apps.

### Printing and export

- **PNG** at 300 ppi, plus a foreground PNG with a see-through window where the artwork goes.
- **JPEG**, **SVG** (with live text and its fonts inside), multi-page **PDF**, and a **ZIP** of all your pages.
- **PDF for printing**: one page per sheet, booklets in printer spreads, or the classic 8-page one-sheet mini-zine, with optional crop marks.
- Bleed is kept for print, or trimmed off on export.
- **CBZ** for comics.

### Working with Studio

Folio can take pictures straight from **Studio**, the image-generation app. This works when Folio runs as the **Windows app** or from the **launcher zip**. It doesn't work from the single HTML file.

- **Send to Folio**: in Studio's Gallery, choose pictures and send them. They appear in Folio's Images tab with a note like "3 pictures from Studio", ready to place. The files arrive exactly as Studio made them.
- **Ask Studio for a picture**: right-click a frame, choose **Ask Studio for a picture…**, and say what to draw (and, if you like, what to leave out and a seed). The frame waits, and when Studio sends the picture back it goes straight into that frame, at the frame's shape. You can take a request back at any time.

All of this happens on your own computer. Folio only listens to programs on the same machine, and web pages can't send it anything.

### Your stuff: saving, versions, backups, kits and pieces

- Folio **saves as you work**. Your projects are listed on the start screen every time you open it.
- **Save as a file** (Ctrl+S) to keep a project as a `.folio.json` file, which then saves itself as you work. **Download a copy** works anywhere.
- **Versions** (project menu): save a snapshot before a big change, with a thumbnail, and go back to it whenever you like.
- **Back up all projects**: every project with its pictures and versions, plus your themes, layouts and fonts, in one file. **Restore from a backup** brings it all back, on this computer or another one, without doubling anything.
- **Kits**: one file holding your themes, layouts, fonts and Insert pieces, so a friend gets your whole look at once.
- **Insert → Yours**: right-click anything on a page and choose **Save as an Insert piece…**, or drop PNG, JPEG, WebP or SVG files onto the tab. Your pieces are there in every project.
- Files from other people are checked and cleaned when you open them, so a shared kit or layout can't run anything.

---

## Good to know

- **Use Chrome or Edge** for the single HTML file. Firefox and Safari can open it, but saving to a file and autosaving to that file need a Chromium-based browser; use **Download a copy** instead.
- **Each way of running Folio keeps its own projects.** The Windows app, the launcher and the HTML file in your browser don't see each other's work. To move projects from one to another, use **Back up all projects** and then **Restore from a backup**.
- **Clearing your browser's data** can delete projects kept by the HTML file in that browser. Save important projects as files, or make a backup now and then.
- **Versions stay on this computer.** They're included in backups, but not in project files you save or send.
- **The installer isn't signed**, so Windows warns about it once (More info, then Run anyway).
- **Mac and Linux:** the launcher's start scripts for macOS and Linux are written but haven't been tested on those systems yet. There's no Mac or Linux app yet; use the launcher zip or the HTML file. Reports of how it goes are very welcome.
- **The launcher uses port 52731**, because your browser keeps projects per address. If something else is using it, Folio takes the next free port and tells you that projects made on the usual one won't show up there.
- **Ask Studio for a picture** needs a version of Studio that answers requests. The option only appears in Folio's right-click menu while Studio is open and listening.
- **No automatic updates.** Folio never goes online to check. Download the new version when there is one; your projects carry over.
- **Fonts cover the Latin alphabet only.** Cyrillic, Greek and Vietnamese text falls back to your computer's own fonts.
- **PDFs hold your pages as high-resolution pictures**, not live text. For live text, export SVG.
- Not there yet: text on a path, hand-painted layer masks, and a PDF with live text.
- The bundled fonts are under the SIL Open Font License, apart from Purisa (GPL 2) and Z003 (AGPL 3), each with a font exception. Every licence is in Help → **Fonts and licences**.

---

Working on Folio itself? See [docs/DEVELOPING.md](docs/DEVELOPING.md).
