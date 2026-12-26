/* Real places. Chiplun: 1 unit = 100 m, with every mapped building. The Konkan coast: 1 unit = 1 km.
   Built by tools/map from Sentinel-2 images, open elevation tiles and OpenStreetMap / Overture data. */
import * as THREE from 'three';
import { C } from './nature.js';
import { stage, textTex, glow, quality } from './sets.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CREDIT = 'Map © OpenStreetMap contributors, Overture Maps. Satellite: Copernicus Sentinel-2, 2025.';
export async function loadMap(base, name) {
  const [d, map] = await Promise.all([fetch(`${base}${name}.json`).then(r => { if (!r.ok) throw new Error(name + ' map ' + r.status); return r.json(); }), new THREE.TextureLoader().loadAsync(`${base}${name}.webp`)]);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return { d, map };
}
function label(text, colour) {
  const t = textTex((g, w, h) => { g.font = '700 58px Montserrat,system-ui,sans-serif'; const q = Math.min(w - 8, g.measureText(text).width + 72); g.fillStyle = '#0b1026f0'; g.beginPath(); g.roundRect((w - q) / 2, 8, q, h - 16, 26); g.fill(); g.fillStyle = colour; g.beginPath(); g.arc((w - q) / 2 + 32, h / 2, 9, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(text, (w - q) / 2 + 52, h / 2 + 3); }, 1024, 112);
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = 9; m.center.set(.5, 0); return m;
}
function mapSet({ d, map }, U, lift, look) {
  const st = stage(look), s = st.scene, W = d.w / U, D = d.d / U, hu = d.unit, at = (i, j) => d.h[Math.min(d.nz - 1, Math.max(0, j)) * d.nx + Math.min(d.nx - 1, Math.max(0, i))] * hu / U * lift;
  const H = (x, z) => { const a = (x / W + .5) * (d.nx - 1), b = (z / D + .5) * (d.nz - 1), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  const g = new THREE.PlaneGeometry(W, D, d.nx - 1, d.nz - 1).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, d.h[i] * hu / U * lift); g.computeVertexNormals();
  const land = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: .95 })); land.receiveShadow = true; s.add(land); const under = new THREE.Mesh(new THREE.PlaneGeometry(W * 6, D * 6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: look.under, roughness: 1 })); under.position.y = -.12; s.add(under);
  const pins = {}, pin = (k, text, colour, h = 2.4, off = [0, 0]) => { const [x, z] = d.places[k].map((v, i) => v / U + off[i]), y = H(x, z), G = new THREE.Group(); G.position.set(x, y, z); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 8).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false })), ring = new THREE.Mesh(new THREE.RingGeometry(.42, .6, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, depthTest: false, toneMapped: false })), L = label(text, colour); ring.position.y = .1; pole.scale.y = h; L.position.y = h; G.add(pole, ring, L); G.visible = false; s.add(G); pins[k] = { G, L, pole, ring, h, on: 0, to: 0 }; };
  const routes = {}, route = (k, w) => { const r = d.routes[k], P = []; for (let i = 0; i < r.length; i += 2) P.push(V(r[i] / U, 0, r[i + 1] / U)); const c = new THREE.CatmullRomCurve3(P, false, 'centripetal'), n = Math.min(700, P.length * 14), q = c.getSpacedPoints(n).map(v => (v.y = H(v.x, v.z) + w * 1.1, v)); const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), n, w, 6), m = new THREE.Mesh(t, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .95, .32), fog: false })); m.visible = false; s.add(m); const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ffd98a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); head.scale.setScalar(w * 26); head.visible = false; s.add(head);
    routes[k] = { pts: q, set(u) { u = Math.min(1, Math.max(0, u)); m.visible = u > 0; head.visible = u > 0 && u < 1; t.setDrawRange(0, Math.floor(u * n) * 36); head.position.copy(this.at(u)); }, at(u, o = V(0, 0, 0)) { const f = u * (q.length - 1), i = Math.min(q.length - 2, Math.floor(f)); return o.copy(q[i]).lerp(q[i + 1], f - i); } }; };
  const wp = V(0, 0, 0); let pt = 0; return { ...st, H, W, D, d, pin, pins, route, routes, show(...ks) { for (const k in pins) pins[k].to = ks.includes(k) ? 1 : 0; }, reset() { for (const k in pins) { pins[k].on = pins[k].to = 0; pins[k].G.visible = false; } for (const k in routes) routes[k].set(0); },
    labels(cam, dt, t = 0) { pt = t || pt + dt; const size = cam.aspect < .9 ? .58 : .30; for (const k in pins) { const P = pins[k]; P.on += (P.to - P.on) * (1 - Math.exp(-dt * 6)); P.G.visible = P.on > .02; if (!P.G.visible) continue; const e = P.on; P.pole.scale.y = Math.max(.01, P.h * e); P.L.position.y = P.h * e; P.L.material.opacity = e; const q = cam.position.distanceTo(P.G.getWorldPosition(wp)), w = q * Math.tan(cam.fov * Math.PI / 360) * 2 * cam.aspect * size; P.L.scale.set(w, w * 112 / 1024, 1); P.ring.scale.setScalar(e * (1 + .12 * Math.sin(pt * 3.3)) * q / 22); P.pole.scale.x = P.pole.scale.z = q / 22; } } };
}
export function town(m) {
  m.d.unit = .1; const S = mapSet(m, 100, 1.7, { skyOpt: { top: '#5f9fc9', mid: '#b4d3dc', low: '#f2e6cc', cloud: .6, cloudColor: '#fffaf0', sunColor: '#fff0cc' }, fog: ['#cfdfd8', .0125], sun: [-.62, .55, .42], sunColor: '#ffe6bd', sunI: 3.4, amb: '#cfe4ff', ground: '#5b6b3c', ambI: .75, envI: .5, shadow: 17, under: '#5d7a50' });
  const lamp = '#ffc983', red = '#ff8a5c'; S.pin('colony', 'Railway Colony', lamp, 1.9); S.pin('jyoti', 'Christ Jyoti Convent School', red, 3.8); S.pin('sati', 'Sati', lamp, 1.9); S.pin('mary', 'Mary Matha School', red, 3.6); S.pin('dbj', 'DBJ College', red, 2.8); S.route('jyoti', .055); S.route('mary', .055);
  // Clear a narrow visual corridor along the two animated school routes so the boy never clips through roofs.
  const clearPts = [...S.routes.jyoti.pts, ...S.routes.mary.pts].filter((_, idx) => idx % 3 === 0);
  const b = m.d.b, kept = [], total = Math.min(b.length / 7, quality.grass < .5 ? 7000 : 99999) | 0;
  for (let i = 0; i < total; i++) {
    const X = b[i * 7] / 100, Z = b[i * 7 + 1] / 100, w = b[i * 7 + 2] / 100, d = b[i * 7 + 3] / 100;
    const pad = Math.max(w, d) * .5 + .36, pad2 = pad * pad; let hit = false;
    for (let j = 0; j < clearPts.length; j++) { const dx = X - clearPts[j].x, dz = Z - clearPts[j].z; if (dx * dx + dz * dz < pad2) { hit = true; break; } }
    if (!hit) kept.push(i);
  }
  const B = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshStandardMaterial({ roughness: .8 }), kept.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = V(0, 1, 0), c = new THREE.Color();
  kept.forEach((bi, i) => { const [x, z, w, d, a, h, px] = b.slice(bi * 7, bi * 7 + 7); const X = x / 100, Z = z / 100; M.compose(V(X, S.H(X, Z) - .04, Z), q.setFromAxisAngle(Y, -a * Math.PI / 180), V(w / 100, h / 100 * 2.1 + .04, d / 100)); B.setMatrixAt(i, M); c.setRGB((px >> 8 & 15) / 15, (px >> 4 & 15) / 15, (px & 15) / 15, THREE.SRGBColorSpace); c.lerp(C(['#e9dcc3', '#c9674a', '#dfe3e6', '#6f8fc4', '#d8b48a'][i % 5]), .42).multiplyScalar(1.15); B.setColorAt(i, c); }); B.castShadow = B.receiveShadow = true; B.frustumCulled = false; S.scene.add(B);
  S.tick = () => { }; return S;
}
export function konkan(m) {
  m.d.unit = 1; const S = mapSet(m, 1000, 3.2, { skyOpt: { top: '#3f6fae', mid: '#a9cbe0', low: '#f6dfc0', cloud: .55, cloudColor: '#ffffff', sunColor: '#ffe9c0' }, fog: ['#bfd4dc', .0078], sun: [-.7, .42, .3], sunColor: '#ffe2b8', sunI: 3.6, amb: '#cfe4ff', ground: '#55663c', ambI: .6, envI: .5, shadow: 10, under: '#5d8a94' }); S.sun.castShadow = false;
  S.pin('chiplun', 'Chiplun', '#ffc983', 3); S.pin('khedcol', 'Rotary College, Khed', '#ff8a5c', 3); S.pin('pillai', 'Pillai College, Panvel', '#ff8a5c', 5); S.route('khed', .11); S.route('panvel', .24); S.tick = () => { }; return S;
}
