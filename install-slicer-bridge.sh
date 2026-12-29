#!/bin/bash
set -euo pipefail
# Install in the signed-in Mac user only, never system-wide.
ROOT="$(cd "$(dirname "$0")" && pwd)"
APP="${BOXMAKER_PRUSASLICER_APP:-}"
if [[ -z "$APP" ]]; then
  for candidate in "/Applications/PrusaSlicer.app" "/Applications/Original Prusa Drivers/PrusaSlicer.app" "$HOME/Applications/PrusaSlicer.app"; do
    if [[ -d "$candidate" ]]; then APP="$candidate"; break; fi
  done
fi
[[ -d "$APP" ]] || { echo "PrusaSlicer not found; set BOXMAKER_PRUSASLICER_APP to its .app path."; exit 1; }
PY="$(command -v python3)"
SUPPORT="$HOME/Library/Application Support/BoxMaker"
LA="$HOME/Library/LaunchAgents/com.haromkutya.boxmaker-slicer.plist"
mkdir -p "$SUPPORT" "$HOME/Library/LaunchAgents" "$HOME/Library/Logs/BoxMaker"
install -m 700 "$ROOT/slicer-bridge.py" "$SUPPORT/slicer-bridge.py"
"$PY" - "$LA" "$PY" "$SUPPORT" "$APP" <<'PY'
import os,plistlib,sys
from pathlib import Path
p,python,base,app=sys.argv[1:]
logs=Path.home()/'Library'/'Logs'/'BoxMaker'
with open(p,'wb') as f:plistlib.dump({'Label':'com.haromkutya.boxmaker-slicer','ProgramArguments':[python,base+'/slicer-bridge.py'],'EnvironmentVariables':{'BOXMAKER_PRUSASLICER_APP':app},'RunAtLoad':True,'KeepAlive':True,'ThrottleInterval':10,'StandardOutPath':str(logs/'slicer-bridge.log'),'StandardErrorPath':str(logs/'slicer-bridge-error.log')},f)
os.chmod(p,0o600)
PY
launchctl bootout "gui/$(id -u)/com.haromkutya.boxmaker-slicer" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$LA"
echo "Local bridge installed on 127.0.0.1:47823."
