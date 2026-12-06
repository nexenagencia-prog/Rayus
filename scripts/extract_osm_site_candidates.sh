#!/usr/bin/env bash
# Extract business site candidates from an already-downloaded regional OSM file.
# No API calls or production writes. Requires osmium and pyosmium.
set -euo pipefail
input="${1:?provide regional .osm.pbf}"
output="${2:?provide output .ndjson}"
limit="${3:-20000}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
osmium tags-filter "$input" nwr/contact:whatsapp nwr/whatsapp nwr/website nwr/contact:website nwr/contact:booking nwr/booking nwr/reservation nwr/contact:reservation nwr/appointment nwr/contact:appointment -o "$tmp/candidates.osm.pbf"
python scripts/import_osm.py "$tmp/candidates.osm.pbf" --include-other-contacts --limit "$limit" --output "$output"
printf '%s\n' 'Candidates only; verify commercial channels and permission to reuse before import.'
