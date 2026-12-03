FOLIO: a page studio for illustrated pages (character profiles, zines, posters, social posts)
=====================================================================================

It runs on your computer. Nothing is uploaded, and it never connects to the internet.

START IT
  Windows   double-click  start-windows.bat
  macOS     double-click  start-macos.command
              (first time only: if macOS refuses because the file came from the internet,
               right-click it, choose Open, then Open again)
  Linux     ./start-linux.sh      (if it won't run:  chmod +x start-linux.sh)

Folio opens in its own window using Chrome, Edge, Brave or Chromium, whichever you have. Close that
window and Folio quits. You need Python 3 (any recent version); nothing else is installed or downloaded.

If a launcher won't run at all, open a terminal in this folder and run:
  python3 Folio_files/launch.py          (Windows:  python Folio_files\launch.py)

PICTURES FROM OTHER PROGRAMS
  While Folio is open, other programs on your computer (Studio's Gallery, with "Send to Folio") can send it pictures. They
  show up in Folio's Images tab. Nothing leaves your computer: the launcher only listens on this computer, and only
  accepts pictures from programs that can read your own files.

YOUR PROJECTS
  Folio keeps them inside its own window's profile, in your user data folder:
    Windows  %APPDATA%\Folio        macOS  ~/Library/Application Support/Folio        Linux  ~/.local/share/Folio
  That's outside this folder, so you can move this folder, or replace it with a newer version, and your
  projects are still there. To keep them somewhere else, set the FOLIO_DATA environment variable to a folder.
  You can also save a project as a file at any time (project menu, Save or Download a copy) and back that up.

IF SOMETHING'S OFF
  No Chromium-based browser installed   Folio opens in your default browser instead. It works, but saving to a file
                                        and autosave need Chrome, Edge, Brave or Chromium; use "Download a copy".
  Snap or Flatpak browser on Linux      these can refuse to keep a profile outside their own folder. Folio may then fall
                                        back to your default browser. Set FOLIO_BROWSER to a normal install, or
                                        FOLIO_DATA to a folder the browser may use.
  "Port busy"                           Folio uses port 52731 on purpose, because a browser keeps projects per address.
                                        If something else holds it, Folio uses the next free port and tells you that
                                        projects made on the usual one won't show up there.

Fonts included, under the SIL Open Font License: Anton, Archivo Black, Bangers, Comic Neue, DM Serif Display, EB Garamond,
Inter, Lato, Noto Serif Display, Playfair Display and Space Grotesk. Their licences are in Folio under Help.
