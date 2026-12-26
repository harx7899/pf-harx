/* Loads a character file made by tools/film3d/char.py and applies soft 3D animated-feature MeshPhysicalMaterial PBR:
   faked subsurface wrap skin shader, warm cheek tint, glossy cornea + deep espresso iris eye shader,
   UV hair-strand sculpted clumps with soft anisotropic highlight, alpha-feathered groomed beard & brows,
   sheen-enabled woven fabric PBR, and dynamic per-shot dramatic rim/kicker light. */
import * as THREE from 'three';

const rnd = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const eyeTex = (() => {
  let t; return () => {
    if (t) return t;
    const s = 512, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
    // Soft warm ivory sclera
    g.fillStyle = '#f6f1e9'; g.fillRect(0, 0, s, s);
    const m = s / 2, R = s * 0.305;
    // Ambient lid shadow round outer sclera
    let q = g.createRadialGradient(m, m, R * 0.86, m, m, s * 0.62);
    q.addColorStop(0, 'rgba(255,255,255,0)');
    q.addColorStop(1, 'rgba(138,94,82,0.52)');
    g.fillStyle = q; g.fillRect(0, 0, s, s);
    // Upper eyelid cast shadow
    const topSh = g.createLinearGradient(0, m - R * 1.15, 0, m - R * 0.15);
    topSh.addColorStop(0, 'rgba(60,30,22,0.42)');
    topSh.addColorStop(1, 'rgba(60,30,22,0)');
    g.fillStyle = topSh; g.fillRect(0, 0, s, m);
    // Deep rich South Asian espresso-brown iris with warm inner-bottom amber depth
    q = g.createRadialGradient(m, m + R * 0.28, R * 0.10, m, m, R);
    q.addColorStop(0, '#6e3d1e');
    q.addColorStop(0.45, '#3b1c0e');
    q.addColorStop(0.84, '#1b0b05');
    q.addColorStop(1, '#0b0402');
    g.fillStyle = q; g.beginPath(); g.arc(m, m, R, 0, 7); g.fill();
    // Fine radial iris fibres for depth
    g.globalAlpha = 0.32;
    for (let i = 0; i < 96; i++) {
      const a = i / 96 * Math.PI * 2;
      g.strokeStyle = i % 3 === 0 ? '#a8693a' : i % 2 ? '#592e14' : '#120603';
      g.lineWidth = i % 3 === 0 ? 1.8 : 2.2;
      g.beginPath();
      g.moveTo(m + Math.cos(a) * R * 0.44, m + Math.sin(a) * R * 0.44);
      g.lineTo(m + Math.cos(a) * R * 0.90, m + Math.sin(a) * R * 0.90);
      g.stroke();
    }
    g.globalAlpha = 1;
    // Crisp dark pupil
    g.fillStyle = '#070302'; g.beginPath(); g.arc(m, m, R * 0.46, 0, 7); g.fill();
    // Soft studio softbox catchlight + secondary warm catchlight (animated-feature appeal!)
    g.fillStyle = 'rgba(255,255,255,0.96)';
    g.beginPath(); g.ellipse(m - R * 0.33, m - R * 0.36, R * 0.21, R * 0.16, -0.45, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,244,220,0.68)';
    g.beginPath(); g.arc(m + R * 0.34, m + R * 0.34, R * 0.095, 0, 7); g.fill();
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
})();

const hairMaps = (() => {
  let cache; return () => {
    if (cache) return cache;
    const w = 512, h = 512, r = rnd(17);
    const colC = document.createElement('canvas'); colC.width = w; colC.height = h;
    const cg = colC.getContext('2d');
    const bumpC = document.createElement('canvas'); bumpC.width = w; bumpC.height = h;
    const bg = bumpC.getContext('2d');
    cg.fillStyle = '#382f2c'; cg.fillRect(0, 0, w, h);
    bg.fillStyle = '#808080'; bg.fillRect(0, 0, w, h);
    // Fine longitudinal silky strands running along v (top-to-bottom)
    for (let i = 0; i < 480; i++) {
      const x = r() * w, lw = 0.8 + r() * 2.2;
      const v = Math.floor(42 + r() * 68);
      cg.strokeStyle = `rgb(${v + 4},${v},${v - 2})`;
      cg.lineWidth = lw;
      cg.beginPath();
      const sway = (r() - 0.5) * 14;
      cg.moveTo(x, 0);
      cg.bezierCurveTo(x + sway, h * 0.33, x - sway * 0.7, h * 0.66, x + sway * 0.3, h);
      cg.stroke();
      const bv = Math.floor(60 + r() * 165);
      bg.strokeStyle = `rgb(${bv},${bv},${bv})`;
      bg.lineWidth = lw * 1.1;
      bg.beginPath();
      bg.moveTo(x, 0);
      bg.bezierCurveTo(x + sway, h * 0.33, x - sway * 0.7, h * 0.66, x + sway * 0.3, h);
      bg.stroke();
    }
    const map = new THREE.CanvasTexture(colC); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
    const bumpMap = new THREE.CanvasTexture(bumpC); bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    return cache = { map, bumpMap };
  };
})();

const beardMaps = (() => {
  let cache; return () => {
    if (cache) return cache;
    const w = 512, h = 512, r = rnd(31);
    const colC = document.createElement('canvas'); colC.width = w; colC.height = h;
    const cg = colC.getContext('2d');
    const alphaC = document.createElement('canvas'); alphaC.width = w; alphaC.height = h;
    const ag = alphaC.getContext('2d');
    const bumpC = document.createElement('canvas'); bumpC.width = w; bumpC.height = h;
    const bg = bumpC.getContext('2d');
    cg.fillStyle = '#362d2a'; cg.fillRect(0, 0, w, h);
    ag.fillStyle = '#909090'; ag.fillRect(0, 0, w, h);
    bg.fillStyle = '#606060'; bg.fillRect(0, 0, w, h);
    // Dense groomed short directional hairs radiating gently down along jaw & chin
    for (let i = 0; i < 2000; i++) {
      const x = r() * w, y = r() * h;
      const len = 10 + r() * 18;
      const lean = ((x / w) - 0.5) * 6 + (r() - 0.5) * 4;
      const shade = Math.floor(38 + r() * 70);
      cg.strokeStyle = `rgba(${shade + 4},${shade},${shade - 2},0.9)`;
      cg.lineWidth = 1.1 + r() * 1.6;
      cg.lineCap = 'round';
      cg.beginPath(); cg.moveTo(x, y); cg.quadraticCurveTo(x + lean * 0.4, y + len * 0.5, x + lean, y + len); cg.stroke();
      const av = Math.floor(165 + r() * 90);
      ag.strokeStyle = `rgba(${av},${av},${av},0.9)`;
      ag.lineWidth = 1.3 + r() * 1.5;
      ag.beginPath(); ag.moveTo(x, y); ag.quadraticCurveTo(x + lean * 0.4, y + len * 0.5, x + lean, y + len); cg.stroke();
      const bv = Math.floor(110 + r() * 140);
      bg.strokeStyle = `rgb(${bv},${bv},${bv})`;
      bg.lineWidth = 1.4;
      bg.beginPath(); bg.moveTo(x, y); bg.quadraticCurveTo(x + lean * 0.4, y + len * 0.5, x + lean, y + len); bg.stroke();
    }
    const map = new THREE.CanvasTexture(colC); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; map.anisotropy = 4;
    const alphaMap = new THREE.CanvasTexture(alphaC); alphaMap.wrapS = alphaMap.wrapT = THREE.ClampToEdgeWrapping;
    const bumpMap = new THREE.CanvasTexture(bumpC); bumpMap.wrapS = bumpMap.wrapT = THREE.ClampToEdgeWrapping;
    return cache = { map, alphaMap, bumpMap };
  };
})();

const browTex = (() => {
  let t; return () => {
    if (t) return t;
    const w = 256, h = 128, r = rnd(47);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = '#c0b8b2'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 320; i++) {
      const x = r() * w, y = r() * h;
      const v = Math.floor(70 + r() * 155);
      g.strokeStyle = `rgb(${v},${v - 5},${v - 8})`;
      g.lineWidth = 1.4 + r() * 1.2;
      g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x + 12 + r() * 8, y - 6); g.stroke();
    }
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
})();

const teethTex = (() => {
  let t; return () => {
    if (t) return t;
    const w = 512, h = 128, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    const q = g.createLinearGradient(0, 0, 0, h);
    q.addColorStop(0, '#c89b92'); q.addColorStop(0.14, '#e8dfd0'); q.addColorStop(0.32, '#fdfaf5'); q.addColorStop(0.84, '#f4efe6'); q.addColorStop(1, '#cfc5b6');
    g.fillStyle = q; g.fillRect(0, 0, w, h);
    // Crisp individual rounded tooth arches (8 friendly visible teeth!)
    const edges = [0.0, 0.11, 0.22, 0.34, 0.46, 0.50, 0.54, 0.66, 0.78, 0.89, 1.0];
    const seams = [0.11, 0.22, 0.35, 0.50, 0.65, 0.78, 0.89];
    g.strokeStyle = 'rgba(92, 62, 52, 0.52)'; g.lineWidth = 4.2; g.lineCap = 'round';
    for (const s of seams) {
      g.beginPath(); g.moveTo(s * w, 0); g.lineTo(s * w, h * 0.94); g.stroke();
      // Gentle rounded bottom notch between teeth
      g.fillStyle = 'rgba(56, 28, 24, 0.55)';
      g.beginPath(); g.arc(s * w, h, 8, Math.PI, 0); g.fill();
    }
    // Subtle glossy enamel highlight per tooth
    g.fillStyle = 'rgba(255, 255, 255, 0.5)';
    for (let i = 0; i < seams.length - 1; i++) {
      const cx = (seams[i] + seams[i + 1]) * 0.5 * w;
      g.beginPath(); g.ellipse(cx, h * 0.42, 10, 18, 0, 0, Math.PI * 2); g.fill();
    }
    void edges;
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
})();

const fabricBump = (() => {
  let t; return () => {
    if (t) return t;
    const s = 256, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) for (let x = 0; x < s; x += 4) {
      const alt = ((x / 4) + (y / 4)) & 1;
      g.fillStyle = alt ? '#969696' : '#6c6c6c';
      g.fillRect(x, y, 3, 2);
      g.fillStyle = alt ? '#707070' : '#949494';
      g.fillRect(x, y + 2, 2, 2);
    }
    t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14); return t;
  };
})();

const lensTex = (() => {
  let t; return () => {
    if (t) return t;
    const s = 128, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
    g.fillStyle = 'rgba(218,236,255,0.06)'; g.fillRect(0, 0, s, s);
    // Soft crisp animated-feature lens reflection streak
    const q = g.createLinearGradient(0, 0, s, s);
    q.addColorStop(0.28, 'rgba(255,255,255,0)');
    q.addColorStop(0.38, 'rgba(255,255,255,0.36)');
    q.addColorStop(0.46, 'rgba(255,255,255,0)');
    q.addColorStop(0.54, 'rgba(255,255,255,0.18)');
    q.addColorStop(0.60, 'rgba(255,255,255,0)');
    g.fillStyle = q; g.fillRect(0, 0, s, s);
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
})();

const swirl = () => {
  const s = 256, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
  g.translate(s / 2, s / 2); g.strokeStyle = '#a8e89e'; g.lineCap = 'round';
  for (let k = 0; k < 5; k++) {
    g.beginPath();
    for (let t = 0; t < 1; t += .02) {
      const a = k * 1.2566 + t * 4.2, r = 14 + t * 84;
      g[t ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    g.lineWidth = 12; g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

/* Soft 3D animated-feature shading hook:
   - Smooth subsurface wrap glow for skin
   - Anisotropic-ish dual-lobe silky sheen for hair & beard
   - Feathered alpha edge for beard (reads vertex alpha `vTint.a` * strand alpha!)
   - Per-shot directional dramatic rim/kicker light (`uRim`, `uRimDir`) for strong subject separation! */
export function shade(mat, { wrap = 0, rim = 0.42, rimColor = '#ffd9b0', check = 0, weave = 0, hairSheen = 0, featherBeard = 0 } = {}) {
  mat.onBeforeCompile = s => {
    s.uniforms.uRim = { value: new THREE.Color(rimColor).multiplyScalar(rim) };
    s.uniforms.uRimDir = { value: new THREE.Vector3(-0.75, 0.35, -0.55).normalize() };
    mat.userData.rim = s.uniforms.uRim;
    mat.userData.rimDir = s.uniforms.uRimDir;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 tint;varying vec4 vTint;varying vec3 vRest;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvTint=tint;vRest=position;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uRim;\nuniform vec3 uRimDir;\nvarying vec4 vTint;\nvarying vec3 vRest;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 tc = pow(max(vTint.rgb, vec3(1e-4)), vec3(2.2));
        ${check ? `vec2 cq = vec2(vRest.x, vRest.y) * 52.;
        vec2 cw = smoothstep(.62, .70, abs(fract(cq) - .5) * 2.);
        vec2 ct = smoothstep(.90, .94, abs(fract(cq * .5 + .25) - .5) * 2.);
        tc = mix(tc, vec3(.12, .26, .52), max(cw.x, cw.y) * .42 + cw.x * cw.y * .28);
        tc = mix(tc, vec3(.62, .14, .10), max(ct.x, ct.y) * .52);` : ''}
        ${weave ? `tc *= .95 + .05 * sin(vRest.x * 2200.) * sin(vRest.y * 2200.);` : ''}
        diffuseColor.rgb *= tc;
        ${featherBeard ? `
          float edgeD = clamp(vTint.a, 0.0, 1.0);
          float strandA = diffuseColor.a;
          float fa = smoothstep(0.28, 0.72, edgeD * (0.72 + 0.55 * strandA));
          if (fa < 0.03) discard;
          diffuseColor.a = fa;
        ` : ''}`)
      .replace('#include <aomap_fragment>', `${featherBeard ? 'float aoV = 0.88;' : `float aoV = clamp(vTint.a, 0.30, 1.0);
        reflectedLight.indirectDiffuse *= mix(vec3(1.), vec3(aoV), .85);
        reflectedLight.directDiffuse *= mix(1., aoV, .32);
        reflectedLight.indirectSpecular *= aoV;`}`)
      .replace('#include <opaque_fragment>', `{
        float vLen = length(vViewPosition);
        float nLen = length(normal);
        vec3 vDir = vLen > 1e-5 ? vViewPosition / vLen : vec3(0., 0., 1.);
        vec3 nDir = nLen > 1e-5 ? normal / nLen : vec3(0., 1., 0.);
        // Soft directional rim/kicker light separating hero dramatically from background!
        float fres = pow(max(1.0 - saturate(dot(vDir, nDir)), 1e-4), 2.5);
        vec3 rDirV = normalize((viewMatrix * vec4(uRimDir, 0.0)).xyz + vec3(1e-5));
        float sideBias = 0.42 + 0.58 * saturate(dot(nDir, rDirV) * 0.5 + 0.5);
        ${featherBeard ? 'float rimFade = smoothstep(0.45, 0.90, clamp(vTint.a, 0.0, 1.0));' : 'float rimFade = 1.0;'}
        outgoingLight += uRim * fres * sideBias * aoV * rimFade * (diffuseColor.rgb * 0.65 + 0.35);
        // Faked soft subsurface scattering wrap (warm dusty-rose/amber glow along shadow terminator)
        ${wrap ? `float dLum = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
        float sss = smoothstep(0.0, 0.12, dLum) * (1.0 - smoothstep(0.14, 0.52, dLum));
        outgoingLight += diffuseColor.rgb * vec3(0.48, 0.17, 0.11) * ${wrap.toFixed(2)} * sss;` : ''}
        // Anisotropic-inspired silky dual highlight band for sculpted jet-black hair & beard
        ${hairSheen ? `vec3 hKey = normalize(vec3(0.28, 0.58, 0.76) + vDir);
        vec3 tAxis = normalize(cross(nDir, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0));
        vec3 bAxis = normalize(cross(nDir, tAxis));
        float td = dot(bAxis, hKey);
        float sinTH = sqrt(max(0.0, 1.0 - td * td));
        float lobe1 = pow(sinTH, 36.0) * 0.16;
        float lobe2 = pow(sinTH, 12.0) * 0.05;
        vec3 hTint = mix(vec3(0.45, 0.40, 0.38), uRim * 0.5 + vec3(0.18), 0.25);
        outgoingLight += hTint * (lobe1 + lobe2) * ${hairSheen.toFixed(2)} * aoV;` : ''}
        if (!(outgoingLight.r >= 0. && outgoingLight.g >= 0. && outgoingLight.b >= 0.)) outgoingLight = diffuseColor.rgb * 0.25;
        outgoingLight = clamp(outgoingLight, vec3(0.), vec3(6.));
        #include <opaque_fragment>
      }`);
  };
  mat.customProgramCacheKey = () => ['pbr_soft', wrap, check, weave, hairSheen, featherBeard].join();
  return mat;
}

const phys = (o, r) => shade(new THREE.MeshPhysicalMaterial({ metalness: 0, clearcoat: 0, iridescence: 0, transmission: 0, side: THREE.DoubleSide, ...o }), r);

function matFor(name) {
  if (name === 'print') return new THREE.MeshPhysicalMaterial({ map: swirl(), transparent: true, roughness: 0.85, sheen: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  if (name === 'lens') return new THREE.MeshBasicMaterial({ map: lensTex(), transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
  if (name.startsWith('glass') || name === 'chain' || name === 'zipper' || name === 'slingclip' || name === 'aglet') {
    const col = name.startsWith('glass') ? '#d4b276' : '#ccd5e3';
    return new THREE.MeshStandardMaterial({ color: col, metalness: 0.94, roughness: 0.20, envMapIntensity: 1.5 });
  }
  if (name === 'watchface') return new THREE.MeshBasicMaterial({ color: '#63e1f7', toneMapped: false });
  if (name === 'mouthin') return new THREE.MeshBasicMaterial({ color: '#1b0909', side: THREE.DoubleSide });
  if (name === 'lash') return new THREE.MeshBasicMaterial({ color: '#140e0c', side: THREE.DoubleSide });
  if (name.startsWith('teeth')) return phys({ map: teethTex(), roughness: 0.28, envMapIntensity: 0.8 }, { rim: 0 });
  if (name === 'skin') return phys({ roughness: 0.56, sheen: 0.12, sheenColor: new THREE.Color('#c89278'), sheenRoughness: 0.76, envMapIntensity: 0.68 }, { wrap: 0.55, rim: 0.52, rimColor: '#ffd6b0' });
  if (name.startsWith('eye')) return new THREE.MeshPhysicalMaterial({ map: eyeTex(), roughness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 1.15 });
  if (name === 'hair' || name === 'haircap') {
    const hm = hairMaps();
    return phys({ side: THREE.FrontSide, map: hm.map, bumpMap: hm.bumpMap, bumpScale: 0.0011, roughness: 0.54, sheen: 0.03, sheenColor: new THREE.Color('#221b19'), sheenRoughness: 0.65, envMapIntensity: 0.42 }, { rim: 0.28, rimColor: '#ffd8b8', hairSheen: 0.16 });
  }
  if (name === 'beard') {
    const bm = beardMaps();
    return phys({ side: THREE.FrontSide, map: bm.map, alphaMap: bm.alphaMap, bumpMap: bm.bumpMap, bumpScale: 0.0020, transparent: false, alphaTest: 0.22, depthWrite: true, roughness: 0.68, sheen: 0.02, sheenColor: new THREE.Color('#1a1412'), sheenRoughness: 0.72, envMapIntensity: 0.32 }, { rim: 0.18, rimColor: '#ffd8b8', hairSheen: 0.12, featherBeard: 1 });
  }
  if (name === 'brow') return phys({ map: browTex(), roughness: 0.52, envMapIntensity: 0.6 }, { rim: 0.2, hairSheen: 0.5 });
  if (name === 'shirt') return phys({ bumpMap: fabricBump(), bumpScale: 0.0018, roughness: 0.88, sheen: 0.62, sheenRoughness: 0.65 }, { check: 1, rim: 0.38 });
  if (name === 'collar') return phys({ bumpMap: fabricBump(), bumpScale: 0.0015, roughness: 0.85, sheen: 0.55, sheenRoughness: 0.65 }, { rim: 0.35 });
  if (name.startsWith('puffer')) return phys({ bumpMap: fabricBump(), bumpScale: 0.0024, roughness: 0.58, sheen: 0.42, sheenColor: new THREE.Color('#8daed4'), sheenRoughness: 0.55 }, { rim: 0.68, rimColor: '#9ee8ff', weave: 1 });
  if (name.startsWith('sling')) return phys({ bumpMap: fabricBump(), bumpScale: 0.0025, roughness: 0.66, sheen: 0.45, sheenRoughness: 0.6 }, { rim: 0.52, rimColor: '#a8d8ff' });
  if (name === 'jeans') return phys({ bumpMap: fabricBump(), bumpScale: 0.0028, roughness: 0.86, sheen: 0.58, sheenRoughness: 0.72 }, { rim: 0.45, rimColor: '#9fc8ee', weave: 1 });
  if (name.startsWith('shoe') || name.startsWith('sole')) return phys({ roughness: 0.54, sheen: 0.22, sheenRoughness: 0.6 }, { rim: 0.30 });
  if (name.startsWith('gown') || name.startsWith('board')) return phys({ bumpMap: fabricBump(), bumpScale: 0.0018, roughness: 0.76, sheen: 0.68, sheenColor: new THREE.Color('#9cb4ff'), sheenRoughness: 0.68 }, { rim: 0.58, rimColor: '#ffcb8a', weave: 1 });
  return phys({ bumpMap: fabricBump(), bumpScale: 0.0024, roughness: 0.84, sheen: 0.62, sheenRoughness: 0.68 }, { rim: 0.44, weave: 1 });
}

export async function loadBoy(url, { check = true } = {}) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' ' + res.status);
  const raw = atob((await res.json()).b64);
  const u8 = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i);
  const buf = u8.buffer;
  const hl = new DataView(buf).getUint32(0, true);
  const H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const o0 = 4 + hl;
  const view = (T, [o, n]) => new T(buf.slice(o0 + o, o0 + o + n * T.BYTES_PER_ELEMENT));
  const root = new THREE.Group(), bones = [], B = {};
  H.bones.forEach(([name, p, j]) => {
    const b = new THREE.Bone(); b.name = name;
    const pj = p == null ? [0, 0, 0] : H.bones[p][2];
    b.position.set(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]);
    b.userData.rest = b.position.clone();
    b.userData.joint = new THREE.Vector3(...j);
    (p == null ? root : bones[p]).add(b);
    bones.push(b);
    B[name] = b;
  });
  root.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones);
  const faces = [];
  const meshes = {};
  const rimMats = [];
  for (const m of H.meshes) {
    const g = new THREE.BufferGeometry(), q = view(Uint16Array, m.p), P = new Float32Array(m.n * 3);
    for (let i = 0; i < m.n * 3; i++) P[i] = m.lo[i % 3] + q[i] / 65535 * (m.hi[i % 3] - m.lo[i % 3]);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    const idxArr = m.n < 65536 ? view(Uint16Array, m.i) : view(Uint32Array, m.i);
    g.setIndex(new THREE.BufferAttribute(idxArr, 1));
    g.setAttribute('tint', new THREE.BufferAttribute(view(Uint8Array, m.c), 4, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(view(Uint8Array, m.si), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(view(Uint8Array, m.sw), 4, true));
    if (m.nr) {
      const nrq = view(Int8Array, m.nr);
      const N = new Float32Array(m.n * 3);
      for (let i = 0; i < m.n * 3; i++) N[i] = nrq[i] / 127;
      g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    } else {
      g.computeVertexNormals();
    }
    if (m.uv) {
      const uvq = view(Uint16Array, m.uv);
      const UV = new Float32Array(m.n * 2);
      for (let i = 0; i < m.n * 2; i++) UV[i] = uvq[i] / 65535;
      g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
    } else if (m.centre) {
      const uv = new Float32Array(m.n * 2);
      for (let i = 0; i < m.n; i++) {
        uv[i * 2] = 0.5 + (P[i * 3] - m.centre[0]) / m.radius / 2 * 0.92;
        uv[i * 2 + 1] = 0.5 + (P[i * 3 + 1] - m.centre[1]) / m.radius / 2 * 0.92;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    const keys = Object.keys(m.m), dict = {};
    if (keys.length) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = [];
      keys.forEach((k, n) => {
        const e = m.m[k], id = view(Uint16Array, e.i), d = view(Int16Array, e.d), a = new Float32Array(m.n * 3);
        id.forEach((v, i) => { for (let c = 0; c < 3; c++) a[v * 3 + c] = d[i * 3 + c] / 32767 * e.s; });
        g.morphAttributes.position.push(new THREE.BufferAttribute(a, 3));
        dict[k] = n;
      });
    }
    const mat = m.name === 'shirt' && !check ? phys({ roughness: 0.86, sheen: 0.55 }, {}) : matFor(m.name);
    if (mat.userData) rimMats.push([m.name, mat]);
    const s = new THREE.SkinnedMesh(g, mat);
    s.name = m.name;
    s.frustumCulled = false;
    s.castShadow = !m.centre && !/^(lens|mouthin|lash|watchface|beard)$/.test(m.name);
    s.receiveShadow = m.name !== 'lens' && m.name !== 'mouthin';
    if (m.name === 'beard') s.renderOrder = 2;
    if (m.name === 'lens') s.renderOrder = 3;
    if (keys.length) {
      s.morphTargetInfluences = keys.map(() => 0);
      s.morphTargetDictionary = dict;
      faces.push(s);
    }
    s.bind(skel, new THREE.Matrix4());
    root.add(s);
    meshes[m.name] = s;
  }
  const face = (k, v) => { for (const f of faces) if (k in f.morphTargetDictionary) f.morphTargetInfluences[f.morphTargetDictionary[k]] = v; };
  // Dynamic per-shot rim/kicker light control for strong editorial separation from the backdrop!
  const setRim = (hex, strength = 0.65, dir = [-0.75, 0.35, -0.55]) => {
    const col = new THREE.Color(hex);
    const dv = new THREE.Vector3(...dir).normalize();
    for (const [nm, mat] of rimMats) {
      if (!mat.userData?.rim) continue;
      const k = nm === 'skin' ? 0.92 : nm.startsWith('puffer') ? 1.18 : nm === 'hair' || nm === 'haircap' ? 0.38 : nm === 'beard' ? 0.30 : 0.62;
      mat.userData.rim.value.copy(col).multiplyScalar(strength * k);
      mat.userData.rimDir?.value.copy(dv);
    }
  };
  return { root, B, face, meshes, height: H.height, skel, setRim };
}
