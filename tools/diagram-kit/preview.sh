#!/usr/bin/env bash
# Render SVGs to PNG at natural size for visual review: ./preview.sh out/topic/name.svg ...  -> same path .png
C="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
for f in "$@"; do
  read -r w h < <(perl -ne 'if(/<svg[^>]* width="(\d+)" height="(\d+)"/){print "$1 $2\n"; exit}' "$f")
  abs="$(cd "$(dirname "$f")" && pwd)/$(basename "$f")"
  "$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size="$w,$h" --screenshot="${abs%.svg}.png" "file://$abs" 2>/dev/null
done
