#!/usr/bin/env bash
# Render every data/diagrams and public/diagrams **/*.mmd to a neutral-grey .svg beside it (dark mode inverts it in CSS).
# Per-diagram colours (style/classDef/class/linkStyle lines) are dropped so every diagram matches.
# Usage: scripts/render-diagrams.sh [file.mmd ...]   (no args = all). Needs Chrome: CHROME=/path overrides the macOS default.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
printf '{"executablePath":"%s"}\n' "${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}" > "$tmp/pp.json"
files=("$@"); [ ${#files[@]} -eq 0 ] && while IFS= read -r f; do files+=("$f"); done < <(find data/diagrams public/diagrams -name "*.mmd")
fail=0
for f in "${files[@]}"; do
  grep -vE '^\s*(style|classDef|class|linkStyle)\s' "$f" | sed -E 's/:::[A-Za-z0-9_-]+//g' > "$tmp/in.mmd"
  npx -y @mermaid-js/mermaid-cli -q -p "$tmp/pp.json" -i "$tmp/in.mmd" -o "${f%.mmd}.svg" -b transparent -c scripts/mermaid-theme.json >/dev/null 2>"$tmp/err" \
    || { echo "FAIL $f: $(grep -v 'npm notice' "$tmp/err" | grep -m1 -i error)"; fail=$((fail+1)); }
  # mermaid writes width="100%"; give the SVG its real width so <img> sizes it.
  [ -f "${f%.mmd}.svg" ] && perl -0pi -e 's/^(<svg[^>]*?)width="100%"([^>]*?)style="max-width: ([\d.]+)px;/$1width="$3"$2style="max-width: $3px;/' "${f%.mmd}.svg"
done
echo "rendered $(( ${#files[@]} - fail )) of ${#files[@]}"
