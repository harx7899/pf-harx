/* The film's sets. Each returns { scene, tick(t, dt), ... } */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as N from './nature.js';
const { C, rnd, fbm, noise } = N, V = (x, y, z) => new THREE.Vector3(x, y, z);
let R, pm; export const useRenderer = r => { R = r; pm = new THREE.PMREMGenerator(r); };
export const pmrem = () => pm;
export const quality = { grass: 1, shadow: 2048 };

function stage({ skyOpt, fog, sun, sunColor, sunI, amb, ground, ambI = .6, envI = .6, shadow = 14, rimColor, rimI = 0 }) {
  const s = new THREE.Scene(); const sk = N.sky({ ...skyOpt, sun }); s.add(sk);
  const es = new THREE.Scene(); es.add(N.sky({ ...skyOpt, sun, stars: 0, r: 50 })); s.environment = pm.fromScene(es, .02).texture; s.environmentIntensity = envI; if (fog) s.fog = new THREE.FogExp2(fog[0], fog[1]);
  const l = new THREE.DirectionalLight(sunColor, sunI); l.userData.off = V(...sun).normalize().multiplyScalar(40); l.position.copy(l.userData.off); l.castShadow = true; l.shadow.mapSize.setScalar(quality.shadow); const c = l.shadow.camera; c.left = c.bottom = -shadow; c.right = c.top = shadow; c.near = 1; c.far = 90; l.shadow.bias = -.0005; l.shadow.normalBias = .03; l.shadow.radius = 4; s.add(l, l.target);
  s.add(new THREE.HemisphereLight(amb, ground, ambI)); let rim; if (rimI) { rim = new THREE.DirectionalLight(rimColor, rimI); rim.position.set(-sun[0], .6, -sun[2]); s.add(rim); }
  const focus = p => { l.target.position.copy(p); l.position.copy(p).add(l.userData.off); }; return { scene: s, sun: l, focus, sky: sk };
}
export const box = (w, h, d, col, o = {}) => { const m = new THREE.Mesh(o.r === 0 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, Math.min(o.r ?? .03, w / 2.1, h / 2.1, d / 2.1)), col.isMaterial ? col : new THREE.MeshStandardMaterial({ color: col, roughness: o.rough ?? .85, metalness: o.metal ?? 0, ...(o.em ? { emissive: o.em, emissiveIntensity: o.ei ?? 1 } : {}) })); m.castShadow = o.cast ?? true; m.receiveShadow = true; if (o.p) m.position.set(...o.p); if (o.ro) m.rotation.set(...o.ro); return m; };
export function textTex(draw, w = 1024, h = 256) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export const FONT = 'Montserrat,Figtree,"Segoe UI",system-ui,sans-serif';
export function people(n, place, cols, seed = 2) { // simple background figures, grounded with dark shoes
  const G = new THREE.Group(), r = rnd(seed); const body = new THREE.LatheGeometry([[.001, .50], [.055, .50], [.07, .45], [.16, .42], [.205, .36], [.20, .08], [.23, -.24], [.28, -.78], [.22, -.88], [.17, -.95], [.001, -.95]].map(p => new THREE.Vector2(...p)), 18).scale(1.12, 1, .82), head = new THREE.SphereGeometry(.12, 14, 12); const A = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ roughness: .9 }), n), B = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ roughness: .75 }), n), H = new THREE.InstancedMesh(new THREE.SphereGeometry(.128, 14, 10, 0, 6.3, 0, 1.75), new THREE.MeshStandardMaterial({ color: '#17110f', roughness: .65 }), n); const M = new THREE.Matrix4(), P = []; for (let i = 0; i < n; i++) { const p = place(r, i); P.push([...p, r() * 6]); B.setColorAt(i, C(['#8a5b3f', '#a16d4f', '#7a4d34'][i % 3])); A.setColorAt(i, C(cols[i % cols.length])); }
  for (const o of [A, B, H]) { o.castShadow = true; o.frustumCulled = false; G.add(o); } G.userData.tick = (t, amp = 0) => { P.forEach((p, i) => { const j = amp * Math.max(0, Math.sin(t * 5 + p[3])); M.makeTranslation(p[0], p[1] + .95 + j * .16, p[2]); A.setMatrixAt(i, M); M.makeTranslation(p[0], p[1] + 1.55 + j * .17, p[2]); B.setMatrixAt(i, M); M.makeTranslation(p[0], p[1] + 1.575 + j * .17, p[2] - .012); H.setMatrixAt(i, M); }); A.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = H.instanceMatrix.needsUpdate = true; }; G.userData.tick(0); return G;
}
const LEAF = ['#4f7d24', '#3c6a1f', '#6b942c', '#2f5a22', '#86a838'];

/* ---------- 1. Chiplun: laterite path, palms, tiled house, river and forested hills ---------- */
export function chiplun() {
  const st = stage({ skyOpt: { top: '#5f9fc9', mid: '#a8cfdc', low: '#f2e6cc', cloud: .62, cloudColor: '#fffaf0', sunColor: '#fff0cc' }, fog: ['#c9dcd4', .0088], sun: [-.62, .50, .42], sunColor: '#ffe2b0', sunI: 3.6, amb: '#cfe6f2', ground: '#7a5a38', ambI: .75, envI: .55, shadow: 13, rimColor: '#cfe8ff', rimI: .8 }), s = st.scene;
  const path = z => Math.sin(z * .13) * 1.5; const H = (x, z) => { const d = Math.abs(x - path(z)); let h = fbm(x * .13 + 5, z * .13, 4) * .9 - .45; h *= Math.min(1, Math.max(0, (d - 1.2) / 3)); h += Math.max(0, d - 1.4) * .035 - .02 * noise(x * 3, z * 3); if (z < -34) h -= Math.min(2.6, (-34 - z) * .28); if (z < -56) h += Math.min(3.2, (-56 - z) * .4); return h; };
  const red = C('#8a3d1f'), red2 = C('#b65c33'), gr = C('#3d5a1c'), gr2 = C('#6f8a2e');
  const g = N.terrain(110, 110, 190, 190, H, (c, x, y, z) => { const d = Math.abs(x - path(z)) + (fbm(x * .9, z * .9) - .5) * 1.6; const t = Math.min(1, Math.max(0, (d - 1.15) / .75)); c.copy(red).lerp(red2, noise(x * 1.7, z * 1.7)); const q = new THREE.Color().copy(gr).lerp(gr2, noise(x * .5, z * .5)); c.lerp(q, t); }); s.add(g);
  // river and the far bank
  const riv = N.water(130, 26, '#35564f'); riv.position.set(0, -1.15, -47); s.add(riv);
  // hills behind, covered in trees
  const HH = (x, z) => { const a = Math.exp(-(((x + 30) / 34) ** 2)) * 30 + Math.exp(-(((x - 42) / 40) ** 2)) * 22 + Math.exp(-(((x - 4) / 60) ** 2)) * 9; return Math.max(-2, a * Math.min(1, Math.max(0, (-z - 62) / 46)) * (.8 + .5 * fbm(x * .05, z * .05))) - .4; };
  const hill = N.terrain(300, 130, 90, 40, (x, z) => HH(x, z - 120), (c, x) => c.set('#2d4a1c')); hill.position.z = -120; s.add(hill);
  const r = rnd(11), L = []; for (let i = 0; i < 1500 * Math.min(1, quality.grass + .25); i++) { const x = (r() - .5) * 230, z = -60 - r() * 78; const k = 2.0 + r() * 2.3; L.push([x, HH(x, z) + k * .35, z, k, LEAF[r() * 5 | 0], .85]); } const far = N.foliage(L, { cards: 13, seed: 3, amp: .02, light: .95, far: true }); s.add(far);
  const S = []; for (let i = 0; i < 230; i++) { const z = 12 - r() * 60, side = r() < .5 ? -1 : 1, x = path(z) + side * (4.4 + r() * r() * 26); if (side > 0 && z < -9 && z > -22 && x < 15) continue; const k = .45 + r() * 1.05; S.push([x, H(x, z) + k * .42, z, k, LEAF[r() * 5 | 0], .8]); } for (let i = 0; i < 90; i++) { const x = (r() - .5) * 100, z = -33 - r() * 3; const k = .7 + r() * .8; if (Math.abs(x - path(z)) > 3) S.push([x, H(x, z) + k * .4, z, k, LEAF[r() * 5 | 0], .8]); } const near = N.foliage(S, { cards: 34, seed: 7, amp: .05 }); near.castShadow = true; near.receiveShadow = true; s.add(near);
  // palms
  const K = [N.palmGeo(7.6, 1.5, 1), N.palmGeo(9.4, -1.1, 2), N.palmGeo(6.2, 2.2, 3)], P = [[0, -3.1, 0, 1.5, 1, 2.4], [1, 4.2, 0, -3.5, 1, .4], [2, -5.6, 0, -6, 1.05, 1.2], [0, 6.8, 0, -8, 1, 3.6], [1, -7.4, 0, -13, 1, 4.4], [2, -4.4, 0, -19, 1.1, 5], [0, 5.2, 0, -26, 1, 0]]; for (let i = 0; i < 26; i++) { const x = (r() - .5) * 90, z = -10 - r() * 26; if (Math.abs(x - path(z)) < 4 || (x > 2 && x < 16 && z > -24)) continue; P.push([i % 3, x, 0, z, .85 + r() * .4, r() * 6]); } P.forEach(p => { p[2] = H(p[1], p[3]) - .05; }); s.add(N.palms(K, P));
  // house with Mangalore tiles + warm verandah glow
  const house = new THREE.Group(); house.position.set(8.6, H(8.6, -15) + .1, -15.5); house.rotation.y = -.62; s.add(house); const wall = '#e9d3a4', wood = '#5a3521';
  const porchGlow = new THREE.PointLight('#ffb768', 4.5, 8.5, 1.6); porchGlow.position.set(0, 1.85, 2.2); house.add(porchGlow);
  house.add(box(7.6, .5, 5.8, '#7c4631', { p: [0, .1, 0], r: .04 }), box(6.4, 2.5, 3.8, wall, { p: [0, 1.6, -.6], r: .02 })); house.add(box(6.42, .5, 3.82, '#a34a2e', { p: [0, .6, -.6], r: .02 }));
  const tile = new THREE.MeshStandardMaterial({ color: '#b4512c', roughness: .85 }); const tg = new THREE.CylinderGeometry(.105, .115, .36, 8, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2); const roofN = []; for (const [sd, L2] of [[1, 3.45], [-1, 2.75]]) { for (let a = 0; a < 38; a++) for (let b = 0; b < L2 / .3; b++) roofN.push([-3.98 + a * .215, b * .3, sd]); } const roof = new THREE.InstancedMesh(tg, tile, roofN.length), M = new THREE.Matrix4(); tile.side = THREE.DoubleSide; const pitch = .56; roofN.forEach(([x, b, sd], i) => { const e = new THREE.Euler(pitch, sd > 0 ? 0 : Math.PI, 0, 'YXZ'); M.compose(V(x, 4.35 - b * Math.sin(pitch), -.6 + sd * b * Math.cos(pitch)), new THREE.Quaternion().setFromEuler(e), V(1, 1, 1)); roof.setMatrixAt(i, M); roof.setColorAt(i, C('#ffffff').multiplyScalar(.6 + r() * .6)); }); roof.castShadow = roof.receiveShadow = true; house.add(roof);
  for (const sd of [1, -1]) { const L2 = sd > 0 ? 3.5 : 2.8; house.add(box(8.2, .05, L2, '#5a2716', { p: [0, 4.27 - L2 / 2 * Math.sin(pitch), -.6 + sd * L2 / 2 * Math.cos(pitch)], ro: [sd * pitch, 0, 0], r: 0 })); } house.add(new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, 8.2, 10).rotateZ(Math.PI / 2), tile)); house.children.at(-1).position.set(0, 4.38, -.6);
  for (const x of [-3.2, 3.2]) { const t = new THREE.Shape([new THREE.Vector2(-1.9, 0), new THREE.Vector2(1.9, 0), new THREE.Vector2(0, 1.4)]); const m = new THREE.Mesh(new THREE.ShapeGeometry(t), new THREE.MeshStandardMaterial({ color: wall, side: 2, roughness: .9 })); m.rotation.y = Math.PI / 2; m.position.set(x, 2.84, -.6); house.add(m); }
  for (let i = 0; i < 5; i++) house.add(box(.15, 2.0, .15, wood, { p: [-3.5 + i * 1.75, 1.3, 2.05] })); house.add(box(1, 1.9, .08, '#3f6b63', { p: [0, 1.32, 1.32] }), box(1.2, 2.05, .05, wood, { p: [0, 1.36, 1.30] })); for (const x of [-2, 2]) { house.add(box(1.1, 1.05, .06, wood, { p: [x, 1.65, 1.30] }), box(.92, .87, .07, '#ffcf7a', { p: [x, 1.65, 1.31], em: '#ffb14a', ei: .5 })); for (let k = 0; k < 5; k++) house.add(box(.025, .87, .03, wood, { p: [x - .36 + k * .18, 1.65, 1.36], r: 0 })); }
  const tul = new THREE.Group(); tul.position.set(4.6, H(4.6, -8.4), -8.4); tul.add(box(.95, .25, .95, '#d9c7a4', { p: [0, .12, 0] }), box(.62, .75, .62, '#c8543a', { p: [0, .6, 0] }), box(.78, .14, .78, '#e8d8b6', { p: [0, 1.0, 0] })); s.add(tul); const tl = N.foliage([[4.6, H(4.6, -8.4) + 1.42, -8.4, .42, '#4f7d24', 1.1]], { cards: 22, seed: 12 }); s.add(tl);
  // grass, laterite stones
  s.add(N.grass(26000 * quality.grass | 0, q => { const z = 10 - q() * 34, x = path(z) + (q() - .5) * 24, d = Math.abs(x - path(z)); if (d < 1.15 + noise(x * 2, z * 2) * .7) return null; return [x, H(x, z), z, d < 2.2 ? .7 : 1.15]; }));
  s.add(N.stones(900, q => { const z = 10 - q() * 38, x = path(z) + (q() - .5) * 5.4, k = .012 + q() ** 5 * .13; return [x, H(x, z) + k * .3, z, k]; }, '#9c4a28'));
  const fog = N.mist([[-22, 5, -58, 60, 12, .9], [20, 4, -60, 70, 11, .9], [0, 12, -84, 100, 16, .7], [-40, 16, -90, 80, 14, .6], [44, 13, -92, 80, 14, .6]], '#eaf2ee', .55); s.add(fog);
  // golden morning sun-glow halo over the forested hills
  const dawnHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ffe0a8', transparent: true, opacity: .48, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  dawnHalo.position.set(-28, 22, -78); dawnHalo.scale.set(68, 42, 1); s.add(dawnHalo);
  // drifting warm morning pollen / sunlit dust motes
  const nM = 160, mg = new THREE.BufferGeometry(), mp = new Float32Array(nM * 3), md = [];
  for (let i = 0; i < nM; i++) md.push([(r() - .5) * 26, .4 + r() * 6.5, 6 - r() * 34, r() * 6.28, .25 + r() * .4]);
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ size: .075, map: glow(), color: '#ffe6ab', transparent: true, opacity: .68, blending: THREE.AdditiveBlending, depthWrite: false }));
  motes.frustumCulled = false; s.add(motes);
  // birds
  const bird = new THREE.BufferGeometry(); bird.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -.5, .12, .08, -.45, .12, -.12, 0, 0, 0, .45, .12, -.12, .5, .12, .08], 3)); const B = []; for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(bird, new THREE.MeshBasicMaterial({ color: '#2c3338', side: 2 })); b.userData.o = [(i % 5) * 1.6 - 3, Math.abs(i - 4) * .5 + (i % 2) * .4, i * .9]; B.push(b); s.add(b); }
  return { ...st, H, path, tick(t) { fog.userData.tick(t); const pa = mg.attributes.position; for (let i = 0; i < nM; i++) { const [x, y, z, ph, sp] = md[i]; pa.setXYZ(i, x + Math.sin(t * sp + ph) * .8, y + Math.sin(t * sp * .7 + ph * 2) * .35, z + Math.cos(t * sp * .5 + ph) * .5); } pa.needsUpdate = true; B.forEach((b, i) => { const o = b.userData.o; b.position.set(-26 + t * 2.3 + o[0], 15 + o[1] + Math.sin(t + i) * .3, -40 + o[2]); b.scale.set(1, Math.sin(t * 9 + i * 1.7) * 2.2, 1); }); } };
}

/* ---------- 2. The train to the city, on a viaduct at golden hour ---------- */
export function train() {
  const st = stage({ skyOpt: { top: '#4b6fa5', mid: '#e0a27a', low: '#ffd59a', cloud: .72, cloudColor: '#ffd9b8', sunColor: '#ffc27a' }, fog: ['#e8b48a', .0062], sun: [.55, .26, -.78], sunColor: '#ffb56b', sunI: 4.2, amb: '#b9b6da', ground: '#5a4632', ambI: 1.0, envI: .75, shadow: 34, rimColor: '#8fb0ff', rimI: 1.0 }), s = st.scene, r = rnd(21);
  const H = (x, z) => { const v = Math.abs(z) / 60; return -15 + Math.min(1, v * v) * (15 + 16 * fbm(x * .02 + 3, z * .02)) + fbm(x * .08, z * .08) * 4; };
  s.add(N.terrain(420, 260, 130, 80, H, (c, x, y) => { c.set('#4a5a22').lerp(C('#8a7a34'), noise(x * .06, y * .2)); })); const w = N.water(420, 26, '#6b5a4c'); w.position.y = -12.4; s.add(w);
  const L = []; for (let i = 0; i < 1500 * Math.min(1, quality.grass + .3); i++) { const x = (r() - .5) * 330, z = (r() - .5) * 230; if (Math.abs(z) < 11) continue; const k = 1.3 + r() * 2.2; L.push([x, H(x, z) + k * .4, z, k, ['#5d7a26', '#7c8d30', '#48691f', '#94903a'][r() * 4 | 0], .85]); } s.add(N.foliage(L, { cards: 14, seed: 5, amp: .02, far: true }));
  const K = [N.palmGeo(8, 1.4, 5), N.palmGeo(10, -1, 6)], P = []; for (let i = 0; i < 46; i++) { const x = (r() - .5) * 200, z = (r() < .5 ? -1 : 1) * (16 + r() * 46); P.push([i % 2, x, H(x, z), z, 1 + r() * .5, r() * 6]); } s.add(N.palms(K, P));
  const con = new THREE.MeshStandardMaterial({ color: '#b49e88', roughness: .92 }); for (let i = -12; i <= 12; i++) { const p = box(2.2, 26, 2.6, con, { p: [i * 16, -13.6, 0], r: .1 }); s.add(p, box(3.4, .8, 3.9, con, { p: [i * 16, -1.0, 0], r: .05 })); } s.add(box(420, 1.1, 4.4, con, { p: [0, -.25, 0], r: 0 })); for (const z of [2.1, -2.1]) s.add(box(420, .5, .16, con, { p: [0, .5, z], r: 0 })); for (const z of [.75, -.75]) s.add(box(420, .14, .08, '#958880', { p: [0, .42, z], r: 0, metal: .85, rough: .3 }));
  // Wooden railway sleepers & sleek overhead catenary masts along the viaduct
  const slp = new THREE.InstancedMesh(new THREE.BoxGeometry(.26, .08, 2.1), new THREE.MeshStandardMaterial({ color: '#4d3a2c', roughness: .95 }), 220), Ms = new THREE.Matrix4();
  for (let i = 0; i < 220; i++) { Ms.makeTranslation(-110 + i * 1.0, .33, 0); slp.setMatrixAt(i, Ms); }
  slp.receiveShadow = true; slp.frustumCulled = false; s.add(slp);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#5b5658', metalness: .6, roughness: .45 });
  for (let i = -5; i <= 5; i++) { const px = i * 24; s.add(box(.14, 5.4, .14, poleMat, { p: [px, 3.0, -2.02], r: 0, cast: false }), box(.10, .10, 2.2, poleMat, { p: [px, 5.5, -1.0], r: 0, cast: false })); }
  s.add(box(320, .025, .025, new THREE.MeshBasicMaterial({ color: '#f3d1aa', transparent: true, opacity: .45 }), { p: [0, 5.38, 0], r: 0, cast: false }));
  const T = new THREE.Group(); s.add(T); const blue = '#24589e', cream = '#f2e4c4', winMat = new THREE.MeshStandardMaterial({ color: '#ffe3a8', emissive: '#ffba62', emissiveIntensity: 1.65, roughness: .18 }), dark = new THREE.MeshStandardMaterial({ color: '#1f2329', roughness: .55, metalness: .45 });
  const beamGeo = new THREE.ConeGeometry(2.4, 16, 20, 1, true).rotateZ(Math.PI / 2);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU;varying vec3 vN,vV;void main(){vU=uv;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'varying vec2 vU;varying vec3 vN,vV;void main(){float edge=pow(max(abs(dot(vN,vV)),1e-4),1.8);float along=smoothstep(0.,.12,vU.y)*(1.-smoothstep(.15,1.,vU.y));gl_FragColor=vec4(vec3(1.,.86,.62)*edge*along*.22,1.);}'
  });
  const LC = 13.6; for (let i = 0; i < 9; i++) { const g = new THREE.Group(); g.position.x = -i * (LC + .7); T.add(g); if (i === 0) {
      g.add(box(LC, 2.95, 2.74, '#be3f28', { p: [0, 2.38, 0], r: .34, rough: .36, metal: .18 }), box(LC + .02, .48, 2.78, '#f6e8ca', { p: [0, 1.98, 0], r: .10, rough: .38 }), box(LC - .8, .32, 1.5, dark, { p: [-.2, 3.98, 0], r: .06 }));
      // Sloped aero cab nose + glossy front windshield + recessed louvers
      g.add(box(1.5, 2.4, 2.58, '#c9462d', { p: [LC / 2 - .25, 2.15, 0], r: .36, ro: [0, 0, -.18], rough: .32, metal: .22 }));
      g.add(box(.16, .95, 2.08, new THREE.MeshStandardMaterial({ color: '#1b2c3d', roughness: .08, metalness: .72, envMapIntensity: 1.8 }), { p: [LC / 2 + .22, 2.92, 0], ro: [0, 0, -.22] }));
      for (const z of [.76, -.76]) { const hl = new THREE.Mesh(new THREE.SphereGeometry(.18, 14, 10), new THREE.MeshBasicMaterial({ color: '#fff6da' })); hl.position.set(LC / 2 + .46, 1.62, z); g.add(hl); const hs = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ffd996', transparent: true, opacity: .82, blending: THREE.AdditiveBlending, depthWrite: false })); hs.scale.set(2.2, 2.2, 1); hs.position.set(LC / 2 + .52, 1.62, z); g.add(hs); }
      const bm = new THREE.Mesh(beamGeo, beamMat); bm.position.set(LC / 2 + 9.4, 1.62, 0); g.add(bm);
      for (let k = 0; k < 7; k++) g.add(box(.9, .72, 2.76, dark, { p: [-4.6 + k * 1.5, 3.05, 0] }));
    } else {
      g.add(box(LC, 2.75, 2.65, blue, { p: [0, 2.3, 0], r: .24, rough: .42, metal: .14 }), box(LC + .01, .95, 2.68, cream, { p: [0, 2.75, 0], r: .06, rough: .46 }), box(LC - .3, .28, 2.2, '#9aa4ab', { p: [0, 3.72, 0], r: .12 }));
      for (let k = 0; k < 9; k++) { g.add(box(.86, .62, 2.72, winMat, { p: [-5.2 + k * 1.3, 2.76, 0], cast: false })); if (k % 2 === 0) { const ws = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ffcb80', transparent: true, opacity: .20, blending: THREE.AdditiveBlending, depthWrite: false })); ws.position.set(-5.2 + k * 1.3, 2.76, 1.48); ws.scale.set(2.1, 1.5, 1); g.add(ws); } }
      for (const x of [-6.2, 6.2]) g.add(box(.72, 1.9, 2.71, '#1a3f72', { p: [x, 2.05, 0] }));
    } for (const x of [-4.6, 4.6]) { g.add(box(2.6, .45, 1.9, dark, { p: [x, .85, 0] })); for (const q of [-.8, .8]) for (const z of [.78, -.78]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .12, 20).rotateX(Math.PI / 2), dark); wh.position.set(x + q, .86, z); wh.castShadow = true; g.add(wh); } } }
  const m = N.mist([[-60, -7, -26, 90, 12, 1], [50, -8, -30, 100, 12, 1], [0, 2, -90, 180, 22, .9], [-20, -9, 24, 90, 9, .6]], '#ffd9b0', .45); s.add(m);
  // Distant sunlit city skyline with faint glowing dusk windows — foreshadowing Panvel and the future ahead
  const cg = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#786e8a', roughness: .85, metalness: .15 }), 130), M = new THREE.Matrix4();
  const winDots = [], dotGeo = new THREE.PlaneGeometry(1.1, .7), dotMat = new THREE.MeshBasicMaterial({ color: '#ffd99a' });
  for (let i = 0; i < 130; i++) { const x = 75 + r() * 190, z = -70 - r() * 64, h = 16 + r() ** 2 * 52, bw = 4 + r() * 6; M.compose(V(x, h / 2 - 6, z), new THREE.Quaternion(), V(bw, h, 4 + r() * 5)); cg.setMatrixAt(i, M); cg.setColorAt(i, C(['#8c7a8d', '#6e6f92', '#a88788'][i % 3])); if (i % 2 === 0) winDots.push([x, h * (.35 + r() * .48) - 4, z + 3.2]); }
  cg.frustumCulled = false; s.add(cg);
  const wd = new THREE.InstancedMesh(dotGeo, dotMat, winDots.length); winDots.forEach((p, i) => { Ms.makeTranslation(p[0], p[1], p[2]); wd.setMatrixAt(i, Ms); }); wd.frustumCulled = false; s.add(wd);
  return { ...st, train: T, tick(t) { m.userData.tick(t); } };
}

/* ---------- 3. College: the campus and graduation day ---------- */
export function college() {
  const st = stage({ skyOpt: { top: '#3f86c9', mid: '#8fc4e6', low: '#eef0e0', cloud: .55, sunColor: '#fff2cf' }, fog: ['#cfe0ea', .006], sun: [.52, .62, .60], sunColor: '#fff0d2', sunI: 3.7, amb: '#cfe4ff', ground: '#8a7d66', ambI: .85, envI: .55, shadow: 13, rimColor: '#ffffff', rimI: .5 }), s = st.scene, r = rnd(31);
  const pav = N.terrain(120, 90, 60, 44, () => 0, (c, x, y, z) => { const p = (Math.abs(x) < 7 || (z > -9 && z < 4)); c.set(p ? '#c9b99c' : '#58812f'); if (p && ((Math.round(x) + Math.round(z)) & 1)) c.multiplyScalar(.93); }); s.add(pav);
  const B = new THREE.Group(); B.position.z = -17; s.add(B); const cr = '#efe5d2', br = '#a8553a', glass = new THREE.MeshStandardMaterial({ color: '#5f8ca3', roughness: .08, metalness: .75, envMapIntensity: 1.6 });
  for (const [x, w, h, z] of [[0, 13, 13.5, 0], [-15.6, 18, 10.6, -1.2], [15.6, 18, 10.6, -1.2]]) { B.add(box(w, h, 8, cr, { p: [x, h / 2 + 1, z - 4], r: .04 })); const nf = Math.round((h - 1) / 2.4), nw = Math.round(w / 1.8); for (let f = 0; f < nf; f++) { const y = 2.5 + f * 2.4; B.add(box(w + .1, .22, .7, '#d8c6a6', { p: [x, y + 1.35, z + .12], r: .02 })); if (x === 0 && f < 2) continue; for (let k = 0; k < nw; k++) { const xx = x - w / 2 + (k + .5) * w / nw; B.add(box(w / nw * .62, 1.45, .12, glass, { p: [xx, y + .35, z + .03], cast: false, r: .01 })); } } for (let k = 0; k <= nw; k += 2) B.add(box(.34, h - .4, .55, k % 4 ? cr : br, { p: [x - w / 2 + k * w / nw, h / 2 + .9, z + .2], r: .02 })); B.add(box(w + .7, .55, 9, br, { p: [x, h + 1.2, z - 4], r: .05 })); }
  for (const x of [-4.8, -1.75, 1.75, 4.8]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.34, .38, 5.2, 24), new THREE.MeshStandardMaterial({ color: '#f6eedd', roughness: .7 })); c.position.set(x, 3.6, 2.5); c.castShadow = c.receiveShadow = true; B.add(c, box(1, .28, 1, '#e3d3b4', { p: [x, 1.12, 2.5] }), box(1, .28, 1, '#e3d3b4', { p: [x, 6.15, 2.5] })); } B.add(box(12.4, 1.55, 3.6, cr, { p: [0, 7.05, 1.4] }), box(12.8, .3, 4, br, { p: [0, 7.95, 1.4] }), box(9.4, 4.7, .2, glass, { p: [0, 3.3, .14], cast: false }));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 1.3), new THREE.MeshStandardMaterial({ transparent: true, roughness: .5, map: textTex((g, w, h) => { g.fillStyle = '#7c2f1d'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 150px ${FONT}`; g.fillText('PILLAI COLLEGE', w / 2, h / 2 - 22); g.font = `600 62px ${FONT}`; g.fillText('ARTS, COMMERCE & SCIENCE  ·  NEW PANVEL', w / 2, h / 2 + 84); }, 2048, 230) })); sign.position.set(0, 7.03, 3.22); B.add(sign);
  for (let i = 0; i < 6; i++) s.add(box(12 + i * .9, .17, 1.2 + i * .7, '#d9cbb0', { p: [0, 1.0 - i * .17 - .08, -13.1 + i * .35], r: .015 })); s.add(box(13, 1, 4.2, '#d9cbb0', { p: [0, .5, -15.4], r: .02 }));
  const K = [N.palmGeo(7, .9, 8), N.palmGeo(8.4, -.7, 9)]; s.add(N.palms(K, [[0, -8.6, 0, -9.5, 1, 1], [1, 8.6, 0, -9.5, 1, 2], [0, -14, 0, -7, 1, 3], [1, 14, 0, -7, .95, 4], [0, 21, 0, -9, 1.1, 5], [1, -21, 0, -9, 1.1, 0]]));
  const L = []; for (let i = 0; i < 44; i++) { const sd = i % 2 ? 1 : -1; L.push([sd * (7.6 + (i >> 1) * .82), .42, -11.4 + (i % 3) * .1, .62, LEAF[i % 5], .8]); } for (let i = 0; i < 34; i++) { const x = (r() - .5) * 100, k = 2 + r() * 2; if (Math.abs(x) > 26) L.push([x, k * .9 + 1, -24 - r() * 14, k, LEAF[i % 5], 1]); } const fo = N.foliage(L, { cards: 30, seed: 6 }); fo.castShadow = true; s.add(fo); s.add(N.grass(7000 * quality.grass | 0, q => { const x = (q() - .5) * 44, z = -11 + q() * 2.2; return Math.abs(x) > 7.2 ? [x, 0, z, .7] : null; }));
  // bunting and banner (with taut support cords)
  const flags = new THREE.Group(); s.add(flags); const fc = ['#e2572b', '#f2b33d', '#2f7f86', '#f7efe0', '#c23b52']; const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-.16, 0, 0, .16, 0, 0, 0, -.42, 0], 3)); tri.computeVertexNormals(); const cordMat = new THREE.MeshBasicMaterial({ color: '#3b332c' });
  for (let q = 0; q < 3; q++) { const pts = []; const sd = q === 1 ? 0 : q ? 1 : -1; for (let i = 0; i < 34; i++) { const t = i / 33, p = sd ? V(sd * (4.2 + 9 * t), 6.6 - Math.sin(t * Math.PI) * 1.4, -9 + t * 5) : V(-13 + 26 * t, 9.4 - Math.sin(t * Math.PI) * .9, -9.5); pts.push(p); const f = new THREE.Mesh(tri, new THREE.MeshStandardMaterial({ color: fc[(i + q) % 5], side: 2, roughness: .8 })); f.position.copy(p); f.userData.p = i + q; flags.add(f); } s.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, .016, 5), cordMat)); }
  // thrown caps and confetti
  const caps = []; const capMat = new THREE.MeshStandardMaterial({ color: '#15182a', roughness: .7 }); for (let i = 0; i < 26; i++) { const g = new THREE.Group(); g.add(box(.26, .014, .26, capMat, { r: .004 }), new THREE.Mesh(new THREE.CylinderGeometry(.095, .085, .08, 20), capMat)); g.children[1].position.y = -.045; g.userData = { x: (r() - .5) * 9, z: -5 - r() * 5, v: 6.3 + r() * 2, d: r() * .5, sx: (r() - .5) * 1.2, r: [r() * 6, r() * 6, r() * 9] }; g.visible = false; caps.push(g); s.add(g); }
  const nC = 900, cf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.045, .07), new THREE.MeshStandardMaterial({ side: 2, roughness: .5 }), nC), cd = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); for (let i = 0; i < nC; i++) { cd.push([(r() - .5) * 13, r() * 4, -9 + r() * 10, r() * 6, .5 + r() * .8]); cf.setColorAt(i, C([...fc, '#fff'][i % 6])); } cf.frustumCulled = false; cf.visible = false; s.add(cf);
  const crowd = people(26, (q, i) => { const row = i / 9 | 0, k = i % 9; return [(k - 4) * 1.15 + (row % 2) * .5 + (k >= 4 ? .8 : -.8), 0, -6.4 - row * 1.25]; }, ['#151b30', '#1c2440', '#232944', '#181e36'], 5); s.add(crowd); const cbo = new THREE.InstancedMesh(new THREE.BoxGeometry(.30, .018, .30), capMat, 26); cbo.frustumCulled = false; s.add(cbo);
  let burst = -1; return { ...st, start() { burst = -1; caps.forEach(c => c.visible = false); cf.visible = false; cbo.visible = true; }, party(t) { if (burst < 0) burst = t; }, tick(t) { flags.children.forEach(f => { f.rotation.x = Math.sin(t * 3 + f.userData.p) * .35; f.rotation.y = Math.sin(t * 2 + f.userData.p * 1.3) * .2; }); const b = burst < 0 ? -1 : t - burst; crowd.userData.tick(t, b >= 0 ? 1 : 0); if (b < 0) for (let i = 0; i < 26; i++) { const row = i / 9 | 0, k = i % 9; M.compose(V((k - 4) * 1.15 + (row % 2) * .5 + (k >= 4 ? .8 : -.8), 1.66, -6.4 - row * 1.25), q.setFromEuler(e.set(0, .78 + i, 0)), V(1, 1, 1)); cbo.setMatrixAt(i, M); } cbo.instanceMatrix.needsUpdate = true; cbo.visible = b < 0;
      if (b >= 0) { caps.forEach(c => { const u = c.userData, k = b - u.d; c.visible = k > 0 && k < 3; if (!c.visible) return; c.position.set(u.x + u.sx * k, Math.max(.05, 1.75 + u.v * k - 4.4 * k * k), u.z); c.rotation.set(u.r[0] + k * 5, u.r[1] + k * 3, u.r[2] + k * 2); }); cf.visible = true; for (let i = 0; i < nC; i++) { const c = cd[i], y = 1 + Math.min(1, b * 2.2) * (5.2 + c[1]) - Math.max(0, b - .25) * c[4] * 1.15; e.set(t * 4 + c[3], t * 3 * c[4] + c[3], c[3]); M.compose(V(c[0] + Math.sin(t * 2 + c[3]) * .3, y < .02 ? .02 : y, c[2]), q.setFromEuler(e), V(1, 1, 1)); cf.setMatrixAt(i, M); } cf.instanceMatrix.needsUpdate = true; } } };
}

/* ---------- 4. The room at night: too many languages, then the light ---------- */
export const LANGS = ['Java', 'C++', 'Python', 'JavaScript', 'C#', 'PHP', 'Kotlin', 'Swift', 'Go', 'Rust', 'Ruby', 'SQL', 'HTML', 'CSS', 'TypeScript', 'Perl', 'Scala', 'Dart', 'R', 'C', 'Bash', 'Lua', '{ }', '</>', ';', 'null', 'Error', '404'];
export function room() {
  const s = new THREE.Scene(); s.background = C('#05070f'); const es = new THREE.Scene(); es.add(N.sky({ top: '#0b1530', mid: '#1c2b52', low: '#3a2f4a', cloud: 0, sun: [0, 1, 0], sunColor: '#000', r: 30 })); s.environment = pm.fromScene(es, .04).texture; s.environmentIntensity = .35; s.fog = new THREE.FogExp2('#070a16', .035);
  const wood = '#6b4330', wallC = '#39456a'; s.add(box(9, .1, 8, '#4a3328', { p: [0, -.05, 0], r: 0 }), box(9, 5, .1, wallC, { p: [0, 2.5, -2.6], r: 0 }), box(.1, 5, 8, wallC, { p: [-3.6, 2.5, 0], r: 0 })); for (let i = 0; i < 18; i++) s.add(box(.012, .012, 8, '#2c1d16', { p: [-4.3 + i * .5, .002, 0], r: 0, cast: false }));
  // window with moonlight
  const win = new THREE.Group(); win.position.set(1.95, 2.25, -2.52); s.add(win); const nightT = textTex((g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0d1c44'); q.addColorStop(1, '#4b5f9a'); g.fillStyle = q; g.fillRect(0, 0, w, h); const r = rnd(8); g.fillStyle = '#fff'; for (let i = 0; i < 120; i++) { g.globalAlpha = r(); g.fillRect(r() * w, r() * h * .7, 2, 2); } g.globalAlpha = 1; g.fillStyle = '#f6f1d8'; g.beginPath(); g.arc(w * .68, h * .27, 34, 0, 7); g.fill(); g.fillStyle = '#0a1024'; for (let i = 0; i < 16; i++) { const x = i * w / 16, b = h * (.62 + r() * .25); g.fillRect(x, b, w / 16 + 1, h); g.fillStyle = '#ffcf7a'; for (let k = 0; k < 7; k++) if (r() < .5) g.fillRect(x + 4 + r() * 20, b + 8 + r() * (h - b - 14), 5, 6); g.fillStyle = '#0a1024'; } }, 512, 512); const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.8), new THREE.MeshBasicMaterial({ map: nightT })); win.add(pane, box(1.9, .09, .12, '#d8cbb4', { p: [0, .94, .04] }), box(1.9, .09, .2, '#d8cbb4', { p: [0, -.94, .07] }), box(.09, 1.9, .12, '#d8cbb4', { p: [-.9, 0, .04] }), box(.09, 1.9, .12, '#d8cbb4', { p: [.9, 0, .04] }), box(.05, 1.8, .07, '#d8cbb4', { p: [0, 0, .04] }));
  // desk faces the camera; he sits behind it
  s.add(box(2.3, .07, .95, wood, { p: [0, .74, .62], rough: .5 })); for (const x of [-1.05, 1.05]) for (const z of [.22, 1.0]) s.add(box(.07, .74, .07, wood, { p: [x, .37, z] })); const chair = new THREE.Group(); chair.add(box(.52, .07, .5, '#26292f', { p: [0, .43, 0], r: .03 }), box(.50, .62, .06, '#26292f', { p: [0, .82, -.27], r: .03 }), box(.07, .4, .07, '#15171b', { p: [0, .2, 0] }), box(.6, .05, .07, '#15171b', { p: [0, .03, 0] }), box(.07, .05, .6, '#15171b', { p: [0, .03, 0] })); chair.position.set(0, 0, -.12); s.add(chair);
  const lap = new THREE.Group(); lap.position.set(0, .78, .56); s.add(lap); lap.add(box(.40, .018, .27, '#8e949c', { p: [0, .01, 0], r: .008, metal: .75, rough: .28 })); const lid = box(.38, .22, .012, '#8e949c', { p: [0, .11, .175], ro: [.50, 0, 0], r: .008, metal: .75, rough: .28 }); lap.add(lid);
  const codeTex = textTex((g, w, h) => { g.fillStyle = '#0d1832'; g.fillRect(0, 0, w, h); const r2 = rnd(42); for (let i = 0; i < 12; i++) { g.fillStyle = ['#7dd3fc', '#c4b5fd', '#86efac', '#fde68a'][i % 4]; g.fillRect(18 + (i % 3) * 14, 16 + i * 16, 40 + r2() * 140, 7); } }, 256, 224);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.36, .20), new THREE.MeshBasicMaterial({ map: codeTex, color: '#cfe0ff' })); scr.position.set(0, .114, .166); scr.rotation.set(-.50, Math.PI, 0, 'YXZ'); lap.add(scr);
  const bookC = ['#b8432f', '#2f6f77', '#d9a63a', '#4a5fa0', '#7a4c8c', '#d8cbb4']; const r = rnd(3); let y = .775; for (let i = 0; i < 7; i++) { const h = .035 + r() * .03; s.add(box(.30 + r() * .06, h, .22, bookC[i % 6], { p: [-.82, y + h / 2, .60], ro: [0, (r() - .5) * .5, 0], r: .006 })); y += h; } y = .775; for (let i = 0; i < 4; i++) { const h = .04 + r() * .03; const bw = .28, ry = (r() - .5) * .4; s.add(box(bw, h, .21, bookC[(i + 2) % 6], { p: [.86, y + h / 2, .50], ro: [0, ry, 0], r: .006 }), box(bw * .92, h * .65, .01, '#f4ebd9', { p: [.86, y + h / 2, .60], ro: [0, ry, 0], r: .002, cast: false })); y += h; } const mug = new THREE.Mesh(new THREE.CylinderGeometry(.045, .04, .1, 20), new THREE.MeshStandardMaterial({ color: '#e2572b', roughness: .35 })); mug.position.set(.50, .825, .75); s.add(mug); for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(.045 + r() * .02, 1), new THREE.MeshStandardMaterial({ color: '#ded8c8', flatShading: true })); p.position.set((r() - .5) * 3.2, .04, .9 + r() * 1.1); p.castShadow = true; s.add(p); }
  // Evocative Konkan coastal framed print on his wall
  s.add(box(1.8, .05, .28, wood, { p: [-1.9, 2.35, -2.38] })); for (let i = 0; i < 12; i++) { const h = .24 + r() * .12; s.add(box(.05 + r() * .03, h, .2, bookC[i % 6], { p: [-2.65 + i * .1, 2.375 + h / 2, -2.38], r: .005 })); }
  const fr = textTex((g, w, h) => {
    const sk = g.createLinearGradient(0, 0, 0, h * .65); sk.addColorStop(0, '#6aa0cc'); sk.addColorStop(.6, '#cfe3e0'); sk.addColorStop(1, '#f7e4bc'); g.fillStyle = sk; g.fillRect(0, 0, w, h);
    g.fillStyle = '#315e3b'; g.beginPath(); g.moveTo(0, h * .62); g.quadraticCurveTo(w * .24, h * .24, w * .52, h * .56); g.quadraticCurveTo(w * .78, h * .26, w, h * .52); g.lineTo(w, h * .76); g.lineTo(0, h * .76); g.fill();
    g.fillStyle = '#477a33'; g.beginPath(); g.moveTo(0, h * .72); g.quadraticCurveTo(w * .38, h * .46, w * .72, h * .68); g.lineTo(w, h * .60); g.lineTo(w, h * .82); g.lineTo(0, h * .82); g.fill();
    g.fillStyle = '#3c717a'; g.fillRect(0, h * .76, w, h * .09);
    g.fillStyle = '#537a29'; g.fillRect(0, h * .85, w, h * .15);
    g.fillStyle = '#a44a28'; g.beginPath(); g.moveTo(w * .36, h * .85); g.lineTo(w * .62, h * .85); g.lineTo(w * .76, h); g.lineTo(w * .22, h); g.fill();
  }, 512, 384);
  const f2 = new THREE.Mesh(new THREE.PlaneGeometry(.78, .58), new THREE.MeshStandardMaterial({ map: fr, roughness: .72 })); f2.position.set(-.35, 2.55, -2.515); s.add(box(.88, .68, .04, '#3a2418', { p: [-.35, 2.55, -2.545], r: .01 }), f2);
  // Soft feathered volumetric moonlight shaft from window
  const moonShaftMat = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uOp: { value: .14 } },
    vertexShader: 'varying vec2 vU;varying vec3 vN,vV;void main(){vU=uv;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'uniform float uOp;varying vec2 vU;varying vec3 vN,vV;void main(){float edge=pow(max(abs(dot(vN,vV)),1e-4),2.0);float along=smoothstep(0.,.22,vU.y)*(1.-smoothstep(.65,1.,vU.y));gl_FragColor=vec4(vec3(.56,.72,1.)*edge*along*uOp,1.);}'
  });
  const moonShaft = new THREE.Mesh(new THREE.ConeGeometry(1.35, 5.0, 20, 1, true), moonShaftMat);
  moonShaft.position.set(1.25, 1.75, -.85); moonShaft.rotation.set(.62, -.28, .44); s.add(moonShaft);
  // Holographic 2050 grid materializing radially as AI arrives
  const gridTex = textTex((g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(72, 224, 255, 0.72)'; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { const p = i * (w / 8); g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); } g.fillStyle = 'rgba(255, 209, 128, 0.9)'; for (let i = 0; i <= 8; i += 2) for (let j = 0; j <= 8; j += 2) { g.beginPath(); g.arc(i * w / 8, j * h / 8, 3, 0, 7); g.fill(); } }, 512, 512);
  gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping; gridTex.repeat.set(6, 5);
  const holoMat = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { tGrid: { value: gridTex }, uOp: { value: 0 }, uOff: { value: 0 } },
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D tGrid;uniform float uOp,uOff;varying vec2 vU;void main(){vec2 q=vU-.5;float fade=1.-smoothstep(.16,.52,length(q*vec2(1.05,1.25)));vec4 g=texture2D(tGrid,vU*vec2(6.,4.)+vec2(0.,uOff));gl_FragColor=vec4(g.rgb*g.a*fade*uOp,g.a*fade*uOp);}'
  });
  const holoWall = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 5.2), holoMat); holoWall.position.set(0, 2.5, -2.51); s.add(holoWall);
  const holoFloor = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 8.2).rotateX(-Math.PI / 2), holoMat); holoFloor.position.set(0, .012, 0); s.add(holoFloor);
  const moon = new THREE.SpotLight('#8fb0ff', 34, 12, .62, .7, 1.6); moon.position.set(3.4, 4.2, -1.6); moon.target.position.set(0, .7, .3); s.add(moon, moon.target); const kick = new THREE.PointLight('#6f8cff', 5.5, 7, 1.8); kick.position.set(-1.9, 2.3, -1.4); s.add(kick);
  const screen = new THREE.PointLight('#a9c2ff', 1.1, 3, 1.6); screen.position.set(0, 1.02, .50); s.add(screen); const front = new THREE.DirectionalLight('#7f96d8', .55); front.position.set(-1.5, 2.2, 4); s.add(front); const hemi = new THREE.HemisphereLight('#5168a8', '#2a1c18', .55); s.add(hemi);
  // words stay around/behind/above him and clear of his face and desktop
  const words = [], G = new THREE.Group(); s.add(G); const cols = ['#9fb6ff', '#7fd7ff', '#ff9d8a', '#d3a8ff', '#ffd27a']; for (let i = 0; i < 64; i++) { const w = LANGS[i % LANGS.length], col = /Error|404|null/.test(w) ? '#ff6a5a' : cols[i % 5]; const t = textTex((g, W, H) => { g.font = '700 74px ui-monospace,"Geist Mono",Menlo,Consolas,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; g.shadowBlur = 22; g.fillStyle = col; g.fillText(w, W / 2, H / 2); g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = .55; g.fillText(w, W / 2, H / 2); }, 512, 128); const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0, fog: false })); const ang = (i / 64) * 6.283 + (r() - .5) * .35; m.userData = { a: ang, r: 1.05 + r() * 1.45, y: 1.05 + r() * 1.85, v: .28 + r() * .38, s: .24 + r() * .22, d: i / 64 }; words.push(m); G.add(m); }
  // AI light
  const orb = new THREE.Group(); s.add(orb); const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.05, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.2, 2.2), fog: false })); orb.add(core); const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ffb861', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.scale.setScalar(1.3); orb.add(halo); const rings = []; for (let i = 0; i < 3; i++) { const g = new THREE.Mesh(new THREE.TorusGeometry(.105 + i * .032, .0024, 8, 64), new THREE.MeshBasicMaterial({ color: ['#ffd9a0', '#7fe0d2', '#ffffff'][i], transparent: true, opacity: .9 })); rings.push(g); orb.add(g); } const ol = new THREE.PointLight('#ffb15c', 0, 9, 1.5); orb.add(ol); orb.visible = false;
  const nP = 420, pg = new THREE.BufferGeometry(), pp = new Float32Array(nP * 3), pr = []; for (let i = 0; i < nP; i++) pr.push([r() * 6.28, r(), r(), .4 + r()]); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: .030, map: glow(), color: '#ffcf8a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; s.add(pts); pts.visible = false;
  return { scene: s, words, orb, chair, focus() { }, /* chaos 0..1 = how thick the storm is, ai 0..1 = how far the light has come */ set(t, chaos, ai, orbPos) {
      words.forEach((w, i) => { const u = w.userData, on = Math.max(0, Math.min(1, (chaos * 1.25 - u.d) * 5)); const sp = u.a + t * u.v * (1 + chaos * .9); let R2 = u.r * (1.42 - .34 * chaos), y = Math.max(.96, u.y + Math.sin(t * .9 + u.a) * .10); let x = Math.cos(sp) * R2, z = -.15 + Math.sin(sp) * R2 * .78; if (z > .05 && Math.abs(x) < .62 && y < 1.72) { y += .58; x += (x >= 0 ? .28 : -.28); } const pull = Math.max(0, Math.min(1, ai * 2.1 - u.d * .9)); const e = pull * pull; x += (orbPos.x - x) * e; y += (orbPos.y - y) * e; z += (orbPos.z - z) * e; w.position.set(x, y, z); const k = u.s * (1 - e * .95); w.scale.set(k * 4 * .55, k * .55, 1); w.material.opacity = on * (1 - e) * (z > 1.0 ? .28 : .92); w.visible = w.material.opacity > .02; });
      orb.visible = pts.visible = ai > 0; orb.position.copy(orbPos); const pu = 1 + Math.sin(t * 5) * .06; core.scale.setScalar(pu * (.65 + ai * .6)); halo.scale.setScalar((.85 + ai * 1.15) * pu); ol.intensity = 4.2 * ai; rings.forEach((g, i) => g.rotation.set(t * (1 + i * .4), t * (.8 - i * .5), i)); screen.intensity = 1.1 - ai * .55; moon.intensity = 34 * (1 - ai * .55); moonShaftMat.uniforms.uOp.value = .14 * (1 - ai * .85); holoMat.uniforms.uOp.value = Math.max(0, (ai - .12) / .88) * .42; holoMat.uniforms.uOff.value = (t * .04) % 1; hemi.intensity = .55 + ai * .55; hemi.color.set('#5168a8').lerp(C('#9fdfff'), ai * .55).lerp(C('#ffd9a8'), ai * .45); front.color.set('#7f96d8').lerp(C('#ffcf96'), ai); front.intensity = .55 + ai * .65; const p = pg.attributes.position; for (let i = 0; i < nP; i++) { const [a, b, c, v] = pr[i]; const q = (t * v * .35 + b) % 1, rad = .12 + q * 1.7; p.setXYZ(i, orbPos.x + Math.cos(a + q * 3) * rad, orbPos.y + (c - .5) * 1.6 * q + q * .2, orbPos.z + Math.sin(a + q * 3) * rad); } p.needsUpdate = true; pts.material.opacity = ai; }, tick() { } };
}
let _g; export function glow() { if (_g) return _g; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.18, 'rgba(255,255,255,.55)'); q.addColorStop(.5, 'rgba(255,255,255,.13)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return _g = new THREE.CanvasTexture(c); }
export { stage, LEAF };

const SPOTS = [[-1.20, 0], [-1.04, 1], [-.62, 0], [-.52, 1], [0, 1], [.52, 1], [.62, 0], [1.04, 1], [1.20, 0]];
/* ---------- 5. The 2050 Future Sanctuary: glass deck by the water, holographic skyline & nine app monoliths ---------- */
export function home(apps) {
  const st = stage({
    skyOpt: { top: '#050b24', mid: '#102f58', low: '#2a5a75', cloud: .28, cloudColor: '#426582', stars: 1.0, sunColor: '#6b4a38' },
    fog: ['#0c1c36', .0076],
    sun: [-.92, .16, -.36], sunColor: '#ffba82', sunI: 1.25,
    amb: '#64c6ea', ground: '#151c2e', ambI: .95, envI: .72, shadow: 12, rimColor: '#67e8f9', rimI: .75
  }), s = st.scene, r = rnd(41);
  // Balanced hero key light + gentle warm Konkan-memory bounce
  const key = new THREE.DirectionalLight('#e8f2ff', 1.48); key.position.set(4, 7.5, 8); key.castShadow = true; key.shadow.mapSize.setScalar(quality.shadow); Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 32 }); key.shadow.normalBias = .03; key.shadow.bias = -.0005; st.sun.castShadow = false; s.add(key);
  const warmBounce = new THREE.PointLight('#ffb970', 2.8, 12, 1.6); warmBounce.position.set(0, .9, 1.8); s.add(warmBounce);
  const coolBack = new THREE.PointLight('#38bdf8', 7.5, 18, 1.5); coolBack.position.set(0, 3.8, -5.8); s.add(coolBack);

  // Subtle aurora light ribbons undulating across the cosmic twilight sky
  const auroraMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uT: N.time },
    vertexShader: 'uniform float uT;varying vec2 vU;void main(){vU=uv;vec3 p=position;p.z+=sin(uv.x*9.+uT*.4)*1.8;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: 'uniform float uT;varying vec2 vU;void main(){float band=sin(vU.x*6.283*2.+uT*.22)*.5+.5;float v=smoothstep(0.,.45,vU.y)*(1.-smoothstep(.45,1.,vU.y));float edge=smoothstep(0.,.18,vU.x)*(1.-smoothstep(.82,1.,vU.x));vec3 col=mix(vec3(.08,.78,.96),vec3(.96,.68,.42),smoothstep(.25,.85,vU.x));float a=v*edge*(.09+.14*band);gl_FragColor=vec4(col*a*2.2,a);}'
  });
  const aurora = new THREE.Mesh(new THREE.PlaneGeometry(220, 38, 48, 4), auroraMat);
  aurora.position.set(0, 30, -118); aurora.rotation.x = .20; s.add(aurora);

  // Deep obsidian reflective bay stretching to the distant 2050 skyline
  const bay = N.water(340, 220, '#061124', .16); bay.material.metalness = .18; bay.material.envMapIntensity = .65; bay.position.set(0, -.55, -72); s.add(bay);
  const horizonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#38bdf8', transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  horizonGlow.position.set(0, 6.5, -116); horizonGlow.scale.set(200, 32, 1); s.add(horizonGlow);
  const goldHorizon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ffa86b', transparent: true, opacity: .11, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  goldHorizon.position.set(-46, 2.5, -114); goldHorizon.scale.set(80, 16, 1); s.add(goldHorizon);

  // Distant Konkan hills fused softly with slender 2050 crystalline glass spires
  const HH = (x, z) => (Math.exp(-(((x + 48) / 42) ** 2)) * 18 + Math.exp(-(((x - 52) / 44) ** 2)) * 15 + Math.exp(-((x / 76) ** 2)) * 4) * Math.min(1, Math.max(0, (-z - 90) / 48)) - 1.2;
  const hills = N.terrain(340, 110, 72, 24, (x, z) => HH(x, z - 134), c => c.set('#0e1d30')); hills.position.z = -134; s.add(hills);

  // Distant 2050 skyline towers pushed into atmospheric depth so monoliths & character pop cleanly
  const spireMat = new THREE.MeshStandardMaterial({ color: '#142642', roughness: .32, metalness: .62, envMapIntensity: .85 });
  const spireCount = 56, spires = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), spireMat, spireCount);
  const bandMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: .62 });
  const bandGeo = new THREE.BoxGeometry(1.06, .08, 1.06);
  const bandList = [], beaconList = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < spireCount; i++) {
    const t = (i / (spireCount - 1)) - .5;
    const x = t * 185 + (r() - .5) * 8;
    const z = -96 - r() * 42;
    const centerLift = Math.exp(-((x / 52) ** 2));
    const h = 7 + r() * 14 + centerLift * 14;
    const w = 1.8 + r() * 3.0, d = 1.8 + r() * 2.8;
    M.compose(V(x, -2.0, z), q.setFromEuler(e.set(0, r() * .4, 0)), V(w, h + 1.3, d));
    spires.setMatrixAt(i, M);
    spires.setColorAt(i, C(['#193052', '#132440', '#203a60'][i % 3]));
    const rows = 2 + (r() * 3 | 0);
    for (let k = 0; k < rows; k++) bandList.push([x, 2 + (h - 3) * (k / Math.max(1, rows - 1)), z, w, d]);
    if (h > 20 && i % 2 === 0) beaconList.push([x, h - .2, z, i]);
  }
  spires.frustumCulled = false; s.add(spires);
  const bands = new THREE.InstancedMesh(bandGeo, bandMat, bandList.length);
  bandList.forEach(([x, y, z, w, d], i) => {
    M.compose(V(x, y, z), q.identity(), V(w, 1, d));
    bands.setMatrixAt(i, M);
    bands.setColorAt(i, C(i % 4 === 0 ? '#ffc983' : '#67e8f9'));
  });
  bands.frustumCulled = false; s.add(bands);
  const beacons = beaconList.map(([x, y, z, id]) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: id % 3 ? '#67e8f9' : '#ffc983', transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    sp.position.set(x, y, z); sp.scale.set(2.4, 2.4, 1); sp.userData.id = id; s.add(sp); return sp;
  });

  // Distant sleek aerial light-lanes gliding smoothly above the skyline
  const lanes = [];
  const laneGeo = new THREE.BoxGeometry(3.2, .08, .08);
  for (let i = 0; i < 14; i++) {
    const lm = new THREE.Mesh(laneGeo, new THREE.MeshBasicMaterial({ color: i % 3 ? '#7dd3fc' : '#ffd28a', transparent: true, opacity: .72 }));
    const y = 7 + r() * 19, z = -48 - r() * 34, dir = i % 2 ? 1 : -1, sp = 5 + r() * 7, off = r() * 140;
    lm.userData = { y, z, dir, sp, off };
    lm.position.set(((off % 140) - 70) * dir, y, z);
    s.add(lm); lanes.push(lm);
  }

  // Sleek circular 2050 obsidian glass deck with brushed titanium edge & concentric cyan/gold core rings
  const deckGroup = new THREE.Group(); s.add(deckGroup);
  const deckBase = new THREE.Mesh(new THREE.CylinderGeometry(8.9, 9.3, .55, 72), new THREE.MeshStandardMaterial({ color: '#0d152a', roughness: .22, metalness: .68, envMapIntensity: 1.5 }));
  deckBase.position.y = -.28; deckBase.receiveShadow = true; deckGroup.add(deckBase);
  const deckTop = new THREE.Mesh(new THREE.CylinderGeometry(8.55, 8.6, .04, 72), new THREE.MeshStandardMaterial({ color: '#111c36', roughness: .16, metalness: .55, envMapIntensity: 1.7 }));
  deckTop.position.y = -.018; deckTop.receiveShadow = true; deckGroup.add(deckTop);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(8.88, .055, 12, 96).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5b82a6', roughness: .25, metalness: .9 }));
  rim.position.y = -.01; deckGroup.add(rim);
  const coreRingMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: .55 });
  const goldRingMat = new THREE.MeshBasicMaterial({ color: '#ffc983', transparent: true, opacity: .52 });
  for (const [rad, thick, mat] of [[1.45, .026, goldRingMat], [2.9, .020, coreRingMat], [5.8, .022, coreRingMat], [8.35, .035, goldRingMat]]) {
    const rg = new THREE.Mesh(new THREE.RingGeometry(rad - thick, rad + thick, 96).rotateX(-Math.PI / 2), mat);
    rg.position.y = .008; deckGroup.add(rg);
  }
  // High translucent orbital arch framing the 2050 sanctuary
  const archRing = new THREE.Mesh(new THREE.TorusGeometry(7.6, .022, 8, 96), new THREE.MeshBasicMaterial({ color: '#67e8f9', transparent: true, opacity: .24 }));
  archRing.position.set(0, 4.9, -4.6); archRing.rotation.x = Math.PI * .38; s.add(archRing);

  // Subtle floating 2050 deck energy pylons along outer perimeter
  for (let i = 0; i < 6; i++) {
    const a = -2.35 + (i / 5) * 4.70;
    const x = Math.sin(a) * 8.35, z = Math.cos(a) * 8.35;
    if (z > 2.5) continue;
    const py = new THREE.Group(); py.position.set(x, 0, z); py.rotation.y = a;
    py.add(box(.12, 1.45, .20, '#1e2c48', { p: [0, .72, 0], r: .02, metal: .8, rough: .25 }), box(.035, 1.25, .04, new THREE.MeshBasicMaterial({ color: i % 2 ? '#3b9ab5' : '#b88c58', transparent: true, opacity: .45 }), { p: [0, .76, -.09], r: 0, cast: false }));
    s.add(py);
  }

  // Rising luminous cyan + warm-gold 2050 data motes
  const nF = 160, fg = new THREE.BufferGeometry(), fp = new Float32Array(nF * 3), fCol = new Float32Array(nF * 3), fd = [];
  for (let i = 0; i < nF; i++) {
    fd.push([(r() - .5) * 22, .35 + r() * 5.2, -10 + r() * 14, r() * 6.28, .22 + r() * .35]);
    const cc = C(i % 3 === 0 ? '#ffd596' : '#7dd3fc'); cc.toArray(fCol, i * 3);
  }
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('color', new THREE.BufferAttribute(fCol, 3));
  const fly = new THREE.Points(fg, new THREE.PointsMaterial({ size: .095, map: glow(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  fly.frustumCulled = false; s.add(fly);

  // Subtle floor height function (flat on the sanctuary deck)
  const H = () => 0;

  // 9 Holographic 2050 App Monoliths with grounded emitter pedestals, volumetric cones, orbital rings & circuit traces
  const pedMat = new THREE.MeshStandardMaterial({ color: '#17233b', roughness: .24, metalness: .78, envMapIntensity: 1.5 });
  const coneGeo = new THREE.ConeGeometry(.82, 1, 28, 1, true);
  const panels = apps.map((a, i) => {
    const [an, up] = SPOTS[i], g = new THREE.Group();
    const rx = up ? 5.3 : 5.5, rz = up ? 4.0 : 3.7;
    const gx = Math.sin(an) * rx, gz = .4 - Math.cos(an) * rz;
    g.position.set(gx, up ? 3.32 : 1.72, gz); g.rotation.set(up ? .10 : 0, -an * .62, 0, 'YXZ');
    const W = 1.98, Hh = 1.38, col = C(a.color);
    const frame = new THREE.Mesh(new RoundedBoxGeometry(W, Hh, .065, 4, .04), new THREE.MeshStandardMaterial({ color: '#0c1324', roughness: .18, metalness: .7, envMapIntensity: 1.4 }));
    frame.castShadow = true;
    const mat = new THREE.MeshBasicMaterial({ map: a.tex, color: '#eef0f6', toneMapped: false });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W - .08, Hh - .08), mat); face.position.z = .035;
    const edge = new THREE.Mesh(new RoundedBoxGeometry(W + .05, Hh + .05, .035, 4, .03), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.38) })); edge.position.z = -.02;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: col, transparent: true, opacity: .34, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.scale.set(3.8, 3.0, 1); halo.position.z = -.22;
    // Orbital subtle scanner ring behind display
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(1.16, .012, 8, 64), new THREE.MeshBasicMaterial({ color: col.clone().lerp(C('#ffffff'), .35), transparent: true, opacity: .28 })); orbit.position.z = -.10;
    const ring = new THREE.Mesh(new THREE.RingGeometry(.92, 1.0, 56), new THREE.MeshBasicMaterial({ color: col.clone().lerp(C('#fff'), .5), transparent: true, opacity: 0, depthWrite: false, side: 2 })); ring.position.z = .06; ring.scale.setScalar(.1);
    g.add(halo, orbit, edge, frame, face, ring);

    // Grounded brushed-titanium emitter pedestal on the glass deck
    const ped = new THREE.Group(); ped.position.set(gx, 0, gz);
    const pBase = new THREE.Mesh(new THREE.CylinderGeometry(.38, .50, .14, 24), pedMat); pBase.position.y = .07; pBase.castShadow = pBase.receiveShadow = true;
    const pCore = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, .03, 24), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.4) })); pCore.position.y = .148;
    const coneH = up ? 2.45 : .92;
    const beamMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .10, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(coneGeo, beamMat); beam.scale.set(1, coneH, 1); beam.position.y = .16 + coneH * .5; beam.rotation.x = Math.PI;
    ped.add(pBase, pCore, beam);

    // Glowing deck radial circuit line from central core ring out to this pedestal
    const len = Math.max(.2, Math.hypot(gx, gz - 1.0) - 1.45), ang = Math.atan2(gx, gz - 1.0);
    const traceMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .26 });
    const trace = new THREE.Mesh(new THREE.PlaneGeometry(.032, len).rotateX(-Math.PI / 2), traceMat);
    trace.position.set(Math.sin(ang) * (1.45 + len * .5), .011, 1.0 + Math.cos(ang) * (1.45 + len * .5)); trace.rotation.y = ang;

    const spot = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow(), color: col, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })); spot.position.set(gx, .016, gz);
    const deckWave = new THREE.Mesh(new THREE.RingGeometry(.85, 1.0, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col.clone().lerp(C('#fff'), .4), transparent: true, opacity: 0, depthWrite: false })); deckWave.position.set(gx, .022, gz); deckWave.visible = false;

    s.add(g, ped, trace, spot, deckWave);
    const nrm = V(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y));
    g.userData = { i, y: g.position.y, hover: 0, hit: 9, pop: 0, nrm, an };
    face.userData.i = frame.userData.i = i;
    return { g, face, frame, halo, edge, ring, orbit, beamMat, traceMat, spot, deckWave, ped, nrm, an };
  });

  let shown = 0; return { ...st, H, panels, key, focus() { }, show(v) { shown = v; }, tick(t, dt) {
    archRing.rotation.z = t * .045;
    beacons.forEach(b => { const k = 1.9 + .9 * Math.sin(t * 2.2 + b.userData.id); b.scale.set(k, k, 1); b.material.opacity = .48 + .38 * Math.sin(t * 2.2 + b.userData.id); });
    lanes.forEach(lm => { const u = lm.userData; const span = 140; const x = (((t * u.sp + u.off) % span) - span * .5) * u.dir; lm.position.set(x, u.y, u.z); });
    const p = fg.attributes.position; fd.forEach((f, i) => p.setXYZ(i, f[0] + Math.sin(t * f[4] + f[3]) * .8, ((f[1] + t * f[4] * .35) % 5.4) + .25, f[2] + Math.cos(t * f[4] * .8 + f[3]) * .7)); p.needsUpdate = true; fly.material.opacity = .58 + .25 * Math.sin(t * 1.6);
    panels.forEach((P, i) => {
      const u = P.g.userData, tg = shown > i ? 1 : 0; u.pop += (tg - u.pop) * (1 - Math.exp(-dt * 6));
      const k = u.pop, b = k * (1 + .28 * Math.sin(k * Math.PI) * (tg ? 1 : 0)); u.hit += dt;
      const h = u.hit < .65 ? Math.sin(u.hit / .65 * Math.PI) * Math.exp(-u.hit * 2.8) : 0;
      const sc = Math.max(.0001, b * (1 + u.hover * .075 - h * .11));
      P.g.scale.setScalar(sc); P.g.visible = k > .01; P.ped.scale.setScalar(Math.max(.0001, k)); P.ped.visible = k > .01;
      P.g.position.y = u.y + Math.sin(t * .9 + i * 1.3) * .055;
      P.orbit.rotation.z = t * (.35 + u.hover * 1.2) * (i % 2 ? 1 : -1);
      P.orbit.material.opacity = (.16 + u.hover * .45 + (u.hit < .9 ? .6 * (1 - u.hit / .9) : 0)) * k;
      P.beamMat.opacity = (.06 + u.hover * .14 + (u.hit < .9 ? .24 * (1 - u.hit / .9) : 0)) * k;
      P.traceMat.opacity = (.18 + u.hover * .62 + (u.hit < .9 ? .65 * (1 - u.hit / .9) : 0)) * k;
      P.halo.material.opacity = (.26 + u.hover * .32 + (u.hit < .85 ? (1 - u.hit / .85) * .8 : 0)) * k;
      P.spot.material.opacity = (.36 + u.hover * .45) * k;
      const q = u.hit / .75;
      P.ring.visible = q < 1; P.ring.scale.setScalar(.18 + q * 1.15); P.ring.material.opacity = Math.max(0, 1 - q);
      P.deckWave.visible = q < 1; P.deckWave.scale.setScalar(.4 + q * 3.2); P.deckWave.material.opacity = Math.max(0, (1 - q) * .85);
    });
  } };
}
