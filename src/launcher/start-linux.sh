#!/bin/sh
# Start Folio:  ./start-linux.sh   (if it won't run, once:  chmod +x start-linux.sh)
cd "$(dirname "$0")/Folio_files" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  echo " Python 3 wasn't found. Install it with your package manager and try again."
  exit 1
fi
exec python3 launch.py "$@"
