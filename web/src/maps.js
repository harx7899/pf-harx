/* Real places. Chiplun: 1 unit = 100 m, with every mapped building. The Konkan coast: 1 unit = 1 km.
   Built by tools/map from Sentinel-2 images, open elevation tiles and OpenStreetMap / Overture data. */
import * as THREE from 'three';
import { C, time } from './nature.js';
import { stage, textTex, glow, quality } from './sets.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CREDIT = 'Map © OpenStreetMap contributors, Overture Maps. Satellite: Copernicus Sentinel-2, 2025.';
export async function loadMap(base, name) {
  const [d, map] = await Promise.all([fetch(`${base}${name}.json`).then(r => { if (!r.ok) throw new Error(name + ' map ' + r.status); return r.json(); }), new THREE.TextureLoader().loadAsync(`${base}${name}.webp`)]);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return { d, map };
}
function label(text, colour) {
  const t = textTex((g, w, h) => {
    g.font = '600 50px Montserrat,Figtree,system-ui,sans-serif';
    const q = Math.min(w - 16, g.measureText(text).width + 92);
    const x = (w - q) / 2;
    g.fillStyle = 'rgba(8, 13, 30, 0.88)';
    g.beginPath(); g.roundRect(x, 12, q, h - 24, 44); g.fill();
    g.strokeStyle = 'rgba(255, 255, 255, 0.22)'; g.lineWidth = 3; g.stroke();
    g.fillStyle = colour; g.shadowColor = colour; g.shadowBlur = 14;
    g.beginPath(); g.arc(x + 38, h / 2, 10, 0, 7); g.fill();
    g.shadowBlur = 0;
    g.fillStyle = '#f8f4ee'; g.textBaseline = 'middle';
    g.fillText(text, x + 64, h / 2 + 2);
  }, 1024, 112);
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = 9; m.center.set(.5, 0); return m;
}
function mapSet({ d, map }, U, lift, look) {
  const st = stage(look), s = st.scene, W = d.w / U, D = d.d / U, hu = d.unit, at = (i, j) => d.h[Math.min(d.nz - 1, Math.max(0, j)) * d.nx + Math.min(d.nx - 1, Math.max(0, i))] * hu / U * lift;
  const H = (x, z) => { const a = (x / W + .5) * (d.nx - 1), b = (z / D + .5) * (d.nz - 1), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  const g = new THREE.PlaneGeometry(W, D, d.nx - 1, d.nz - 1).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, d.h[i] * hu / U * lift); g.computeVertexNormals();
  // Soft edge feather so the satellite patch blends seamlessly into the misty horizon/sea.
  const landMat = new THREE.MeshStandardMaterial({ map, roughness: .94, transparent: true });
  landMat.onBeforeCompile = sh => {
    sh.uniforms.uHalf = { value: new THREE.Vector2(W * .5, D * .5) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMapXZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMapXZ=position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uHalf;\nvarying vec2 vMapXZ;')
      .replace('#include <dithering_fragment>', 'vec2 e=abs(vMapXZ)/uHalf;float fx=1.-smoothstep(.76,.99,e.x);float fz=1.-smoothstep(.76,.99,e.y);gl_FragColor.a*=fx*fz;\n#include <dithering_fragment>');
  };
  landMat.customProgramCacheKey = () => 'mapfeather';
  const land = new THREE.Mesh(g, landMat); land.receiveShadow = true; s.add(land);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(W * 8, D * 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: look.under, roughness: 1 })); under.position.y = -.14; s.add(under);
  // Subtle high valley clouds/mist drifting across the terrain
  const mistGrp = new THREE.Group(), mt = glow();
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, color: look.mistColor || '#e8f1ee', transparent: true, opacity: .16 + (i % 3) * .06, depthWrite: false, fog: true }));
    const sx = W * (.28 + (i % 4) * .08), x0 = ((i * 0.37) % 1 - .5) * W * .9, z0 = ((i * 0.61) % 1 - .5) * D * .8;
    sp.position.set(x0, (lift > 2 ? 7.5 : 3.2) + (i % 3) * 1.4, z0); sp.scale.set(sx, sx * .22, 1); sp.userData = { x0, sp: .15 + (i % 3) * .08 };
    mistGrp.add(sp);
  }
  s.add(mistGrp);
  const pins = {}, pin = (k, text, colour, h = 2.4, off = [0, 0]) => { const [x, z] = d.places[k].map((v, i) => v / U + off[i]), y = H(x, z), G = new THREE.Group(); G.position.set(x, y, z); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, 1, 8).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: '#f8f4ee', transparent: true, opacity: .88, toneMapped: false })), ring = new THREE.Mesh(new THREE.RingGeometry(.40, .56, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, depthTest: false, toneMapped: false })), dot = new THREE.Mesh(new THREE.CircleGeometry(.20, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, depthTest: false, toneMapped: false })), L = label(text, colour); ring.position.y = .10; dot.position.y = .11; pole.scale.y = h; L.position.y = h; G.add(pole, ring, dot, L); G.visible = false; s.add(G); pins[k] = { G, L, pole, ring, dot, h, on: 0, to: 0 }; };
  const routes = {}, route = (k, w) => { const r = d.routes[k], P = []; for (let i = 0; i < r.length; i += 2) P.push(V(r[i] / U, 0, r[i + 1] / U)); const c = new THREE.CatmullRomCurve3(P, false, 'centripetal'), n = Math.min(700, P.length * 14), q = c.getSpacedPoints(n).map(v => (v.y = H(v.x, v.z) + w * 1.15, v)); const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), n, w, 6), m = new THREE.Mesh(t, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.12, .38), fog: false })); m.visible = false; s.add(m); const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ffe29c', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); head.scale.setScalar(w * 28); head.visible = false; s.add(head);
    routes[k] = { pts: q, set(u) { u = Math.min(1, Math.max(0, u)); m.visible = u > 0; head.visible = u > 0 && u < 1; t.setDrawRange(0, Math.floor(u * n) * 36); head.position.copy(this.at(u)); }, at(u, o = V(0, 0, 0)) { const f = u * (q.length - 1), i = Math.min(q.length - 2, Math.floor(f)); return o.copy(q[i]).lerp(q[i + 1], f - i); } }; };
  const wp = V(0, 0, 0); let pt = 0; return { ...st, H, W, D, d, pin, pins, route, routes, mistGrp, show(...ks) { for (const k in pins) pins[k].to = ks.includes(k) ? 1 : 0; }, reset() { for (const k in pins) { pins[k].on = pins[k].to = 0; pins[k].G.visible = false; } for (const k in routes) routes[k].set(0); },
    tick(t) { mistGrp.children.forEach((sp, i) => { sp.position.x = sp.userData.x0 + Math.sin(t * .09 + i * 1.7) * (W * .04); }); },
    labels(cam, dt, t = 0) { pt = t || pt + dt; const size = cam.aspect < .9 ? .54 : .27; for (const k in pins) { const P = pins[k]; P.on += (P.to - P.on) * (1 - Math.exp(-dt * 6)); P.G.visible = P.on > .02; if (!P.G.visible) continue; const e = P.on; P.pole.scale.y = Math.max(.01, P.h * e); P.L.position.y = P.h * e; P.L.material.opacity = e; const q = cam.position.distanceTo(P.G.getWorldPosition(wp)), w = q * Math.tan(cam.fov * Math.PI / 360) * 2 * cam.aspect * size; P.L.scale.set(w, w * 112 / 1024, 1); const pulse = 1 + .16 * Math.sin(pt * 3.3); P.ring.scale.setScalar(e * pulse * q / 22); P.dot.scale.setScalar(e * q / 22); P.pole.scale.x = P.pole.scale.z = q / 22; } } };
}
export function town(m) {
  m.d.unit = .1; const S = mapSet(m, 100, 1.7, { skyOpt: { top: '#4c8fc0', mid: '#abcdd9', low: '#f4e4c4', cloud: .58, cloudColor: '#fff9ed', sunColor: '#ffecc0' }, fog: ['#d2e0da', .0102], sun: [-.62, .52, .42], sunColor: '#ffe2b0', sunI: 3.6, amb: '#cfe4ff', ground: '#556839', ambI: .78, envI: .55, shadow: 17, under: '#55734d', mistColor: '#eef3ef' });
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
  const B = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshStandardMaterial({ roughness: .78 }), kept.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = V(0, 1, 0), c = new THREE.Color();
  kept.forEach((bi, i) => { const [x, z, w, d, a, h, px] = b.slice(bi * 7, bi * 7 + 7); const X = x / 100, Z = z / 100; M.compose(V(X, S.H(X, Z) - .04, Z), q.setFromAxisAngle(Y, -a * Math.PI / 180), V(w / 100, h / 100 * 2.1 + .04, d / 100)); B.setMatrixAt(i, M); c.setRGB((px >> 8 & 15) / 15, (px >> 4 & 15) / 15, (px & 15) / 15, THREE.SRGBColorSpace); c.lerp(C(['#ebd8bd', '#c76447', '#dde3e8', '#6b8cc2', '#d7b285'][i % 5]), .42).multiplyScalar(1.12); B.setColorAt(i, c); }); B.castShadow = B.receiveShadow = true; B.frustumCulled = false; S.scene.add(B);
  return S;
}
export function konkan(m) {
  m.d.unit = 1; const S = mapSet(m, 1000, 3.2, { skyOpt: { top: '#3566a6', mid: '#9ec4dd', low: '#f4dcc0', cloud: .58, cloudColor: '#ffffff', sunColor: '#ffe7b8' }, fog: ['#b5cdd6', .0088], sun: [-.7, .42, .3], sunColor: '#ffe2b8', sunI: 3.6, amb: '#cfe4ff', ground: '#4e6340', ambI: .64, envI: .55, shadow: 10, under: '#58828d', mistColor: '#e9f2f2' }); S.sun.castShadow = false;
  S.pin('chiplun', 'Chiplun', '#ffc983', 3); S.pin('khedcol', 'Rotary College, Khed', '#ff8a5c', 3); S.pin('pillai', 'Pillai College, Panvel', '#ff8a5c', 5); S.route('khed', .11); S.route('panvel', .24); return S;
}
