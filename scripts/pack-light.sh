#!/bin/sh
# Run once on fresh Blender renders, e.g. scripts/pack-light.sh light/frames/tv-*.webp
# Requires libwebp's cwebp. Keep more detail on stills and the face-on phone.
set -eu
for frame in "$@"; do
  case "$frame" in
    *-0.webp)
      cwebp -quiet -m 5 -resize 800 0 -q 88 "$frame" -o "${frame%-0.webp}-small.webp"
      continue ;;
    *-small.webp|*/phone-10.webp) continue ;;
    *) quality=85; alpha=78 ;;
  esac
  cwebp -quiet -m 5 -q "$quality" -alpha_q "$alpha" "$frame" -o "$frame.tmp"
  mv "$frame.tmp" "$frame"
done
