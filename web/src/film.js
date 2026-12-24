/* The film: a renderer, five sets, one boy at three ages, a shot list, and the hub where he jumps to an app. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as S from './sets.js';
import { time } from './nature.js';
import { loadBoy } from './boy.js';
import { Actor, ease } from './actor.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const HZ = q => q > 1.7 ? 9.0 : Math.min(12.5, 9.0 * 1.74 / q);
const mv = (a, b, t) => a.map((x, i) => mix(x, b[i], t));

const Grade = { uniforms: { tDiffuse: { value: null }, v: { value: .34 }, w: { value: new THREE.Vector3(1.02, 1, .98) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D tDiffuse;uniform float v;uniform vec3 w;varying vec2 u;void main(){vec4 c=texture2D(tDiffuse,u);vec2 q=u-.5;c.rgb*=1.-v*smoothstep(.18,.62,dot(q,q)*1.5);float l=dot(c.rgb,vec3(.3,.59,.11));c.rgb=mix(vec3(l),c.rgb,1.10)*w;gl_FragColor=c;}` };

export class Film {
  /* on: { shot(i, shot), end(), progress(p), pick(i, app), hover(i) } */
  constructor(canvas, apps, base, on) { Object.assign(this, { canvas, apps, base, on }); this.t = 0; this.shotT = 0; this.i = -1; this.playing = false; this.mode = 'film'; this.busy = false; this.pan = 0; this.panTo = 0; this.hover = -1; this.mouse = V(0, 0, 0); }
  get portrait() { return innerWidth / innerHeight < .9; }
  async load() {
    const small = Math.min(innerWidth, innerHeight) < 600 || (navigator.maxTouchPoints > 1 && innerWidth < 1100); this.small = small; const R = this.R = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !small ? false : true, powerPreference: 'high-performance' });
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .95; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; this.dpr = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75); S.quality.grass = small ? .32 : .85; S.quality.shadow = small ? 1024 : 2048; S.useRenderer(R); this.cam = new THREE.PerspectiveCamera(35, 1, .05, 700); this.look = V(0, 1, 0);
    const steps = 9; let n = 0; const beat = async () => { this.on.progress(++n / steps); await new Promise(r => setTimeout(r)); }; await beat();
    const [kid, grad, dev, tex] = await Promise.all([loadBoy(this.base + 'kid.json', { check: true }), loadBoy(this.base + 'grad.json'), loadBoy(this.base + 'dev.json'), this.textures()]); this.apps.forEach((a, i) => { a.tex = tex[i]; }); await beat();
    const cap = grad.meshes ? Object.values(grad.meshes).filter(m => /^(board|tassel)/.test(m.name)) : []; this.capParts = cap; const A = this.A = { kid: new Actor(kid), grad: new Actor(grad), dev: new Actor(dev) };
    this.sets = {}; for (const k of ['chiplun', 'train', 'college', 'room', 'home']) { this.sets[k] = S[k](k === 'home' ? this.apps : undefined, this.portrait); await beat(); }
    this.sets.chiplun.scene.add(A.kid.root); this.sets.college.scene.add(A.grad.root); this.sets.room.scene.add(A.dev.root);
    if (!small) { const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); const C = this.C = new EffectComposer(R, rt); this.rp = new RenderPass(this.sets.chiplun.scene, this.cam); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .22, .55, .92); C.addPass(this.rp); C.addPass(this.bloom); C.addPass(new OutputPass()); C.addPass(new ShaderPass(Grade)); }
    this.resize(); addEventListener('resize', this._r = () => this.resize()); this.bind(); for (const k in this.sets) { this.cam.position.set(0, 2, 8); R.compile(this.sets[k].scene, this.cam); } await beat(); await beat();
    this.clock = performance.now(); this.slow = 0; const loop = now => { this.raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - this.clock) / 1000); const real = now - this.clock; this.clock = now; if (document.hidden || this.covered) return; this.governor(real); this.step(dt); this.render(); }; this.raf = requestAnimationFrame(loop);
  }
  governor(ms) { // drop resolution first, then bloom, when frames are slow
    this.slow = this.slow * .96 + (ms > 27 ? 1 : 0) * .04; if (this.slow > .7 && (this.gT = (this.gT || 0) + 1) > 40) { this.gT = 0; this.slow = 0; if (this.dpr > .8) { this.dpr *= .8; this.resize(); } else if (this.C) { this.C = null; this.resize(); } else this.R.shadowMap.autoUpdate = false; }
  }
  async textures() { return Promise.all(this.apps.map(a => new Promise(res => { const c = document.createElement('canvas'); c.width = 768; c.height = 528; const g = c.getContext('2d'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const draw = im => { g.fillStyle = '#12162a'; g.fillRect(0, 0, 768, 528); if (im) { const h = 412, k = Math.max(768 / im.width, h / im.height), w = im.width * k; g.save(); g.beginPath(); g.rect(0, 116, 768, h); g.clip(); g.drawImage(im, Math.min(0, (768 - w) * .0), 116, w, im.height * k); g.restore(); } g.fillStyle = a.color; g.fillRect(0, 0, 768, 116); g.fillStyle = a.ink || '#fff'; g.textBaseline = 'middle'; let z = 58; do { g.font = `700 ${z}px ${S.FONT}`; z -= 2; } while (g.measureText(a.short).width > 700 && z > 30); g.fillText(a.short, 32, 62); t.needsUpdate = true; res(t); }; const im = new Image(); im.onload = () => draw(im); im.onerror = () => draw(null); im.src = a.thumb; }))); }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.R.setPixelRatio(this.dpr); this.R.setSize(w, h, false); if (this.C) { this.C.setPixelRatio(this.dpr); this.C.setSize(w, h); this.bloom.resolution.set(w / 2, h / 2); } this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  render() { const s = this.scene; if (!s) return; if (this.C) { this.rp.scene = s; this.C.render(); } else this.R.render(s, this.cam); }
  use(k) { this.set = this.sets[k]; this.scene = this.set.scene; if (k === 'home' || k === 'room') this.scene.add(this.A.dev.root); if (this.bloom) { this.bloom.strength = k === 'home' ? .42 : k === 'room' ? .55 : .16; this.bloom.threshold = k === 'home' ? 1 : k === 'room' ? .85 : .95; } }
  view(p, l, fov = 35) { // same framing on tall screens: widen the lens
    const a = this.cam.aspect; const f = a < 1.5 ? 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(1.75, Math.pow(1.5 / a, .62))) * 180 / Math.PI : fov; if (Math.abs(this.cam.fov - f) > .01) { this.cam.fov = f; this.cam.updateProjectionMatrix(); } const t = this.t; this.cam.position.set(p[0] + Math.sin(t * .7) * .012, p[1] + Math.sin(t * .9 + 1) * .010, p[2]); this.look.set(...l); this.cam.lookAt(this.look); }
  play() { this.playing = true; if (this.i < 0) this.go(0); } pause() { this.playing = false; }
  go(i) { this.mode = 'film'; this.i = i; this.shotT = 0; const s = SHOTS[i]; this.use(s.set); this.flags = {}; s.start?.(this); this.on.shot(i, s); }
  step(dt) {
    const live = this.playing || this.mode === 'hub'; const d = live ? dt : 0; this.t += d; time.value = this.t;
    if (this.mode === 'film' && this.i >= 0) { const s = SHOTS[this.i]; this.shotT += d; const u = cl(this.shotT / s.dur); s.run(this, u, this.shotT, d); this.set.tick(this.t, d); this.on.tick?.(this.i, u); if (this.shotT >= s.dur) { if (this.i + 1 < SHOTS.length) this.go(this.i + 1); else this.enterHub(); } }
    else if (this.mode === 'hub') { this.hubStep(d); this.set.tick(this.t, d); }
  }
  once(k, f) { if (!this.flags[k]) { this.flags[k] = 1; f(); } }
  place(a, x, z, ry = 0, y = null) { a.root.position.set(x, y ?? (this.set.H ? this.set.H(x, z) : 0), z); a.root.rotation.y = ry; this.set.focus(a.root.position); }

  /* ---- hub ---- */
  enterHub(quick) { this.use('home'); this.mode = 'hub'; this.playing = true; this.set.show(99); const d = this.A.dev; if (quick || !this.hubReady) { this.place(d, 0, 1.0, 0); d.look = null; d.play(quick ? 'wave' : 'hips', {}, quick ? 0 : .4); this.after(2.6, () => !this.busy && d.play('hips', {}, .5)); } this.hubReady = true; this.busy = false; this.camP = null; if (quick) this.set.panels.forEach(p => p.g.userData.pop = 1); this.i = SHOTS.length; this.on.end(); }
  after(s, f) { (this.timers ||= []).push([this.t + s, f]); }
  pick(i) { // turn, run, jump, tap, open
    if (this.mode !== 'hub') this.enterHub(true); if (this.busy) return; this.busy = true; this.sel = i; const P = this.set.panels[i], d = this.A.dev, u = P.g.userData; const to = V(P.g.position.x, 0, P.g.position.z).addScaledVector(P.nrm, .62); this.act = { to, P, d, st: 'turn', t: 0, i }; this.panTo = this.portrait ? P.g.position.x : 0; this.on.pick(i);
  }
  release() { const d = this.A.dev; this.sel = -1; this.busy = false; d.look = null; d.play('hips', {}, .4); this.act = null; this.turnTo = 0; }
  hubStep(dt) {
    if (this.timers) { const due = this.timers.filter(x => x[0] <= this.t); this.timers = this.timers.filter(x => x[0] > this.t); due.forEach(x => x[1]()); }
    const d = this.A.dev, a = this.act, rp = d.root.position; let sp = 0; const turn = (ang, k) => { let q = ang - d.root.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); d.root.rotation.y += q * (1 - Math.exp(-dt * k)); return Math.abs(q); };
    if (a) {
      a.t += dt; const dx = a.to.x - rp.x, dz = a.to.z - rp.z, dist = Math.hypot(dx, dz), P = a.P, face = Math.atan2(-P.nrm.x, -P.nrm.z), next = s => { a.st = s; a.t = 0; }; if (a.st !== 'hold') d.look = P.g.getWorldPosition(a.v ||= V(0, 0, 0));
      if (a.st === 'turn') { if (dist < .5) { turn(face, 9); if (a.t > .3) { d.play('crouch', { d: .24 }, .14); next('crouch'); } } else { d.play('idle', {}, .15); if (turn(Math.atan2(dx, dz), 11) < .5) { d.play('run', {}, .2); next('run'); } } }
      else if (a.st === 'run') { sp = Math.min(5.2, 1.6 + a.t * 8, 1.7 + dist * 4.2); turn(Math.atan2(dx, dz), 12); const m = Math.min(dist, sp * dt); if (dist > .001) { rp.x += dx / dist * m; rp.z += dz / dist * m; } if (dist < .12) { d.play('crouch', { d: .22 }, .13); next('crouch'); } }
      else if (a.st === 'crouch') { turn(face, 14); if (a.t > .25) { d.play('air', { d: .74 }, .10); a.hit = 0; const want = P.g.position.y - .05; next('air'); a.h = Math.max(.32, want - d.J.head.y * 1.21); } }
      else if (a.st === 'air') { turn(face, 14); const u = a.t / .74; rp.y = Math.max(0, 4 * a.h * u * (1 - u)); if (u > .5 && !a.hit) { a.hit = 1; P.g.userData.hit = 0; } if (u >= 1) { rp.y = 0; d.play('land', {}, .07); next('land'); this.on.open(a.i); } }
      else if (a.st === 'land') { if (a.t > .4) { d.play('hips', {}, .35); d.look = null; next('hold'); } }
      else if (a.st === 'hold') turn(0, 5);
    } else if (this.turnTo != null) turn(0, 4);
    if (!a && this.hover >= 0 && !this.busy) d.look = this.set.panels[this.hover].g.getWorldPosition(this._hv ||= V(0, 0, 0)); else if (!a) d.look = null;
    d.update(dt, sp); this.set.panels.forEach((p, i) => { const u = p.g.userData; u.hover += (((this.hover === i && !this.busy) || this.sel === i ? 1 : 0) - u.hover) * (1 - Math.exp(-dt * 9)); });
    // camera: wide on the circle, leaning to the action
    const por = this.cam.aspect < .9, q = this.cam.aspect; this.pan += (this.panTo - this.pan) * (1 - Math.exp(-dt * 4)); const wide = por ? { p: [this.pan * .62, 2.0, 8.6], l: [this.pan * .95, 1.95, -1.5], f: 36 } : { p: [this.mouse.x * .35, 1.95 - this.mouse.y * .12, HZ(q)], l: [0, 1.98, -1], f: 41 };
    let tp = wide.p, tl = wide.l, f = wide.f; if (a) { const g = a.P.g.position, k = por ? .25 : .5; const near = a.st === 'hold' || a.st === 'land' ? .62 : a.st === 'turn' ? .15 : .45; tp = mv(wide.p, [g.x * .55 + a.P.nrm.x * 1.6, 1.9, g.z + 5.6], near * k * 1.6); tl = mv(wide.l, [g.x, 1.6, g.z], near * k * 1.5); }
    if (!this.camP) { this.camP = [...tp]; this.camL = [...tl]; this.camF = f; } const e = 1 - Math.exp(-dt * 2.6); this.camP = mv(this.camP, tp, e); this.camL = mv(this.camL, tl, e); this.camF = mix(this.camF, f, e); this.viewRaw(this.camP, this.camL, this.camF);
  }
  viewRaw(p, l, f) { if (Math.abs(this.cam.fov - f) > .01) { this.cam.fov = f; this.cam.updateProjectionMatrix(); } this.cam.position.set(...p); this.look.set(...l); this.cam.lookAt(this.look); }
  bind() {
    const ray = new THREE.Raycaster(), m = new THREE.Vector2(), c = this.canvas; const at = e => { const b = c.getBoundingClientRect(); m.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(m, this.cam); const h = ray.intersectObjects(this.sets.home.panels.map(p => p.frame))[0]; return h ? h.object.userData.i : -1; }; let down = null;
    c.addEventListener('pointermove', e => { this.mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1, 0); if (this.mode !== 'hub') return; if (down && this.portrait) { const dx = e.clientX - down.x; if (Math.abs(dx) > 6) down.moved = 1; this.panTo = cl(down.pan - dx * .017, -5.6, 5.6); } if (e.pointerType !== 'touch') { const h = at(e); if (h !== this.hover) { this.hover = h; c.style.cursor = h >= 0 ? 'pointer' : ''; this.on.hover?.(h); } } });
    c.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, pan: this.panTo, moved: 0 }; }); addEventListener('pointerup', e => { if (down && !down.moved && e.target === c && this.mode === 'hub' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10) { const h = at(e); if (h >= 0) this.pick(h); } down = null; });
  }
}

const cam = (F, a, b, u, la, lb, f1 = 35, f2 = f1) => { const e = ease(u); F.view(mv(a, b, e), mv(la, lb, e), mix(f1, f2, e)); };
export const SHOTS = [
  { set: 'chiplun', chapter: 'Chiplun', dur: 7.5, title: true, cap: 'Chiplun. A small town in the green hills of the Konkan.', start(F) { F.place(F.A.kid, 0, -24, 0); F.A.kid.play('run', {}, 0); }, run(F, u, t, d) { const k = F.A.kid; const z = -24 + t * 2.0; F.place(k, F.set.path(z), z, Math.atan(Math.cos(z * .13) * .195)); k.update(d, 2.0); cam(F, [-3.4, 9.5, 17], [-.6, 2.6, 7], u, [3, 5.5, -30], [1.2, 1.6, -12], 42, 38); } },
  { set: 'chiplun', dur: 6, cap: 'A small boy grew up here, with a big school bag and a lot of questions.', start(F) { F.A.kid.play('run', {}, 0); }, run(F, u, t, d) { const k = F.A.kid, z = -8 + t * 2.0; const x = F.set.path(z); F.place(k, x, z, .1); k.update(d, 2.0); const h = F.set.H(x, z); F.view([x + mix(1.5, .5, u), h + mix(.55, 1.0, u), z + mix(3.3, 2.7, u)], [x - .05, h + .82, z], 38); } },
  { set: 'chiplun', dur: 5.5, cap: 'He wanted to make things. So one day, he left for the city.', start(F) { const k = F.A.kid; F.place(k, .1, 3.0, .35); k.play('wonder', {}, 0); k.look = null; }, run(F, u, t, d) { const k = F.A.kid; if (t > 2.6) F.once('s', () => k.play('hips', { smile: 1 }, .5)); k.update(d); const h = k.root.position.y; F.view([mix(.75, .35, ease(u)), h + mix(.95, 1.12, u), 3 + mix(1.9, 1.45, ease(u))], [mix(-.05, -.02, u), h + 1.10, 3], 33); } },
  { set: 'train', chapter: 'The journey', dur: 7, cap: 'From the village to New Panvel, for a degree in Information Technology.', start(F) { F.set.focus(V(0, 0, 0)); }, run(F, u, t) { F.set.train.position.x = -46 + t * 12.5; cam(F, [34, 7, 40], [20, 2.4, 24], u, [-14, 3, 0], [26, 2.0, 0], 40, 36); F.set.focus(V(8, 0, 0)); } },
  { set: 'college', chapter: 'Pillai College', dur: 6.5, cap: 'Pillai College of Arts, Commerce & Science, University of Mumbai.', start(F) { F.set.start(); F.capParts.forEach(m => m.visible = true); const g = F.A.grad; F.place(g, 0, -5.6, 0); g.play('walk', { face: { smile: .8 } }, 0); g.look = null; }, run(F, u, t, d) { const g = F.A.grad; F.place(g, 0, -5.6 + t * 1.15, 0); g.update(d, 1.15); cam(F, [5.5, 4.6, 9.5], [.9, 1.45, 5.2], u, [0, 5.2, -12], [0, 1.95, -1], 46, 40); } },
  { set: 'college', dur: 7, cap: 'B.Sc. Information Technology, 2021. He made it.', big: ['6.27', 'CGPA'], start(F) { const g = F.A.grad; F.place(g, 0, 1.8, 0); g.play('idle', { smile: .9 }, 0); }, run(F, u, t, d) { const g = F.A.grad; if (t > .7) F.once('t', () => g.play('throw', {}, .2)); if (t > 1.05) F.once('c', () => { F.set.party(F.t); F.capParts.forEach(m => m.visible = false); }); if (t > 1.7) F.once('j', () => g.play('cheer', {}, .3)); g.update(d); cam(F, [.8, 1.25, 5.4], [-.5, .75, 6.3], u, [.1, 1.5, 1.8], [0, 2.1, 1.8], 38, 42); } },
  { set: 'room', chapter: 'Too many languages', dur: 5, cap: 'He loved building apps.', start(F) { const d = F.A.dev; F.set.chair.position.z = -.12; F.place(d, 0, -.05, 0, 0); d.look = null; d.play('sit', { type: true, face: { smile: .55 } }, 0); }, run(F, u, t, d) { F.set.set(F.t, cl((t - 2.6) / 2.4) * .35, 0, V(0, 2, 0)); F.A.dev.update(d); cam(F, [1.5, 1.62, 2.1], [.85, 1.5, 1.75], u, [.1, 1.08, .1], [.02, 1.14, 0], 40, 38); } },
  { set: 'room', dur: 8, cap: 'But every idea needed another language, and there was no end to them.', start(F) { F.A.dev.play('sit', { type: true, face: { smile: 0, sad: .8, browup: .2 } }, .4); }, run(F, u, t, d) { if (t > 2.2) F.once('d', () => F.A.dev.play('despair', {}, .9)); F.set.set(F.t, .35 + .65 * ease(t / 3), 0, V(0, 2, 0)); F.A.dev.update(d); cam(F, [-1.05, 1.62, 1.9], [-1.5, 1.95, 2.7], u, [0, 1.12, 0], [.1, 1.20, 0], 40, 44); } },
  { set: 'room', chapter: 'Then came AI', dur: 8, cap: 'Then AI came into his life.', start(F) { F.A.dev.play('despair', {}, 0); }, run(F, u, t, d) { const D = F.A.dev, o = F.orb = V(mix(2.2, .62, ease(t / 4.5)), mix(2.9, 1.62 + Math.sin(t * 1.4) * .05, ease(t / 4.5)), mix(-1.2, .62, ease(t / 4.5))); if (t > 2.6) F.once('l', () => { D.look = o; D.play('sit', { lean: .0, face: { browup: .9, open: .14, smile: .3 } }, 1.0); }); if (D.look) D.look = o; if (t > 5.6) F.once('s', () => D.play('sit', { lean: 0, restart: true, face: { smile: 1, browup: .4, open: .08 } }, .7)); F.set.set(F.t, 1, ease(t / 6.5), o); D.update(d); cam(F, [.35, 1.75, 2.5], [-.30, 1.42, 1.95], u, [.25, 1.45, 0], [.16, 1.27, .1], 42, 37); } },
  { set: 'room', dur: 6, cap: 'He knew what each app had to do. AI helped him write the code.', start(F) { const D = F.A.dev; D.play('sit', { lean: .02, type: true, face: { smile: .9 } }, .4); }, run(F, u, t, d) { const D = F.A.dev, o = V(.62 + Math.sin(t * 1.2) * .06, 1.60 + Math.sin(t * 1.7) * .05, .45); D.look = t < 1.6 ? o : null; if (t > 3.0) F.once('u', () => { D.play('cheer', { jump: false }, .7); }); if (t > 3) { F.set.chair.position.z = mix(-.12, -.75, ease((t - 3) / .7)); D.root.position.z = mix(-.05, -.22, ease((t - 3) / .7)); } F.set.set(F.t, 1, 1, o); D.update(d); cam(F, [-1.0, 1.5, 2.2], [-.2, 1.55, 3.0], u, [.05, 1.15, 0], [.05, 1.42, 0], 38, 42); } },
  { set: 'home', chapter: 'His apps', dur: 6.5, cap: 'One app after another, for the work he does every day.', start(F) { const D = F.A.dev; D.look = null; F.set.show(0); F.set.panels.forEach(p => p.g.userData.pop = 0); F.place(D, 0, 3.8, Math.PI); D.play('walk', {}, 0); F.hubReady = true; F.camP = null; }, run(F, u, t, d) { const D = F.A.dev, z = Math.max(1.0, 3.8 - t * 1.2); D.root.position.z = z; if (z <= 1.0) { F.once('w', () => D.play('wonder', {}, .4)); if (t > 4.4) { F.once('h', () => D.play('wave', {}, .4)); const q = ease((t - 4.4) / .8); D.root.rotation.y = Math.PI * (1 - q); } } D.update(d, 1.2); F.set.show(cl((t - 1.1) / 3.0) * F.apps.length + .001); const por = F.cam.aspect < .9, q = F.cam.aspect; F.viewRaw(mv([.6, 1.25, 6.6], por ? [0, 2.0, 8.6] : [0, 1.95, HZ(q)], ease(u)), mv([0, 1.7, -4], por ? [0, 1.95, -1.5] : [0, 1.98, -1], ease(u)), mix(38, por ? 36 : 41, ease(u))); F.camP = null; } },
];
SHOTS.at(-1).last = true;
