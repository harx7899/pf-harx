#!/bin/sh
# Rebuild the three characters: FILM3D_WORK=<folder with mh/ and mhx/> sh mk.sh [kid grad dev]
cd "$(dirname "$0")" && mkdir -p out && for w in ${@:-kid grad dev}; do python boys.py $w & done; wait
cp out/*.bin ../../assets/film3d/
