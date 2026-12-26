/* His first job: an ATM monitoring room evolving from live support to software testing. All transactions are invented. */
import * as THREE from 'three';
import { C, sky } from './nature.js';
import { box, glow, pmrem } from './sets.js';
const F = 'Montserrat,Figtree,system-ui,sans-serif', MONO = 'ui-monospace,Menlo,Consolas,monospace';
const KIND = [['Cash withdrawal', 'Approved', '#6fe0a0'], ['Balance enquiry', 'Approved', '#6fe0a0'], ['Cash withdrawal', 'Approved', '#6fe0a0'], ['Mini statement', 'Approved', '#6fe0a0'], ['Cash withdrawal', 'Timed out', '#ffc766'], ['PIN change', 'Approved', '#6fe0a0'], ['Cash withdrawal', 'Cash not received', '#ff7b6b']];
export function office() {
  const s = new THREE.Scene(); s.background = C('#070d1c'); s.fog = new THREE.FogExp2('#081022', .028);
  const es = new THREE.Scene(); es.add(sky({ top: '#0c1f44', mid: '#1a386b', low: '#12223d', cloud: 0, sun: [0, .6, 1], sunColor: '#9fd0ff', r: 30 }));
  s.environment = pmrem().fromScene(es, .04).texture; s.environmentIntensity = .55;

  // Glossy architectural floor + dark glass wall with vertical mullions
  s.add(box(12, .1, 10, '#1e2639', { p: [0, -.05, 0], r: 0, rough: .22, metal: .25 }), box(12, 5.2, .1, '#222f52', { p: [0, 2.6, -2.92], r: 0, rough: .6 }));
  for (const x of [-4.2, -3.15, 3.15, 4.2]) s.add(box(.04, 4.8, .08, '#3b5080', { p: [x, 2.4, -2.86], r: 0, metal: .7, rough: .3 }));
  // Luminous floor & wall accent strips that shift from cyan (support) to emerald (testing)
  const stripMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false });
  const floorStripL = box(.04, .012, 8.2, stripMat, { p: [-2.1, .006, 0.2], r: 0, cast: false });
  const floorStripR = box(.04, .012, 8.2, stripMat, { p: [2.1, .006, 0.2], r: 0, cast: false });
  const wallStrip = box(6.0, .035, .04, stripMat, { p: [0, .78, -2.84], r: 0, cast: false });
  const deskLed = box(2.68, .016, .016, stripMat, { p: [0, .772, 1.09], r: 0, cast: false });
  s.add(floorStripL, floorStripR, wallStrip, deskLed);

  const cv = document.createElement('canvas'); cv.width = 1536; cv.height = 768; const g = cv.getContext('2d'), tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), new THREE.MeshBasicMaterial({ map: tx, color: '#dfe6f4', toneMapped: false })); wall.position.set(0, 2.38, -2.78);
  const glowTex = glow();
  const hudGlow = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 4.7), new THREE.MeshBasicMaterial({ map: glowTex, color: '#2b6cb0', transparent: true, opacity: .42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  hudGlow.position.set(0, 2.38, -2.868);
  s.add(box(5.84, 3.04, .09, '#0a0f1c', { p: [0, 2.38, -2.84], r: .04, rough: .25, metal: .65 }), wall, hudGlow);
  let last = ''; const draw = (t, mode) => { const n = Math.floor(t * 1.6), key = mode + n; if (key === last) return; last = key; g.fillStyle = '#0a1228'; g.fillRect(0, 0, 1536, 768); g.textBaseline = 'middle'; g.fillStyle = mode === 'test' ? '#127a52' : '#1b3e82'; g.fillRect(0, 0, 1536, 108); g.fillStyle = mode === 'test' ? '#6fe0a0' : '#7dd3fc'; g.fillRect(0, 104, 1536, 4); g.fillStyle = '#fff'; g.font = `700 48px ${F}`; g.fillText(mode === 'test' ? 'Test run  ·  Automated suite' : 'ATM transactions, live', 44, 54);
    for (let i = 0; i < 8; i++) { const k = n + 7 - i, y = 154 + i * 79; if (mode === 'test') { const ok = i > 7 - Math.min(8, n - draw.t0 + 1); g.fillStyle = i % 2 ? '#0e1d3b' : '#0b1630'; g.fillRect(0, y - 39, 1536, 79); g.font = `600 35px ${F}`; g.fillStyle = '#e6ecff'; g.fillText(['Withdrawal is posted once', 'Reversal returns the money', 'Wrong PIN is refused', 'Daily limit is enforced', 'Timeout sends a reversal', 'Duplicate is refused', 'Balance matches the ledger', 'Receipt shows the right amount'][i], 44, y); g.fillStyle = ok || 7 - i < n - draw.t0 ? '#6fe0a0' : '#7f8db5'; g.fillText(7 - i < n - draw.t0 ? 'Passed' : 'Running', 1250, y); continue; }
      const [a, b, c] = KIND[(k * 5 + 3) % 7]; g.fillStyle = c === '#ff7b6b' ? '#4a1824' : i % 2 ? '#0f1c3a' : '#0b1630'; g.fillRect(0, y - 39, 1536, 79); g.font = `500 31px ${MONO}`; g.fillStyle = '#92a8d8'; g.fillText('DEMO' + String(100 + (k * 37) % 900), 44, y); g.font = `600 35px ${F}`; g.fillStyle = '#e6ecff'; g.fillText(a, 270, y); if (/Cash/.test(a)) { g.textAlign = 'right'; g.fillText('₹' + (c === '#ff7b6b' ? 2500 : ((k * 7) % 19 + 1) * 500).toLocaleString('en-IN'), 940, y); g.textAlign = 'left'; } g.fillStyle = c; g.fillText(b, 1040, y); } tx.needsUpdate = true; }; draw.t0 = 0;

  // Sleek desk and chair (aligned identically to room set)
  s.add(box(2.74, .065, .96, '#cfd6e2', { p: [0, .74, .62], rough: .32, metal: .15 })); for (const x of [-1.25, 1.25]) s.add(box(.065, .74, .82, '#475269', { p: [x, .37, .62], metal: .65, rough: .35 }));
  const chair = new THREE.Group(); chair.add(box(.54, .07, .5, '#191f2e', { p: [0, .43, 0], r: .03 }), box(.52, .66, .06, '#191f2e', { p: [0, .84, -.27], r: .03 }), box(.07, .4, .07, '#11151d', { p: [0, .2, 0] }), box(.6, .05, .07, '#11151d', { p: [0, .03, 0] })); chair.position.z = -.12; s.add(chair);
  s.add(box(.40, .018, .27, '#9ba3b0', { p: [0, .782, .56], r: .008, metal: .75, rough: .28 }), box(.38, .22, .012, '#9ba3b0', { p: [0, .882, .735], ro: [.50, 0, 0], r: .008, metal: .75, rough: .28 }), box(.24, .036, .18, '#d95830', { p: [-.85, .79, .6] }), box(.24, .048, .06, '#232c42', { p: [-.85, .835, .6] }));

  // Sleek banking ATM with recessed keypad & glowing card slot
  const A = new THREE.Group(); A.position.set(-2.45, 0, -.9); A.rotation.y = .55; s.add(A);
  A.add(box(.95, 1.95, .75, '#cad2e0', { p: [0, .975, 0], r: .05, rough: .32, metal: .35 }), box(.97, .30, .78, '#2352b5', { p: [0, 1.80, 0], r: .05, rough: .35 }), box(.64, .46, .06, '#0d1426', { p: [0, 1.36, .37], r: .02 }), box(.70, .08, .26, '#8b97ab', { p: [0, .98, .42], r: .02, metal: .5, rough: .35 }), box(.24, .022, .16, '#202838', { p: [.01, 1.015, .405], r: .005 }), box(.44, .035, .05, '#090d16', { p: [0, .78, .385], r: .01 }), box(.09, .014, .018, new THREE.MeshBasicMaterial({ color: '#6fe0a0', toneMapped: false }), { p: [.29, 1.24, .395], r: .004, cast: false }));
  const c2 = document.createElement('canvas'); c2.width = 512; c2.height = 360; const g2 = c2.getContext('2d'); g2.fillStyle = '#0f3480'; g2.fillRect(0, 0, 512, 360); g2.fillStyle = '#38bdf8'; g2.fillRect(0, 0, 512, 8); g2.fillStyle = '#fff'; g2.font = `700 50px ${F}`; g2.textAlign = 'center'; g2.fillText('Welcome', 256, 134); g2.font = `500 32px ${F}`; g2.fillStyle = '#d0e6ff'; g2.fillText('Insert your card', 256, 212); const t2 = new THREE.CanvasTexture(c2); t2.colorSpace = THREE.SRGBColorSpace; const sc = new THREE.Mesh(new THREE.PlaneGeometry(.56, .38), new THREE.MeshBasicMaterial({ map: t2, toneMapped: false })); sc.position.set(0, 1.36, .405); A.add(sc);
  const sg = document.createElement('canvas'); sg.width = 256; sg.height = 96; const g3 = sg.getContext('2d'); g3.fillStyle = '#fff'; g3.font = `800 76px ${F}`; g3.textAlign = 'center'; g3.textBaseline = 'middle'; g3.fillText('ATM', 128, 52); const t3 = new THREE.CanvasTexture(sg); const sn = new THREE.Mesh(new THREE.PlaneGeometry(.56, .21), new THREE.MeshBasicMaterial({ map: t3, transparent: true })); sn.position.set(0, 1.80, .396); A.add(sn);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A.add(box(.046, .018, .028, '#dce3ee', { p: [-.055 + i * .065, 1.03, .365 + j * .042], r: .005, cast: false }));

  const key = new THREE.SpotLight('#fff0dc', 46, 12, .72, .82, 1.6); key.position.set(2.6, 4.2, 3.6); key.target.position.set(0, .9, 0); key.castShadow = true; key.shadow.mapSize.setScalar(1024); key.shadow.bias = -.0005; const fill = new THREE.DirectionalLight('#7db0ff', .95); fill.position.set(-3, 2.5, 3); const back = new THREE.PointLight('#4f9cff', 10, 8, 1.7); back.position.set(0, 2.4, -1.8); s.add(key, key.target, fill, back, new THREE.HemisphereLight('#9db6f0', '#23283d', 1.6));

  // Glassmorphic holographic "Dispute raised" alert card
  const c4 = document.createElement('canvas'); c4.width = 768; c4.height = 300; const g4 = c4.getContext('2d');
  g4.fillStyle = 'rgba(10, 16, 36, 0.92)'; g4.beginPath(); g4.roundRect(8, 8, 752, 284, 30); g4.fill();
  g4.strokeStyle = 'rgba(255, 123, 107, 0.72)'; g4.lineWidth = 5; g4.stroke();
  g4.fillStyle = '#ff6b5c'; g4.beginPath(); g4.roundRect(8, 36, 12, 228, 6); g4.fill();
  g4.fillStyle = '#ff8577'; g4.font = `700 48px ${F}`; g4.fillText('Dispute raised', 48, 92);
  g4.fillStyle = '#f1f5ff'; g4.font = `500 36px ${F}`; g4.fillText('Account debited, cash not received', 48, 166, 676);
  g4.fillStyle = '#ffd180'; g4.font = `700 38px ${F}`; g4.fillText('₹2,500 to be returned', 48, 228);
  const t4 = new THREE.CanvasTexture(c4); t4.colorSpace = THREE.SRGBColorSpace;
  const note = new THREE.Mesh(new THREE.PlaneGeometry(1.16, .45), new THREE.MeshBasicMaterial({ map: t4, transparent: true, toneMapped: false, depthTest: false })); note.renderOrder = 5; s.add(note); note.visible = false;

  const cLive = C('#38bdf8'), cTest = C('#34d399'), bgLive = C('#2b6cb0'), bgTest = C('#158059');
  return {
    scene: s, chair, focus() { }, tick() { },
    resetTest(t) { draw.t0 = Math.floor(t * 1.6); last = ''; },
    set(t, mode, u = 0, tall = false) {
      if (mode === 'test' && !draw.t0) draw.t0 = Math.floor(t * 1.6);
      if (mode !== 'test') draw.t0 = 0;
      const isT = mode === 'test';
      stripMat.color.copy(isT ? cTest : cLive);
      hudGlow.material.color.copy(isT ? bgTest : bgLive);
      back.color.copy(isT ? cTest : cLive);
      draw(t, mode);
      note.visible = u > 0;
      const e = 1 - (1 - Math.min(1, u)) ** 3;
      note.position.set(tall ? .16 : .94, (tall ? 1.56 : 1.40) + e * .26, .36);
      note.scale.setScalar((.66 + e * .34) * (tall ? .64 : 1));
      note.material.opacity = e;
    }
  };
}
