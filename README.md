# Harshal Pawar: portfolio

A short 3D film that runs in the browser. A small boy runs to school across a real map of
Chiplun, studies in Khed and Panvel, graduates with 6.27 CGPA, starts in ATM support, moves to software testing, is worn out by
programming languages, meets AI and builds apps. Then nine apps stand around him: pick one and he runs over, jumps and
taps it, and its demo and overview open.

Built with [three.js](https://threejs.org) (film) and [Astryx](https://www.npmjs.com/package/@astryxdesign/core) on React (buttons and windows).

```
index.html, app/       the built site (made by the build, do not edit)
web/src/apps.js        the apps: text, demo steps, colours
web/src/me.js          about, experience, skills, education, contact
web/src/film.js        shot list (captions, camera, acting) and the scene where he jumps to an app
web/src/maps.js        the real places: Chiplun in 3D and the Konkan coast
web/src/office.js      the ATM monitoring room (all transactions are invented)
web/src/sets.js        the five other places: Chiplun, the train, the college, his room, the stone circle
web/src/actor.js       how he moves: walk, run, wave, sit, despair, cheer, jump
web/src/boy.js         loads a character; web/src/nature.js draws sky, palms, grass, water
web/src/main.jsx, ui.jsx, film.css   film controls, app buttons, windows
web/src/static.jsx     plain version for visitors without JavaScript
assets/film3d/         the three characters (boy, graduate, today)
assets/map/            satellite images, heights, buildings and routes used by maps.js
assets/demo/           demo screens, each in -md (1100) and -lg (1920) WebP
assets/shots/          older screenshots, not used by the page now
tools/map/             Python scripts that make assets/map from open data
tools/film3d/          Blender scripts that make the characters
tools/resume.html      source of assets/Harshal_Pawar_Resume.pdf
```

## After editing

```
cd web
npm install
npm run build
```

This writes `index.html` and `app/` for any web host, and `dist/index.html` for claude.ai. To see it on your computer, run
`python -m http.server` in the main folder and open http://localhost:8000. Opening `index.html` by double-click shows only the
plain version, because browsers block 3D files opened that way.

Resume: edit `tools/resume.html` (and `web/src/me.js`), then run
`powershell -ExecutionPolicy Bypass -File tools\build-resume-pdf.ps1`.

## Links to a part of the page

`#apps` skips the film. `#api`, `#iso`, `#sms`, `#spx`, `#auction`, `#issues`, `#card`, `#ibcb` and `#dao` open that app.
`#about`, `#resume` and `#contact` open those windows.

## About the characters

They start from MakeHuman's base mesh, which its authors released as CC0. Faces, hair, clothes and movement are made by the
scripts in `tools/film3d/` and `web/src/actor.js`. No photo is used on the page.

## About the maps

Satellite images: Copernicus Sentinel-2, November and December 2025. Heights: open terrain tiles on AWS. Roads, railway and
buildings: OpenStreetMap contributors and Overture Maps. The credit shown on the map scenes must stay. Homes are marked by area
only. Matewadi and Tiwari Classes are named in the caption without a pin, because neither is in the open map data. To rebuild
(needs rasterio, pyarrow, shapely, scipy, networkx, pyproj, pillow), run in `tools/map`:
`ov.py theme=transportation/type=segment subtype,class,names,geometry`, `cc.py`, `scan.py b`, `scan.py r`, `tex.py c`, `tex.py k`, `prep.py`.

## About the demo screens

Every screen is the real program running on sample data, in temporary copies. The ISO, SMS and SP demos are step-by-step
recordings. The Internet Banking E2E results are sample results shown in the real window. In the CardForge and auction screens
some names were replaced with neutral ones. Never retake them from the real configs: those contain bank names, IPs and customer data.
