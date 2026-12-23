# Harshal Pawar: portfolio, app demos and resume

One self-contained page with three views: **Profile**, **App demos** and **Resume**.
Plain HTML, CSS and JavaScript; no framework, no server, no trackers.

```
src/page.html          markup for all three views
src/css/               base (tokens, header, viewer), profile, demo (step players), resume (incl. print styles)
src/css/squad.css      the Vaultguard superhero theme: hero, cards, reveals, opening title, view wipe
src/js/squad.js        the animated hero scene and heroes (drawn in code, original characters), reveals, counters
src/js/demos.js        the recorded walkthroughs: steps, captions and click targets (generated, see below)
src/js/app.js          views, theme, showreel, galleries, full-size viewer, demo players
tools/build.py         builds dist/portfolio.html (shareable page) and index.html (standalone)
tools/build-resume-pdf.ps1   prints the resume view to assets/Harshal_Pawar_Resume.pdf
assets/shots/          app screenshots for the Projects section, each in -sm (480), -md (1100) and -lg (1920) WebP
assets/demo/           demo frames, one per step, each in -md (1100) and -lg (1920) WebP
archive/browser-demo/  the old browser-only look-alike simulator, no longer used on the page
index.html             standalone build: double-click to open, or host anywhere
dist/portfolio.html    shareable build published at https://claude.ai/artifact/7LEKsxBd9E899Y93ga2EUq
```

The pages load images from `assets/shots/` and `assets/demo/` by relative path, so wherever the page goes, the `assets`
folder goes with it (the claude.ai publish sends them as supporting files).

## After editing

```
python tools\build.py
powershell -ExecutionPolicy Bypass -File tools\build-resume-pdf.ps1
```

Then republish `dist/portfolio.html` (ask Claude to republish it; the link stays the same).

## Sharing

- **claude.ai link:** open the link, use **Share**, and allow anyone with the link to view.
  Test it in a private / incognito window before sending it on.
- **Your own permanent address (optional):** create a free GitHub account, make a public repository named
  `<username>.github.io`, upload `index.html` and the `assets` folder, then Settings > Pages > deploy from `main`.

## About the demos

Each demo is a recording of the real desktop app: a script drove the program step by step (the same calls a click
makes), saved a screenshot of every step and the position of the control clicked next. The page shows those screens with
a marker on that control. The apps are Windows programs that talk to switches and databases, so they cannot run in a page.

## About the screenshots and demo frames

They were taken from temporary copies of the three apps running on sample data only: the ISO Simulator against its
own mock CBS with demo cards, accounts, mobiles and terminal details swapped in; SMS Automation Studio with three demo
banks, generated sample reports and a stand-in engine that prints the real engine's progress lines; SP Executor on its
bundled LocalDB sample database. Status bars (temp paths, PC name) are cropped off. Never retake them from the real
configs: those contain bank names, IPs and customer data.
