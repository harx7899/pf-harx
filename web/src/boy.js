/* Loads a character file made by tools/film3d/char.py and gives it bones, materials and facial shapes. */
import * as THREE from 'three';
import { surface } from './surface.js';

const eyeTex = (() => {
  let t; return () => {
    if (t) return t;
    const s = 512, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
    g.fillStyle = '#f4efe9'; g.fillRect(0, 0, s, s);
    const m = s / 2, R = s * .30;
    let q = g.createRadialGradient(m, m, R * .8, m, m, s * .7); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(176,120,100,.55)'); g.fillStyle = q; g.fillRect(0, 0, s, s);
    q = g.createRadialGradient(m, m + R * .35, R * .15, m, m, R); q.addColorStop(0, '#8a5427'); q.addColorStop(.6, '#5a3216'); q.addColorStop(.88, '#2e170b'); q.addColorStop(1, '#170b06');
    g.fillStyle = q; g.beginPath(); g.arc(m, m, R, 0, 7); g.fill();
    g.globalAlpha = .35; for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283; g.strokeStyle = i % 2 ? '#c98a4a' : '#2a1409'; g.lineWidth = 2; g.beginPath(); g.moveTo(m + Math.cos(a) * R * .45, m + Math.sin(a) * R * .45); g.lineTo(m + Math.cos(a) * R * .9, m + Math.sin(a) * R * .9); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = '#080403'; g.beginPath(); g.arc(m, m, R * .47, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(m - R * .34, m - R * .40, R * .17, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(m + R * .36, m + R * .42, R * .10, 0, 7); g.fill();
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
})();

/* Adds a warm light wrap (skin) or a soft rim (cloth, hair), ambient shade from vertex alpha, and optional woven checks. */
export function shade(mat, { wrap = 0, rim = .25, rimColor = '#ffd9b0', check = 0 } = {}) {
  mat.onBeforeCompile = s => {
    s.uniforms.uRim = { value: new THREE.Color(rimColor).multiplyScalar(rim) }; mat.userData.rim = s.uniforms.uRim;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 tint;varying vec4 vTint;varying vec3 vRest;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvTint=tint;vRest=position;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uRim;varying vec4 vTint;varying vec3 vRest;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 tc=pow(vTint.rgb,vec3(2.2));
        ${check ? `vec2 cq=vec2(vRest.x,vRest.y)*52.;vec2 cw=smoothstep(.62,.70,abs(fract(cq)-.5)*2.);vec2 ct=smoothstep(.90,.94,abs(fract(cq*.5+.25)-.5)*2.);
        tc=mix(tc,vec3(.12,.26,.50),max(cw.x,cw.y)*.42+cw.x*cw.y*.3);tc=mix(tc,vec3(.62,.12,.08),max(ct.x,ct.y)*.55);` : ''}
        diffuseColor.rgb*=tc;`)
      .replace('#include <aomap_fragment>', `float aoV=vTint.a;reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(aoV),.95);reflectedLight.directDiffuse*=mix(1.,aoV,.38);reflectedLight.indirectSpecular*=aoV;`)
      .replace('#include <opaque_fragment>', `
        float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.);
        outgoingLight+=uRim*fr*aoV*(diffuseColor.rgb*.8+.12);
        ${wrap ? `float lum=dot(reflectedLight.directDiffuse,vec3(.33));outgoingLight+=diffuseColor.rgb*vec3(.55,.16,.07)*${wrap.toFixed(2)}*smoothstep(.0,.10,lum)*(1.-smoothstep(.10,.42,lum));` : ''}
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => ['s', wrap, check].join();
  return mat;
}
const std = (o, r) => shade(new THREE.MeshStandardMaterial({ metalness: 0, side: THREE.DoubleSide, ...o }), r);

const swirl = () => {
  const s = 256, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); g.translate(s / 2, s / 2); g.strokeStyle = '#a9e6a0'; g.lineCap = 'round';
  for (let k = 0; k < 5; k++) { g.beginPath(); for (let t = 0; t < 1; t += .02) { const a = k * 1.2566 + t * 4.2, r = 14 + t * 84; g[t ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.lineWidth = 11; g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const CLOTH = { scale: 6.5, bump: 1.1, tone: .9, rough: .3, kind2: 'folds', scale2: 2.1, bump2: .6, tone2: .45 };
function matFor(name) {
  if (name === 'print') return new THREE.MeshStandardMaterial({ map: swirl(), transparent: true, roughness: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  if (name === 'lens') return new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .10, roughness: .03, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false });
  if (name.startsWith('glass')) return new THREE.MeshStandardMaterial({ color: '#d8b26a', metalness: 1, roughness: .25, envMapIntensity: 1.6 });
  if (name.startsWith('teeth')) return std({ roughness: .3 }, { rim: 0 });
  if (name === 'skin') return surface(shade(new THREE.MeshPhysicalMaterial({ roughness: .56, metalness: 0, clearcoat: .10, clearcoatRoughness: .5, envMapIntensity: .8 }), { wrap: 1, rim: .45, rimColor: '#ffc9a0' }), 'skin', { scale: 14, bump: .35, tone: .4, rough: .8, kind2: 'skin', scale2: 2.3, tone2: .22, bump2: .08 });
  if (name.startsWith('eye')) return new THREE.MeshPhysicalMaterial({ map: eyeTex(), roughness: .12, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.0 });
  if (name.startsWith('hair') || name.startsWith('beard') || name === 'brow') return surface(std({ roughness: .58 }, { rim: .4, rimColor: '#c79a72' }), 'strand', { scale: 5, bump: 1.6, tone: 1.1, rough: .7, kind2: 'folds', scale2: 5, tone2: .3 });
  if (name === 'shirt') return surface(std({ roughness: .88 }, { check: 1, rim: .3 }), 'weave', CLOTH);
  if (name.startsWith('shoe') || name.startsWith('sole')) return surface(std({ roughness: .55 }, { rim: .15 }), 'metal', { scale: 5, bump: .8, kind2: 'weave', scale2: 9, tone2: .4 });
  if (name.startsWith('gown') || name.startsWith('board')) return surface(std({ roughness: .72 }, { rim: .55, rimColor: '#9fb0ff' }), 'weave', { ...CLOTH, bump2: .8, scale2: 1.3 });
  return surface(std({ roughness: .86 }, { rim: .35 }), /hood|sweat|torso|top/.test(name) ? 'knit' : 'weave', CLOTH);
}

export async function loadBoy(url, { check = true } = {}) {
  // base64 in JSON: claude.ai does not send .bin files to public visitors
  const res = await fetch(url); if (!res.ok) throw new Error(url + ' ' + res.status); const raw = atob((await res.json()).b64), u8 = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i); const buf = u8.buffer; const hl = new DataView(buf).getUint32(0, true);
  const H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))); const o0 = 4 + hl;
  const view = (T, [o, n]) => new T(buf.slice(o0 + o, o0 + o + n * T.BYTES_PER_ELEMENT));
  const root = new THREE.Group(), bones = [], B = {};
  H.bones.forEach(([name, p, j]) => {
    const b = new THREE.Bone(); b.name = name; const pj = p == null ? [0, 0, 0] : H.bones[p][2];
    b.position.set(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]); b.userData.rest = b.position.clone(); b.userData.joint = new THREE.Vector3(...j);
    (p == null ? root : bones[p]).add(b); bones.push(b); B[name] = b;
  });
  root.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones); const faces = []; const meshes = {};
  for (const m of H.meshes) {
    const g = new THREE.BufferGeometry(), q = view(Uint16Array, m.p), P = new Float32Array(m.n * 3);
    for (let i = 0; i < m.n * 3; i++) P[i] = m.lo[i % 3] + q[i] / 65535 * (m.hi[i % 3] - m.lo[i % 3]);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(view(Uint16Array, m.i), 1));
    g.setAttribute('tint', new THREE.BufferAttribute(view(Uint8Array, m.c), 4, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(view(Uint8Array, m.si), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(view(Uint8Array, m.sw), 4, true));
    g.computeVertexNormals();
    if (m.centre) { const uv = new Float32Array(m.n * 2); for (let i = 0; i < m.n; i++) { const s = m.centre[0] > 0 ? 1 : 1; uv[i * 2] = .5 + (P[i * 3] - m.centre[0]) / m.radius / 2 * .92 * s; uv[i * 2 + 1] = .5 + (P[i * 3 + 1] - m.centre[1]) / m.radius / 2 * .92; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    const keys = Object.keys(m.m); const dict = {};
    if (keys.length) {
      g.morphTargetsRelative = true; g.morphAttributes.position = [];
      keys.forEach((k, n) => { const e = m.m[k], id = view(Uint16Array, e.i), d = view(Int16Array, e.d), a = new Float32Array(m.n * 3); id.forEach((v, i) => { for (let c = 0; c < 3; c++) a[v * 3 + c] = d[i * 3 + c] / 32767 * e.s; }); g.morphAttributes.position.push(new THREE.BufferAttribute(a, 3)); dict[k] = n; });
    }
    const mat = m.name === 'shirt' && !check ? surface(std({ roughness: .85 }, {}), 'weave', CLOTH) : matFor(m.name);
    const s = new THREE.SkinnedMesh(g, mat); s.name = m.name; s.frustumCulled = false; s.castShadow = !m.centre && m.name !== 'lens'; s.receiveShadow = true;
    if (keys.length) { s.morphTargetInfluences = keys.map(() => 0); s.morphTargetDictionary = dict; faces.push(s); }
    s.bind(skel, new THREE.Matrix4()); root.add(s); meshes[m.name] = s;
  }
  const face = (k, v) => { for (const f of faces) if (k in f.morphTargetDictionary) f.morphTargetInfluences[f.morphTargetDictionary[k]] = v; };
  return { root, B, face, meshes, height: H.height, skel };
}
