#!/bin/sh
# Rebuild the three characters: FILM3D_WORK=<folder with mh/ and mhx/> sh mk.sh [kid grad dev]
cd "$(dirname "$0")" && mkdir -p out && for w in ${@:-kid grad dev}; do python boys.py $w & done; wait
python -c "import base64,json,glob,os
for f in glob.glob('out/*.bin'): json.dump({'b64': base64.b64encode(open(f,'rb').read()).decode()}, open('../../assets/film3d/' + os.path.basename(f)[:-3] + 'json', 'w'))"
