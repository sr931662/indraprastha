#!/bin/sh
# Regenerate the hero's generated assets.
#
#   src/components/hero/timeline.json     -> timeline.css
#   src/components/hero/elevation.src.svg -> elevation.svg
#
# Run this after changing a timing or the drawing. Never edit timeline.css or
# elevation.svg directly — this script overwrites both.
set -e
cd "$(dirname "$0")/.."
node scripts/build-hero.mjs
