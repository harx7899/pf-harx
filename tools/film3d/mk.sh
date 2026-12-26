#!/bin/sh
# Rebuild the four characters: FILM3D_WORK=<folder with mh/ and mhx/> sh mk.sh [kid grad dev work]
set -e
cd "$(dirname "$0")"
mkdir -p out
if [ -n "${FILM3D_PY:-}" ]; then
  run() { "$FILM3D_PY" boys.py "$1"; }
elif command -v blender >/dev/null 2>&1; then
  run() { blender --background --python boys.py -- "$1"; }
else
  run() { python3 boys.py "$1"; }
fi
for w in ${@:-kid grad dev work}; do
  run "$w" &
done
wait
python3 -c "import base64,json,glob,os
for f in sorted(glob.glob('out/*.bin')):
    out = '../../assets/film3d/' + os.path.basename(f)[:-3] + 'json'
    with open(f,'rb') as src, open(out,'w') as dst:
        json.dump({'b64': base64.b64encode(src.read()).decode()}, dst, separators=(',',':'))
    print('wrote', out, os.path.getsize(out)//1024, 'KB')"
