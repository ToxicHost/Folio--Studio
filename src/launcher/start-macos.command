#!/bin/sh
# Double-click to start Folio. (First time only, macOS may refuse because the file came from the internet:
# right-click it, choose Open, then Open again.)
cd "$(dirname "$0")/Folio_files" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  echo
  echo " Python 3 wasn't found. Install it (python.org, or however you installed your other tools) and try again."
  echo; echo " Press Return to close."; read -r _; exit 1
fi
python3 launch.py
code=$?
if [ "$code" -ne 0 ]; then echo; echo " Folio stopped (code $code). Press Return to close."; read -r _; fi
exit "$code"
