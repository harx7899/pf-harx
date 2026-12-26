/* The film: soft 3D animated-feature lighting & cinematography, four character builds (kid, grad, dev hoodie, work puffer),
   smooth cinematic Depth-of-Field grade, editorial low-angle hero portraits with coloured rim separation,
   natural full-frame-rate human movement, and the 2050 hub where he jumps to an app. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as S from './sets.js';
import { time } from './nature.js';
import { loadMap, town, konkan, CREDIT } from './maps.js';
import { office } from './office.js';
import { loadBoy } from './boy.js';
import { Actor, ease } from './actor.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const HZ = q => q > 1.7 ? 9.0 : Math.min(12.5, 9.0 * 1.74 / q);
const mv = (a, b, t) => a.map((x, i) => mix(x, b[i], t));

const Sanitize = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 u;void main(){vec4 c=texture2D(tDiffuse,u);vec3 r=c.rgb;if(!(r.r>=0.&&r.g>=0.&&r.b>=0.))r=vec3(0.);gl_FragColor=vec4(min(r,vec3(6.)),1.);}'
};

const TransitionPass = {
  uniforms: { tDiffuse: { value: null }, tPrev: { value: null }, uMix: { value: 1 }, uStyle: { value: 0 }, uAspect: { value: 1.6 } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse,tPrev;uniform float uMix,uStyle,uAspect;varying vec2 u;
    void main(){
      vec4 cur=texture2D(tDiffuse,u);
      if(uMix>=0.999){gl_FragColor=cur;return;}
      vec4 prv=texture2D(tPrev,u);
      if(!(prv.r>=0.&&prv.g>=0.&&prv.b>=0.))prv=vec4(0.,0.,0.,1.);
      float m=smoothstep(0.,1.,uMix);
      vec3 col=mix(prv.rgb,cur.rgb,m);
      if(uStyle>1.5){
        vec2 p=(u-vec2(.58,.48))*vec2(uAspect,1.);
        float d=length(p);
        float maxR=length(vec2(.58*uAspect,.52))+.22;
        float rad=m*maxR;
        float mask=smoothstep(rad-.22,rad+.04,d);
        float rr=(d-rad)*8.5;
        float ring=exp(-rr*rr)*sin(m*3.14159);
        col=mix(cur.rgb,prv.rgb,mask);
        col+=mix(vec3(.22,.86,1.0),vec3(1.0,.80,.46),.38)*ring*1.45;
      } else if(uStyle>0.5){
        float bell=sin(m*3.14159);
        col+=vec3(1.0,.84,.58)*bell*.14;
      }
      gl_FragColor=vec4(min(col,vec3(6.)),1.);
    }`
};

/* Soft cinematic grade + real DepthTexture bokeh depth-of-field falloff (hero stays tack sharp,
   backgrounds soften into velvety animated-feature bokeh; 2050 hub panels stay sharp!). */
const CinemaDOFGrade = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uRes: { value: new THREE.Vector2(1280, 720) },
    uNear: { value: 0.05 },
    uFar: { value: 700.0 },
    uFocusDist: { value: 3.0 },
    uDofRange: { value: 3.5 },
    uDofBlur: { value: 0.0 },
    v: { value: 0.28 },
    w: { value: new THREE.Vector3(1.03, 1.0, 0.96) },
    sat: { value: 1.12 },
    grain: { value: 0.011 },
    t: { value: 0.0 },
  },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `
    uniform sampler2D tDiffuse, tDepth;
    uniform vec2 uRes;
    uniform float uNear, uFar, uFocusDist, uDofRange, uDofBlur, v, sat, grain, t;
    uniform vec3 w;
    varying vec2 u;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float linD(vec2 uv){
      float z=texture2D(tDepth,clamp(uv,0.,1.)).x;
      float ndc=z*2.-1.;
      return (2.*uNear*uFar)/max(uFar+uNear-ndc*(uFar-uNear),1e-4);
    }
    void main(){
      vec3 col=texture2D(tDiffuse,u).rgb;
      if(uDofBlur>0.05){
        float d=linD(u);
        float coc=clamp((abs(d-uFocusDist)-uDofRange*0.35)/max(uDofRange,0.5),0.,1.)*uDofBlur;
        if(coc>0.12){
          vec2 px=coc/max(uRes,vec2(1.));
          vec3 acc=col*0.24;
          acc+=texture2D(tDiffuse,clamp(u+vec2( 1.0, 0.0)*px,0.,1.)).rgb*0.10;
          acc+=texture2D(tDiffuse,clamp(u+vec2(-1.0, 0.0)*px,0.,1.)).rgb*0.10;
          acc+=texture2D(tDiffuse,clamp(u+vec2( 0.0, 1.0)*px,0.,1.)).rgb*0.10;
          acc+=texture2D(tDiffuse,clamp(u+vec2( 0.0,-1.0)*px,0.,1.)).rgb*0.10;
          acc+=texture2D(tDiffuse,clamp(u+vec2( 0.7, 0.7)*px*1.35,0.,1.)).rgb*0.09;
          acc+=texture2D(tDiffuse,clamp(u+vec2(-0.7, 0.7)*px*1.35,0.,1.)).rgb*0.09;
          acc+=texture2D(tDiffuse,clamp(u+vec2( 0.7,-0.7)*px*1.35,0.,1.)).rgb*0.09;
          acc+=texture2D(tDiffuse,clamp(u+vec2(-0.7,-0.7)*px*1.35,0.,1.)).rgb*0.09;
          col=acc;
        }
      }
      vec2 q=u-.5;
      col*=1.-v*smoothstep(.16,.66,dot(q,q)*1.55);
      float l=dot(col,vec3(.299,.587,.114));
      col=mix(vec3(l),col,sat)*w;
      if(grain>0.0004) col+=(h(u*917.+fract(t*13.7))-.5)*grain;
      gl_FragColor=vec4(clamp(col,0.,1.),1.);
    }`
};

const GRADES = {
  chiplun: { w: [1.05, 1.01, .94], sat: 1.16, v: .26, grain: .012, rim: '#ffd18a', rimI: 0.78, rimDir: [-0.82, 0.42, -0.45], act: 'village' },
  town:    { w: [1.03, 1.01, .96], sat: 1.12, v: .24, grain: .010, rim: '#ffd18a', rimI: 0.65, rimDir: [-0.75, 0.50, -0.45], act: 'village' },
  konkan:  { w: [1.01, 1.02, 1.02], sat: 1.12, v: .25, grain: .009, rim: '#ffcb80', rimI: 0.62, rimDir: [-0.75, 0.45, -0.45], act: 'journey' },
  train:   { w: [1.09, .98, .89], sat: 1.20, v: .30, grain: .014, rim: '#ffad5e', rimI: 0.92, rimDir: [0.75, 0.30, -0.58], act: 'journey' },
  college: { w: [1.03, 1.01, .98], sat: 1.15, v: .24, grain: .010, rim: '#ffbc6b', rimI: 0.85, rimDir: [0.76, 0.38, -0.54], act: 'college' },
  office:  { w: [.94, 1.02, 1.07], sat: 1.14, v: .32, grain: .008, rim: '#48e5d8', rimI: 0.88, rimDir: [-0.72, 0.40, -0.56], act: 'work' },
  room:    { w: [.93, .99, 1.08], sat: 1.16, v: .35, grain: .012, rim: '#ffc278', rimI: 0.95, rimDir: [0.76, 0.32, -0.56], act: 'ai' },
  home:    { w: [.97, 1.02, 1.06], sat: 1.16, v: .23, grain: .004, rim: '#67e8f9', rimI: 0.92, rimDir: [-0.68, 0.38, -0.62], act: 'future' },
};

export class Film {
  constructor(canvas, apps, base, on, opts = {}) {
    Object.assign(this, { canvas, apps, base, on, calm: !!opts.calm });
    this.t = 0; this.shotT = 0; this.i = -1; this.playing = false; this.mode = 'film';
    this.busy = false; this.pan = 0; this.panTo = 0; this.hover = -1; this.mouse = V(0, 0, 0);
    this.ready = false;
    this.dofFocus = 3.0; this.dofRange = 3.5; this.dofBlur = 0.0;
  }
  get portrait() { return innerWidth / innerHeight < 0.9; }
  async load() {
    const small = Math.min(innerWidth, innerHeight) < 600 || (navigator.maxTouchPoints > 1 && innerWidth < 1100);
    this.small = small;
    this.tier = small ? 'low' : 'high';
    const R = this.R = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = 0.98;
    R.shadowMap.enabled = true;
    R.shadowMap.type = THREE.PCFSoftShadowMap;
    this.dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
    S.quality.grass = small ? 0.30 : 0.85;
    S.quality.shadow = small ? 1024 : 2048;
    S.useRenderer(R);
    this.cam = new THREE.PerspectiveCamera(35, 1, 0.05, 700);
    this.look = V(0, 1, 0);

    const steps = 12; let n = 0;
    const beat = async label => { this.on.progress(++n / steps, label); await new Promise(r => setTimeout(r)); };
    await beat('Loading characters');

    const [kid, grad, dev, work, tex, mapA, mapB] = await Promise.all([
      loadBoy(this.base + 'kid.json', { check: true }),
      loadBoy(this.base + 'grad.json'),
      loadBoy(this.base + 'dev.json'),
      loadBoy(this.base + 'work.json'),
      this.textures(),
      loadMap(this.base + '../map/', 'chiplun'),
      loadMap(this.base + '../map/', 'konkan'),
    ]);
    this.apps.forEach((a, i) => { a.tex = tex[i]; });
    await beat('Building Chiplun');

    const cap = grad.meshes ? Object.values(grad.meshes).filter(m => /^(board|tassel)/.test(m.name)) : [];
    this.capParts = cap;
    const A = this.A = { kid: new Actor(kid), grad: new Actor(grad), dev: new Actor(dev), work: new Actor(work) };

    const stageLabels = { chiplun: 'Building Chiplun', train: 'Laying the viaduct', college: 'Preparing Pillai College', room: 'Setting the night room', home: 'Launching 2050 workspace' };
    this.sets = {};
    for (const k of ['chiplun', 'train', 'college', 'room', 'home']) {
      this.sets[k] = S[k](k === 'home' ? this.apps : undefined, this.portrait);
      await beat(stageLabels[k]);
    }
    for (const [k, f, lbl] of [['town', () => town(mapA), 'Mapping Chiplun'], ['konkan', () => konkan(mapB), 'Mapping the Konkan'], ['office', office, 'Opening ATM monitoring room']]) {
      this.sets[k] = f();
      await beat(lbl);
    }

    // Dynamic editorial hero rim/kicker light shared across active scenes (moves with hero!)
    this.heroRimLight = new THREE.PointLight('#ffd18a', 0, 4.8, 1.5);
    this.heroKeyLight = new THREE.SpotLight('#fff1df', 0, 7.5, 0.52, 0.72, 1.4);
    this.heroKeyTarget = new THREE.Object3D();
    this.heroKeyLight.target = this.heroKeyTarget;

    this.sets.chiplun.scene.add(A.kid.root);
    this.sets.college.scene.add(A.grad.root);
    this.sets.room.scene.add(A.dev.root);
    this.sets.office.scene.add(A.work.root);
    this.sets.home.scene.add(A.work.root);

    if (!small) {
      const depthTexture = new THREE.DepthTexture(4, 4);
      depthTexture.type = THREE.UnsignedIntType;
      const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthTexture, depthBuffer: true });
      this.depthTex = depthTexture;
      this.prevRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
      const C = this.C = new EffectComposer(R, rt);
      this.rp = new RenderPass(this.sets.chiplun.scene, this.cam);
      this.san = new ShaderPass(Sanitize);
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.55, 0.92);
      this.trans = new ShaderPass(TransitionPass);
      this.trans.uniforms.tPrev.value = this.prevRT.texture;
      this.grade = new ShaderPass(CinemaDOFGrade);
      this.grade.uniforms.tDepth.value = depthTexture;
      C.addPass(this.rp);
      C.addPass(this.san);
      C.addPass(this.bloom);
      C.addPass(this.trans);
      C.addPass(new OutputPass());
      C.addPass(this.grade);
    }

    this.transU = 1; this.transDur = 0.65; this.transStyle = 0; this.curKey = 'chiplun';
    this.curGrade = { w: [1.05, 1.01, 0.94], sat: 1.16, v: 0.26, grain: 0.012 };
    this.resize();
    addEventListener('resize', this._r = () => this.resize());
    this.bind();
    for (const k in this.sets) { this.cam.position.set(0, 2, 8); R.compile(this.sets[k].scene, this.cam); }
    await beat('Warming up scenes');
    await beat('Ready');
    this.ready = true;
    this.clock = performance.now();
    this.slow = 0;
    const loop = now => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.clock) / 1000);
      const real = now - this.clock;
      this.clock = now;
      if (document.hidden || this.covered) return;
      this.governor(real);
      this.step(dt);
      this.render();
    };
    this.raf = requestAnimationFrame(loop);
  }
  dispose() {
    cancelAnimationFrame(this.raf);
    if (this._r) removeEventListener('resize', this._r);
    if (this._pu) removeEventListener('pointerup', this._pu);
    if (this._pm) this.canvas.removeEventListener('pointermove', this._pm);
    if (this._pd) this.canvas.removeEventListener('pointerdown', this._pd);
    this.depthTex?.dispose?.();
    this.prevRT?.dispose?.();
    this.C?.dispose?.();
    this.R?.dispose?.();
  }
  governor(ms) {
    if (ms > 120) return; // ignore tab-switch / headless pause hitches
    this.slow = this.slow * 0.96 + (ms > 38 ? 1 : 0) * 0.04;
    if (this.slow > 0.72 && (this.gT = (this.gT || 0) + 1) > 45) {
      this.gT = 0; this.slow = 0;
      if (this.dpr > 0.85) { this.dpr = Math.max(0.85, this.dpr * 0.8); this.resize(); }
      else if (this.C && this.bloom?.enabled) { this.bloom.enabled = false; this.tier = 'medium'; }
      else if (this.R.shadowMap.autoUpdate) { this.R.shadowMap.autoUpdate = false; this.R.shadowMap.needsUpdate = true; this.tier = 'low'; }
    }
  }
  async textures() {
    return Promise.all(this.apps.map(a => new Promise(res => {
      const c = document.createElement('canvas'); c.width = 768; c.height = 528; const g = c.getContext('2d');
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const draw = im => {
        g.fillStyle = '#12162a'; g.fillRect(0, 0, 768, 528);
        if (im) {
          const h = 412, k = Math.max(768 / im.width, h / im.height), w = im.width * k;
          g.save(); g.beginPath(); g.rect(0, 116, 768, h); g.clip();
          g.drawImage(im, 0, 116, w, im.height * k); g.restore();
        }
        g.fillStyle = a.color; g.fillRect(0, 0, 768, 116);
        g.fillStyle = a.ink || '#fff'; g.textBaseline = 'middle';
        let z = 58;
        do { g.font = `700 ${z}px ${S.FONT}`; z -= 2; } while (g.measureText(a.short).width > 700 && z > 30);
        g.fillText(a.short, 32, 62);
        t.needsUpdate = true; res(t);
      };
      const im = new Image(); im.onload = () => draw(im); im.onerror = () => draw(null); im.src = a.thumb;
    })));
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.R.setPixelRatio(this.dpr);
    this.R.setSize(w, h, false);
    if (this.C) {
      this.C.setPixelRatio(this.dpr);
      this.C.setSize(w, h);
      this.bloom.resolution.set(w / 2, h / 2);
      this.grade?.uniforms.uRes.value.set(Math.max(4, Math.floor(w * this.dpr)), Math.max(4, Math.floor(h * this.dpr)));
      this.prevRT?.setSize(Math.max(4, Math.floor(w * this.dpr)), Math.max(4, Math.floor(h * this.dpr)));
    }
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }
  /* Set per-shot dramatic hero lighting (directional key + deep shadow side + coloured kicker/rim + DOF) */
  heroLight(actor, { rim = '#ffd18a', rimI = 0.85, rimDir = [-0.75, 0.35, -0.55], kicker = 0, keyI = 0, keyColor = '#fff0da', keyOff = [1.4, 1.1, 1.2], dof = 0, focusDist = 2.0, dofRange = 2.8 } = {}) {
    if (actor) actor.setRim(rim, rimI, rimDir);
    this.dofBlur = dof;
    this.dofFocus = focusDist;
    this.dofRange = dofRange;
    if (!actor || !this.scene) return;
    if (this.heroRimLight.parent !== this.scene) this.scene.add(this.heroRimLight, this.heroKeyLight, this.heroKeyTarget);
    const hp = actor.root.position;
    const headY = hp.y + (actor.J?.head?.y || 1.45);
    this.dofFocus = dof > 0 ? Math.hypot(this.cam.position.x - hp.x, this.cam.position.y - headY, this.cam.position.z - hp.z) : focusDist;
    this.heroRimLight.color.set(rim);
    this.heroRimLight.intensity = kicker;
    this.heroRimLight.position.set(hp.x + rimDir[0] * 1.45, headY + rimDir[1] * 0.7, hp.z + rimDir[2] * 1.25);
    this.heroKeyLight.color.set(keyColor);
    this.heroKeyLight.intensity = keyI;
    this.heroKeyLight.position.set(hp.x + keyOff[0], headY + keyOff[1], hp.z + keyOff[2]);
    this.heroKeyTarget.position.set(hp.x, headY - 0.05, hp.z);
  }
  capturePrev() {
    if (!this.scene || this.calm) return;
    if (this.C && this.prevRT) {
      const oldTarget = this.R.getRenderTarget();
      this.R.setRenderTarget(this.prevRT);
      this.R.render(this.scene, this.cam);
      this.R.setRenderTarget(oldTarget);
    }
  }
  startTransition(dur = 0.65, style = 0) {
    if (this.calm) { this.transU = 1; return; }
    if (this.C && this.prevRT) { this.transU = 0; this.transDur = dur; this.transStyle = style; }
    else this.on.cut?.(style, dur);
  }
  updateGrade(dt) {
    const tgt = GRADES[this.curKey] || GRADES.chiplun;
    const e = this.calm ? 1 : (1 - Math.exp(-dt * 2.8));
    const cg = this.curGrade;
    for (let k = 0; k < 3; k++) cg.w[k] += (tgt.w[k] - cg.w[k]) * e;
    cg.sat += (tgt.sat - cg.sat) * e;
    cg.v += (tgt.v - cg.v) * e;
    cg.grain += (tgt.grain - cg.grain) * e;
    if (this.grade) {
      const gu = this.grade.uniforms;
      gu.w.value.set(cg.w[0], cg.w[1], cg.w[2]);
      gu.sat.value = cg.sat;
      gu.v.value = cg.v;
      gu.grain.value = this.calm ? 0 : cg.grain;
      gu.t.value = this.t;
      gu.uNear.value = this.cam.near;
      gu.uFar.value = this.cam.far;
      gu.uFocusDist.value = this.dofFocus;
      gu.uDofRange.value = this.dofRange;
      gu.uDofBlur.value = this.calm ? 0 : this.dofBlur;
    }
    if (this.trans) {
      const tu = this.trans.uniforms;
      tu.uMix.value = this.transU;
      tu.uStyle.value = this.transStyle;
      tu.uAspect.value = this.cam.aspect;
    }
  }
  render() {
    const s = this.scene;
    if (!s) return;
    if (this.C) { this.rp.scene = s; this.C.render(); }
    else this.R.render(s, this.cam);
  }
  use(k) {
    this.curKey = k;
    this.set = this.sets[k];
    this.scene = this.set.scene;
    this.R.shadowMap.needsUpdate = true;
    const g = GRADES[k] || GRADES.chiplun;
    this.on.act?.(g.act || 'village');
    if (k === 'home' || k === 'office') { this.scene.add(this.A.work.root); this.A.work.setRim(g.rim, g.rimI, g.rimDir); }
    if (k === 'room') { this.scene.add(this.A.dev.root); this.A.dev.setRim(g.rim, g.rimI, g.rimDir); }
    if (k === 'college') this.A.grad.setRim(g.rim, g.rimI, g.rimDir);
    if (k === 'chiplun' || k === 'town') { this.scene.add(this.A.kid.root); this.A.kid.root.scale.setScalar(k === 'town' ? 1.5 : 1); this.A.kid.setRim(g.rim, g.rimI, g.rimDir); }
    // Default soft DOF off until a shot enables it
    this.dofBlur = 0.0;
    if (this.heroRimLight) this.heroRimLight.intensity = 0;
    if (this.heroKeyLight) this.heroKeyLight.intensity = 0;
    if (this.bloom) {
      this.bloom.strength = k === 'home' ? 0.34 : k === 'room' ? 0.40 : k === 'train' ? 0.22 : 0.16;
      this.bloom.threshold = k === 'home' ? 0.96 : k === 'room' ? 0.88 : k === 'train' ? 0.90 : 0.95;
    }
  }
  view(p, l, fov = 35) {
    const a = this.cam.aspect;
    const f = a < 1.5 ? 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(1.75, Math.pow(1.5 / a, 0.62))) * 180 / Math.PI : fov;
    if (Math.abs(this.cam.fov - f) > 0.01) { this.cam.fov = f; this.cam.updateProjectionMatrix(); }
    const t = this.calm ? 0 : this.t;
    this.cam.position.set(p[0] + Math.sin(t * 0.7) * 0.010, p[1] + Math.sin(t * 0.9 + 1) * 0.008, p[2]);
    this.look.set(...l);
    this.cam.lookAt(this.look);
  }
  play() { this.playing = true; if (this.i < 0) this.go(0); }
  pause() { this.playing = false; }
  go(i, instant = false) {
    const prevKey = this.curKey, hasPrev = !!this.scene && !instant && this.i !== -1;
    if (hasPrev) this.capturePrev();
    this.timers = []; this.act = null; this.busy = false; this.mode = 'film'; this.i = i; this.shotT = 0;
    const s = SHOTS[i];
    this.use(s.set);
    this.flags = {};
    s.start?.(this);
    if (hasPrev) {
      const portal = prevKey === 'room' && s.set === 'home';
      const warm = ['chiplun', 'town', 'konkan', 'train'].includes(s.set) || ['chiplun', 'town', 'konkan', 'train'].includes(prevKey);
      this.startTransition(portal ? 1.35 : warm && prevKey !== s.set ? 0.88 : prevKey !== s.set ? 0.72 : 0.42, portal ? 2 : warm ? 1 : 0);
    } else this.transU = 1;
    this.on.shot(i, s);
  }
  step(dt) {
    const live = this.playing || this.mode === 'hub';
    const d = live ? dt : 0;
    this.t += d;
    time.value = this.calm && this.mode === 'hub' ? 0 : this.t;
    if (this.transU < 1) this.transU = Math.min(1, this.transU + (dt || 0.016) / Math.max(0.1, this.transDur));
    this.updateGrade(dt);
    if (this.mode === 'film' && this.i >= 0) {
      const s = SHOTS[this.i];
      this.shotT += d;
      const u = cl(this.shotT / s.dur);
      s.run(this, u, this.shotT, d);
      this.set.labels?.(this.cam, d, this.t);
      this.set.tick(this.t, d);
      this.on.tick?.(this.i, u);
      if (this.shotT >= s.dur) {
        if (this.i + 1 < SHOTS.length) this.go(this.i + 1);
        else this.enterHub();
      }
    } else if (this.mode === 'hub') {
      this.hubStep(d);
      this.set.tick(this.calm ? 0 : this.t, d);
    }
  }
  once(k, f) { if (!this.flags[k]) { this.flags[k] = 1; f(); } }
  place(a, x, z, ry = 0, y = null) { a.root.position.set(x, y ?? (this.set.H ? this.set.H(x, z) : 0), z); a.root.rotation.y = ry; this.set.focus(a.root.position); }

  /* ---- hub ---- */
  enterHub(quick) {
    const fromFilm = !quick && this.mode === 'film' && this.scene;
    if (fromFilm) this.capturePrev();
    this.timers = []; this.act = null; this.sel = -1;
    this.use('home'); this.mode = 'hub'; this.playing = true; this.set.show(99);
    const d = this.A.work; d.root.visible = true;
    this.dofBlur = 0.0; // keep 2050 app panels razor sharp!
    if (quick || !this.hubReady) {
      this.place(d, 0, 1.0, 0);
      d.look = null;
      d.play(quick && !this.calm ? 'wave' : 'hips', {}, quick ? 0 : 0.4);
      if (!this.calm) this.after(2.6, () => !this.busy && this.mode === 'hub' && d.play('hips', {}, 0.5));
    }
    this.hubReady = true; this.busy = false; this.camP = null;
    if (quick) { this.set.panels.forEach(p => p.g.userData.pop = 1); this.transU = 1; }
    else if (fromFilm) this.startTransition(0.75, 0);
    this.i = SHOTS.length;
    this.on.end();
  }
  after(s, f) { (this.timers ||= []).push([this.t + s, f]); }
  pick(i) {
    if (this.mode !== 'hub') this.enterHub(true);
    if (this.busy) return;
    this.busy = true; this.sel = i;
    const P = this.set.panels[i], d = this.A.work;
    const to = V(P.g.position.x, 0, P.g.position.z).addScaledVector(P.nrm, 0.62);
    this.act = { to, P, d, st: 'turn', t: 0, i };
    this.panTo = this.portrait ? P.g.position.x : 0;
    this.on.pick(i);
  }
  release() {
    const d = this.A.work;
    this.sel = -1; this.busy = false; d.look = null; d.play('hips', {}, 0.4);
    this.act = null; this.turnTo = 0;
  }
  hubStep(dt) {
    if (this.timers) {
      const due = this.timers.filter(x => x[0] <= this.t);
      this.timers = this.timers.filter(x => x[0] > this.t);
      due.forEach(x => x[1]());
    }
    const d = this.A.work, a = this.act, rp = d.root.position;
    let sp = 0;
    const turn = (ang, k) => { let q = ang - d.root.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); d.root.rotation.y += q * (1 - Math.exp(-dt * k)); return Math.abs(q); };
    if (a) {
      a.t += dt;
      const dx = a.to.x - rp.x, dz = a.to.z - rp.z, dist = Math.hypot(dx, dz), P = a.P;
      const face = Math.atan2(-P.nrm.x, -P.nrm.z);
      const next = st => { a.st = st; a.t = 0; };
      if (a.st !== 'hold') d.look = P.g.getWorldPosition(a.v ||= V(0, 0, 0));
      if (a.st === 'turn') {
        if (dist < 0.5) { turn(face, 9); if (a.t > 0.3) { d.play('crouch', { d: 0.24 }, 0.14); next('crouch'); } }
        else { d.play('idle', {}, 0.15); if (turn(Math.atan2(dx, dz), 11) < 0.5) { d.play('run', {}, 0.22); next('run'); } }
      } else if (a.st === 'run') {
        sp = Math.min(5.2, 1.6 + a.t * 8, 1.7 + dist * 4.2);
        turn(Math.atan2(dx, dz), 12);
        const m = Math.min(dist, sp * dt);
        if (dist > 0.001) { rp.x += dx / dist * m; rp.z += dz / dist * m; }
        if (dist < 0.12) { d.play('crouch', { d: 0.22 }, 0.13); next('crouch'); }
      } else if (a.st === 'crouch') {
        turn(face, 14);
        if (a.t > 0.25) {
          d.play('air', { d: 0.74 }, 0.10); a.hit = 0;
          const want = P.g.position.y - 0.05; next('air');
          a.h = Math.max(0.32, want - d.J.head.y * 1.21);
        }
      } else if (a.st === 'air') {
        turn(face, 14);
        const u = a.t / 0.74;
        rp.y = Math.max(0, 4 * a.h * u * (1 - u));
        if (u > 0.5 && !a.hit) { a.hit = 1; P.g.userData.hit = 0; }
        if (u >= 1) { rp.y = 0; d.play('land', {}, 0.08); next('land'); this.on.open(a.i); }
      } else if (a.st === 'land') {
        if (a.t > 0.4) { d.play('hips', {}, 0.38); d.look = null; next('hold'); }
      } else if (a.st === 'hold') turn(0, 5);
    } else if (this.turnTo != null) turn(0, 4);

    if (!a && this.hover >= 0 && !this.busy) d.look = this.set.panels[this.hover].g.getWorldPosition(this._hv ||= V(0, 0, 0));
    else if (!a) d.look = null;
    d.update(dt, sp);
    this.heroLight(d, { rim: '#67e8f9', rimI: 0.90, rimDir: [-0.68, 0.38, -0.62], kicker: 0, keyI: 0, dof: 0 });
    this.set.panels.forEach((p, i) => {
      const u = p.g.userData;
      u.hover += (((this.hover === i && !this.busy) || this.sel === i ? 1 : 0) - u.hover) * (1 - Math.exp(-dt * 9));
    });
    const por = this.cam.aspect < 0.9, q = this.cam.aspect;
    this.pan += (this.panTo - this.pan) * (1 - Math.exp(-dt * 4));
    const mx = this.calm ? 0 : this.mouse.x, my = this.calm ? 0 : this.mouse.y;
    const wide = por
      ? { p: [this.pan * 0.62, 2.0, 8.6], l: [this.pan * 0.95, 1.95, -1.5], f: 36 }
      : { p: [mx * 0.35, 1.95 - my * 0.12, HZ(q)], l: [0, 1.98, -1], f: 41 };
    let tp = wide.p, tl = wide.l, f = wide.f;
    if (a) {
      const g = a.P.g.position, k = por ? 0.25 : 0.5;
      const near = a.st === 'hold' || a.st === 'land' ? 0.62 : a.st === 'turn' ? 0.15 : 0.45;
      tp = mv(wide.p, [g.x * 0.55 + a.P.nrm.x * 1.6, 1.9, g.z + 5.6], near * k * 1.6);
      tl = mv(wide.l, [g.x, 1.6, g.z], near * k * 1.5);
    }
    if (!this.camP) { this.camP = [...tp]; this.camL = [...tl]; this.camF = f; }
    const e = 1 - Math.exp(-dt * 2.6);
    this.camP = mv(this.camP, tp, e);
    this.camL = mv(this.camL, tl, e);
    this.camF = mix(this.camF, f, e);
    this.viewRaw(this.camP, this.camL, this.camF);
  }
  viewRaw(p, l, f) {
    if (Math.abs(this.cam.fov - f) > 0.01) { this.cam.fov = f; this.cam.updateProjectionMatrix(); }
    this.cam.position.set(...p);
    this.look.set(...l);
    this.cam.lookAt(this.look);
  }
  bind() {
    const ray = new THREE.Raycaster(), m = new THREE.Vector2(), c = this.canvas;
    const at = e => {
      const b = c.getBoundingClientRect();
      m.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2);
      ray.setFromCamera(m, this.cam);
      const h = ray.intersectObjects(this.sets.home.panels.map(p => p.frame))[0];
      return h ? h.object.userData.i : -1;
    };
    let down = null;
    c.addEventListener('pointermove', this._pm = e => {
      this.mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1, 0);
      if (this.mode !== 'hub') return;
      if (down && this.portrait) {
        const dx = e.clientX - down.x;
        if (Math.abs(dx) > 6) down.moved = 1;
        this.panTo = cl(down.pan - dx * 0.017, -5.6, 5.6);
      }
      if (e.pointerType !== 'touch') {
        const h = at(e);
        if (h !== this.hover) { this.hover = h; c.style.cursor = h >= 0 ? 'pointer' : ''; this.on.hover?.(h); }
      }
    });
    c.addEventListener('pointerdown', this._pd = e => { down = { x: e.clientX, y: e.clientY, pan: this.panTo, moved: 0 }; });
    addEventListener('pointerup', this._pu = e => {
      if (down && !down.moved && e.target === c && this.mode === 'hub' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10) {
        const h = at(e); if (h >= 0) this.pick(h);
      }
      down = null;
    });
  }
}

const cam = (F, a, b, u, la, lb, f1 = 35, f2 = f1) => { const e = ease(u); F.view(mv(a, b, e), mv(la, lb, e), mix(f1, f2, e)); };
const trot = (F, k, u, d) => {
  const R = F.set.routes[k], K = F.A.kid, p = R.at(u, F.v1 ||= V(0, 0, 0)), q = R.at(Math.min(1, u + 0.02), F.v3 ||= V(0, 0, 0));
  R.set(u);
  if (u < 1) {
    let e = Math.atan2(q.x - p.x, q.z - p.z) - K.root.rotation.y;
    e = Math.atan2(Math.sin(e), Math.cos(e));
    K.root.rotation.y = F.flags.turned ? K.root.rotation.y + e * (1 - Math.exp(-d * 7)) : K.root.rotation.y + e;
    F.flags.turned = 1;
  } else if (u >= 1) F.once('in', () => K.play('cheer', { jump: false }, 0.3));
  K.root.position.copy(p); K.root.position.y = F.set.H(p.x, p.z); F.set.focus(K.root.position);
  K.update(d, u > 0 && u < 1 ? 2.0 : 0);
};

export const SHOTS = [
  // Shot 0 (Title card / Hero Portrait): Young Konkan schoolboy running toward sunlit hills; soft emerald-gold mist backdrop; high warm morning key from camera-left; golden rim separating hair & bag; hopeful nostalgic mood; wide crane dropping to low-angle heroic follow, 42->38mm.
  { set: 'chiplun', chapter: 'Chiplun', dur: 7.5, title: true, cap: 'Chiplun. A town in the green hills of the Konkan.', start(F) { F.A.kid.root.visible = true; F.A.kid.look = null; F.place(F.A.kid, 0, -24, 0); F.A.kid.play('run', {}, 0); }, run(F, u, t, d) { const k = F.A.kid; const z = -24 + t * 2.0; F.place(k, F.set.path(z), z, Math.atan(Math.cos(z * 0.13) * 0.195)); k.update(d, 2.0); F.heroLight(k, { rim: '#ffcf86', rimI: 0.92, rimDir: [-0.82, 0.45, -0.4], kicker: 3.5 * (u > 0.5 ? 1 : 0.4), keyI: 0, dof: 1.8 * ease(u), focusDist: 10.5, dofRange: 18 }); cam(F, [-3.4, 9.5, 17], [-0.6, 2.6, 7], u, [3, 5.5, -30], [1.2, 1.6, -12], 42, 38); } },

  // Shot 1: Aerial diorama of real 3D Chiplun along the Vashishti river; misty Sahyadri horizon backdrop; warm diagonal morning sun; crisp atmospheric rim across roofs; grounded documentary awe; high sweeping helicopter arc, 40->38mm.
  { set: 'town', dur: 5.5, credit: CREDIT, cap: 'This is the real Chiplun, on the Vashishti river.', start(F) { F.set.reset(); F.A.kid.root.visible = false; F.set.focus(V(-4, 0, -4)); }, run(F, u) { F.dofBlur = 0.0; cam(F, [26, 21, 25], [11, 11, 12], u, [-1, 0, -2], [-5, 0, -8], 40, 38); } },

  // Shot 2: Miniature runner tracing glowing amber path from Railway Colony to Christ Jyoti School; sunlit Chiplun rooftops backdrop; side morning key; golden trail glow rimming legs; brisk energetic mood; tracking elevated 3/4, 40mm.
  { set: 'town', dur: 8.5, credit: CREDIT, cap: 'KG to 8th: from the Railway Colony to Christ Jyoti Convent School.', start(F) { F.set.reset(); F.A.kid.root.visible = true; F.A.kid.play('run', {}, 0); F.set.show('colony'); trot(F, 'jyoti', 0, 0); }, run(F, u, t, d) { trot(F, 'jyoti', cl((t - 0.8) / 6), d); if (t > 4.6) F.set.show('colony', 'jyoti'); const p = F.A.kid.root.position; F.heroLight(F.A.kid, { rim: '#ffd18a', rimI: 0.72, rimDir: [-0.75, 0.5, -0.45], dof: 0 }); F.view([p.x + mix(4.6, 5.4, u), p.y + mix(5.2, 3.6, u), p.z + mix(8.2, 6.8, u)], [p.x - 0.6, p.y + 1.3, p.z - 0.6], 40); } },

  // Shot 3: Low-angle medium close-up tracking the smiling schoolboy running past laterite path & swaying palms; warm green-red bokeh backdrop; directional golden sun from left; bright amber rim on cheeks & hair; joyful determined mood; low-angle tracking MCU, 38mm.
  { set: 'chiplun', dur: 6, cap: 'A small boy with a big school bag and a lot of questions.', start(F) { F.A.kid.root.visible = true; F.A.kid.look = null; F.A.kid.play('run', {}, 0); }, run(F, u, t, d) { const k = F.A.kid, z = -8 + t * 2.0; const x = F.set.path(z); F.place(k, x, z, Math.atan(Math.cos(z * 0.13) * 0.195)); k.update(d, 2.0); const h = F.set.H(x, z); F.heroLight(k, { rim: '#ffca78', rimI: 0.95, rimDir: [-0.82, 0.35, -0.44], kicker: 4.5, keyI: 3.2, keyColor: '#ffecd0', keyOff: [1.3, 0.7, 1.3], dof: 3.0, focusDist: 3.0, dofRange: 3.8 }); F.view([x + mix(1.5, 0.5, u), h + mix(0.55, 1.0, u), z + mix(3.3, 2.7, u)], [x - 0.05, h + 0.82, z], 38); } },

  // Shot 4: Boy running across Sati toward Mary Matha School; real mapped Chiplun town backdrop; warm diagonal key; amber path glow rim; brisk forward momentum; elevated tracking arc, 40mm.
  { set: 'town', dur: 8.5, credit: CREDIT, cap: 'Then he moved to Sati, and to Mary Matha School.', start(F) { F.set.reset(); F.A.kid.root.visible = true; F.A.kid.play('run', {}, 0); F.set.show('sati'); trot(F, 'mary', 0, 0); }, run(F, u, t, d) { trot(F, 'mary', cl((t - 0.8) / 6.2), d); if (t > 4.6) F.set.show('sati', 'mary'); const p = F.A.kid.root.position; F.heroLight(F.A.kid, { rim: '#ffd18a', rimI: 0.72, rimDir: [0.75, 0.5, -0.45], dof: 0 }); F.view([p.x - mix(5.6, 4.6, u), p.y + mix(5.4, 3.8, u), p.z + mix(8.4, 7.2, u)], [p.x + 0.2, p.y + 1.3, p.z - 0.6], 40); } },

  // Shot 5: Quiet golden-hour glide across Matewadi neighborhood; warm village rooftops & river mist backdrop; low warm key; crisp atmospheric contrast; reflective growing-up mood; gentle lateral dolly, 40->38mm.
  { set: 'town', dur: 5.5, credit: CREDIT, cap: 'Next came Matewadi, and tuition at Tiwari Classes.', start(F) { F.set.reset(); F.A.kid.root.visible = false; F.set.focus(V(-8, 0, 3)); }, run(F, u) { F.dofBlur = 0.0; cam(F, [6, 6.2, 17], [-5, 5.2, 15.5], u, [-3, 0, 2], [-12, 0, 1], 40, 38); } },

  // Shot 6: Konkan coast elevation map drawing glowing golden arc north to Khed & back; cool slate sea & misty Sahyadri ridges; crisp sun from west; warm glowing line highlight; ambitious journey mood; high oblique orbit, 40->38mm.
  { set: 'konkan', chapter: 'Khed', dur: 9, credit: CREDIT, cap: '11th in Khed, at Rotary College. 12th back home, at DBJ College.', start(F) { F.set.reset(); F.set.show('chiplun'); }, run(F, u, t) { F.dofBlur = 0.0; const a = F.set.d.places.chiplun, x = a[0] / 1000 - 4, z = a[1] / 1000 - 10; F.set.routes.khed.set(t < 5 ? ease(cl((t - 0.6) / 3)) : 1 - ease(cl((t - 5.4) / 2.6))); F.set.show(...(t > 2.8 ? ['chiplun', 'khedcol'] : ['chiplun'])); cam(F, [x + 9, 25, z + 36], [x + 5, 22, z + 32], u, [x, 0, z + 5], [x, 0, z + 6], 40, 38); } },

  // Shot 7 (Editorial Hero Portrait #1 — Departure/Wonder): Low-angle medium close-up of the young boy looking upward with big smile; creamy sunlit Konkan emerald & warm golden mist bokeh backdrop; strong directional warm key from right casting soft shadow on far cheek; bold golden rim kicker separating hair & ears; hopeful cinematic poster mood; 33mm low-angle push-in.
  { set: 'chiplun', dur: 5.5, cap: 'He wanted to make things. So he left for the city.', start(F) { const k = F.A.kid; k.root.visible = true; F.place(k, 0.1, 3.0, 0.35); k.play('wonder', {}, 0); k.look = null; }, run(F, u, t, d) { const k = F.A.kid; if (t > 2.6) F.once('s', () => k.play('hips', { smile: 1 }, 0.5)); k.update(d); const h = k.root.position.y; F.heroLight(k, { rim: '#ffbe6b', rimI: 1.05, rimDir: [-0.88, 0.32, -0.35], kicker: 6.5, keyI: 4.8, keyColor: '#ffecd2', keyOff: [1.3, 0.6, 1.1], dof: 4.8, focusDist: mix(1.9, 1.5, ease(u)), dofRange: 2.2 }); F.view([mix(0.75, 0.32, ease(u)), h + mix(0.84, 0.98, u), 3 + mix(1.85, 1.42, ease(u))], [mix(-0.05, -0.02, u), h + 1.08, 3], 33); } },

  // Shot 8: Iconic red-blue Konkan train sweeping across towering concrete viaduct at golden hour; fiery amber-orange sunset clouds & misty hills backdrop; low orange sun backlight; blazing amber specular rims across locomotive & skyline; epic departure mood; sweeping low track-side hero angle, 40->36mm.
  { set: 'train', chapter: 'The journey', dur: 7, cap: 'A train to Panvel, for a degree in Information Technology.', start(F) { F.set.focus(V(0, 0, 0)); }, run(F, u, t) { F.dofBlur = 1.0; F.dofFocus = 28; F.dofRange = 36; F.set.train.position.x = -46 + t * 12.5; cam(F, [34, 7, 40], [20, 2.4, 24], u, [-14, 3, 0], [26, 2.0, 0], 40, 36); F.set.focus(V(8, 0, 0)); } },

  // Shot 9: 200km Konkan Railway route illuminating north to Pillai College in Panvel; misty coastal blue-gold map backdrop; bright high west sun; warm gold leading spark; triumphant scale mood; sweeping aerial pullback & drop, 40mm.
  { set: 'konkan', dur: 8, credit: CREDIT, cap: 'About 200 km up the Konkan Railway, to Pillai College.', start(F) { F.set.reset(); F.set.show('chiplun'); }, run(F, u, t) { F.dofBlur = 0.0; const R = F.set.routes, k = ease(cl((t - 0.4) / 6)), a = cl(k / 0.146), b = cl((k - 0.146) / 0.854); R.khed.set(a); R.panvel.set(b); if (t > 5.3) F.set.show('pillai'); else if (t > 2.4) F.set.show(); const h = F.v2 ||= V(0, 0, 0); (b > 0 ? R.panvel.at(b, h) : R.khed.at(a, h)); const y = mix(20, 52, Math.sin(Math.PI * Math.min(1, u * 1.08)) ** 1.2); F.view([h.x + 6, y, h.z + mix(26, 30, u)], [h.x - 1, 0, h.z - 4], 40); } },

  // Shot 10: Graduate walking confidently toward Pillai College courtyard; warm sandstone campus facade & swaying bunting backdrop; bright golden-daylight key from right; crisp amber rim on robe shoulders & mortarboard; proud milestone mood; low rising crane reveal, 46->40mm.
  { set: 'college', chapter: 'Pillai College', dur: 6.5, cap: 'Pillai College of Arts, Commerce & Science, University of Mumbai.', start(F) { F.set.start(); F.capParts.forEach(m => m.visible = true); const g = F.A.grad; g.root.visible = true; F.place(g, 0, -5.6, 0); g.play('walk', { face: { smile: 0.85 } }, 0); g.look = null; }, run(F, u, t, d) { const g = F.A.grad; F.place(g, 0, -5.6 + t * 1.15, 0); g.update(d, 1.15); F.heroLight(g, { rim: '#ffca7a', rimI: 0.86, rimDir: [0.78, 0.42, -0.45], dof: 1.8, focusDist: mix(14, 7, u), dofRange: 10 }); cam(F, [5.5, 4.6, 9.5], [0.9, 1.45, 5.2], u, [0, 5.2, -12], [0, 1.95, -1], 46, 40); } },

  // Shot 11 (Editorial Hero Portrait #2 — Graduation / 6.27 CGPA): Low-angle medium portrait of the proud smiling graduate tossing his mortarboard into a burst of caps & confetti; warm sunset-amber & crimson campus bokeh backdrop; high-contrast golden key from left casting sculptural shadow across far cheek; strong fiery amber rim lighting hair & gown; jubilant triumphant mood; dynamic low-angle pull, 38->42mm.
  { set: 'college', dur: 7, cap: 'B.Sc. Information Technology, 2021. He made it.', big: ['6.27', 'CGPA'], start(F) { F.set.start(); F.capParts.forEach(m => m.visible = true); const g = F.A.grad; g.root.visible = true; g.look = null; F.place(g, 0, 1.8, 0); g.play('idle', { smile: 0.92 }, 0); }, run(F, u, t, d) { const g = F.A.grad; if (t > 0.7) F.once('t', () => g.play('throw', {}, 0.2)); if (t > 1.05) F.once('c', () => { F.set.party(F.t); F.capParts.forEach(m => m.visible = false); }); if (t > 1.7) F.once('j', () => g.play('cheer', {}, 0.3)); g.update(d); cam(F, [0.8, 1.25, 5.4], [-0.5, 0.75, 6.3], u, [0.1, 1.5, 1.8], [0, 2.1, 1.8], 38, 42); F.heroLight(g, { rim: '#ffaa55', rimI: 1.12, rimDir: [0.85, 0.36, -0.38], kicker: 8.5, keyI: 5.5, keyColor: '#ffe7c4', keyOff: [-1.4, 1.0, 1.5], dof: 2.2, dofRange: 3.4 }); } },

  // Shot 12: Harshal in charcoal puffer typing intently inside sleek blue ATM monitoring room; luminous live-transaction wall screen backdrop; cool directional overhead desk key; sharp teal rim highlighting quilted shoulders & wire glasses; focused professional mood; smooth side push-in, 42->40mm.
  { set: 'office', chapter: 'Work', dur: 6.5, cap: 'He joined Saraswat InfoTech, now Rugr SIL, in ATM Technical Support.', start(F) { const W = F.A.work; W.root.visible = true; F.place(W, 0, -0.05, 0, 0); W.look = null; W.play('sit', { type: true, face: { smile: 0.35 } }, 0); }, run(F, u, t, d) { F.set.set(F.t, 'live'); F.A.work.update(d); F.heroLight(F.A.work, { rim: '#42e8dc', rimI: 0.92, rimDir: [-0.74, 0.38, -0.55], kicker: 3.8, keyI: 0, dof: 1.8, focusDist: 4.1, dofRange: 5.0 }); cam(F, [2.5, 2.0, 4.6], [1.1, 1.75, 3.7], u, [-0.4, 1.45, -0.8], [-0.35, 1.5, -0.8], 42, 40); } },

  // Shot 13: Closer over-desk shot as floating coral "Dispute raised" alert card glides into view; deep navy live-switch wall bokeh; crisp cool monitor key; cyan-teal rim tracing beard & glasses; alert problem-solving mood; medium tracking drift, 44->42mm.
  { set: 'office', dur: 6.5, cap: 'He watched the transactions and raised the disputes.', start(F) { const W = F.A.work; W.root.visible = true; F.place(W, 0, -0.05, 0, 0); W.look = null; W.play('sit', { type: true, face: { browup: 0.3 } }, 0.3); }, run(F, u, t, d) { const W = F.A.work; if (t > 1.6) F.once('l', () => { W.look = V(0.8, 1.5, 0.9); }); F.set.set(F.t, 'live', cl((t - 1.6) / 0.7), F.cam.aspect < 0.9); W.update(d); F.heroLight(W, { rim: '#42e8dc', rimI: 0.96, rimDir: [0.76, 0.36, -0.52], kicker: 4.2, keyI: 0, dof: 2.2, focusDist: 3.1, dofRange: 3.8 }); cam(F, [-0.9, 1.65, 3.4], [-0.35, 1.58, 2.9], u, [0.05, 1.55, -0.6], [0.15, 1.52, -0.5], 44, 42); } },

  // Shot 14: Same ATM command room shifts to emerald green as automated test suite passes; glowing green HUD wall backdrop; crisp warm-white front bounce; vivid emerald-teal rim separating puffer silhouette; proud breakthrough mood; gentle low arc, 40->42mm.
  { set: 'office', dur: 6, cap: 'Then he moved to Software, as a tester.', start(F) { const W = F.A.work; W.root.visible = true; F.place(W, 0, -0.05, 0, 0); W.look = null; F.set.resetTest?.(F.t); W.play('sit', { type: true, face: { smile: 0.95 } }, 0.4); }, run(F, u, t, d) { F.set.set(F.t, 'test'); F.A.work.update(d); F.heroLight(F.A.work, { rim: '#5eeaa8', rimI: 1.0, rimDir: [-0.72, 0.38, -0.58], kicker: 4.8, keyI: 0, dof: 2.0, focusDist: 3.6, dofRange: 4.2 }); cam(F, [1.2, 1.7, 3.1], [1.5, 1.85, 4.0], u, [0.05, 1.4, -0.4], [0.1, 1.65, -0.8], 40, 42); } },

  // Shot 15: Night room in dusty-blue swirl hoodie typing at laptop; moonlit indigo window & Konkan hill print backdrop; cool blue laptop bounce; moonlight rim along hood & fade haircut; quiet late-night curiosity mood; intimate push-in, 40->38mm.
  { set: 'room', chapter: 'Languages', dur: 5, cap: 'He wanted to build his own tools.', start(F) { const d = F.A.dev; d.root.visible = true; F.set.chair.position.z = -0.12; F.place(d, 0, -0.05, 0, 0); d.look = null; d.play('sit', { type: true, face: { smile: 0.6 } }, 0); }, run(F, u, t, d) { F.set.set(F.t, cl((t - 2.6) / 2.4) * 0.35, 0, V(0, 2, 0)); F.A.dev.update(d); F.heroLight(F.A.dev, { rim: '#8db8ff', rimI: 0.88, rimDir: [0.80, 0.38, -0.46], kicker: 3.4, keyI: 0, dof: 2.6, focusDist: 2.0, dofRange: 2.8 }); cam(F, [1.5, 1.62, 2.1], [0.85, 1.5, 1.75], u, [0.1, 1.08, 0.1], [0.02, 1.14, 0], 40, 38); } },

  // Shot 16: Storm of glowing programming-language names swirling behind him as he slumps into despair; saturated indigo-violet chaos backdrop; cold moon spotlight overhead; sharp ice-blue & coral edge rim; overwhelmed tension mood; slow pull-back widening, 40->44mm.
  { set: 'room', dur: 8, cap: 'But every idea needed another language, and there was no end to them.', start(F) { const D = F.A.dev; D.root.visible = true; F.set.chair.position.z = -0.12; F.place(D, 0, -0.05, 0, 0); D.look = null; D.play('sit', { type: true, face: { smile: 0, sad: 0.8, browup: 0.2 } }, 0.4); }, run(F, u, t, d) { const D = F.A.dev; if (t > 2.2) F.once('d', () => D.play('despair', {}, 0.9)); F.set.set(F.t, 0.35 + 0.65 * ease(t / 3), 0, V(0, 2, 0)); D.update(d); cam(F, [-1.05, 1.62, 1.9], [-1.5, 1.95, 2.7], u, [0, 1.12, 0], [0.1, 1.20, 0], 40, 44); F.heroLight(D, { rim: '#ff8a75', rimI: 0.92, rimDir: [-0.78, 0.34, -0.52], kicker: 4.5, keyI: 0, dof: 1.8, dofRange: 3.0 }); } },

  // Shot 17 (Editorial Hero Portrait #3 — Meeting AI): Dramatic low-angle medium close-up as glowing golden-cyan AI orb glides into frame; deep cobalt-indigo bokeh room turning luminous gold behind him; directional warm amber key carving sculptural shadow across far cheek; strong glowing gold-orange rim light tracing glasses, beard & blue hoodie; awe-to-joyful-smile editorial poster mood; 44->41mm push-in.
  { set: 'room', chapter: 'Then came AI', dur: 8, cap: 'Then AI came into his life.', start(F) { const D = F.A.dev; D.root.visible = true; F.set.chair.position.z = -0.12; F.place(D, 0, -0.05, 0, 0); D.look = null; D.play('despair', {}, 0); }, run(F, u, t, d) { const D = F.A.dev, o = F.orb = V(mix(1.7, 0.74, ease(t / 4.2)), mix(2.2, 1.48 + Math.sin(t * 1.4) * 0.04, ease(t / 4.2)), mix(-0.4, 0.58, ease(t / 4.2))); if (t > 2.6) F.once('l', () => { D.look = o; D.play('sit', { lean: 0.0, face: { browup: 0.85, open: 0.08, smile: 0.35 } }, 1.0); }); if (D.look) D.look = o; if (t > 5.6) F.once('s', () => D.play('sit', { lean: 0, restart: true, face: { smile: 1.0, browup: 0.35, open: 0.05 } }, 0.7)); F.set.set(F.t, 1, ease(t / 6.5), o); D.update(d); const glowK = ease(t / 5.0); cam(F, [0.42, 1.56, 2.48], [-0.18, 1.38, 2.20], u, [0.28, 1.34, 0.1], [0.22, 1.28, 0.15], 44, 41); F.heroLight(D, { rim: '#ffbe66', rimI: 0.85 + 0.35 * glowK, rimDir: [0.85, 0.34, -0.40], kicker: 6.5 * glowK, keyI: 4.5 * glowK, keyColor: '#ffdfb0', keyOff: [1.1, 0.6, 0.9], dof: 2.2 * glowK, dofRange: 2.8 }); } },

  // Shot 18: Harshal happily typing alongside the hovering AI orb, then pushing back his chair to cheer; warm holographic grid & cobalt-gold bokeh backdrop; rich warm key from orb; crisp cyan-amber dual rim; confident creative breakthrough mood; wide buoyant pull-back, 38->42mm.
  { set: 'room', dur: 6, cap: 'He knew what each app had to do. AI helped him write the code.', start(F) { const D = F.A.dev; D.root.visible = true; F.set.chair.position.z = -0.12; F.place(D, 0, -0.05, 0, 0); D.look = null; D.play('sit', { lean: 0.02, type: true, face: { smile: 0.95 } }, 0.4); }, run(F, u, t, d) { const D = F.A.dev, o = V(0.74 + Math.sin(t * 1.2) * 0.05, 1.50 + Math.sin(t * 1.7) * 0.04, 0.52); D.look = t < 1.6 ? o : null; if (t > 3.0) F.once('u', () => { D.play('cheer', { jump: false }, 0.7); }); if (t > 3) { F.set.chair.position.z = mix(-0.12, -0.88, ease((t - 3) / 0.8)); D.root.position.z = mix(-0.05, -0.28, ease((t - 3) / 0.8)); } F.set.set(F.t, 1, 1, o); D.update(d); F.heroLight(D, { rim: '#ffca78', rimI: 1.0, rimDir: [0.82, 0.36, -0.45], kicker: 5.5, keyI: 3.2, keyColor: '#ffe4bc', keyOff: [1.2, 0.8, 1.0], dof: 2.2, focusDist: 2.6, dofRange: 3.2 }); cam(F, [-1.0, 1.5, 2.2], [-0.2, 1.55, 3.0], u, [0.05, 1.15, 0], [0.05, 1.42, 0], 38, 42); } },

  // Shot 19 (Editorial Hero Portrait #4 — Arrival in the 2050 Hub): Hero in charcoal quilted puffer & crossbody sling bag walks forward onto glass bay deck as nine glowing app monoliths bloom around him, turning to wave with his signature toothy smile; luminous cosmic indigo-cyan aurora skyline backdrop; strong cyan/gold directional rim separating shoulders & fade haircut; awe-inspiring triumphant finale mood; low reveal pulling cleanly into interactive hub wide shot, 38->41mm.
  { set: 'home', chapter: 'His apps', dur: 6.5, cap: 'One app after another, to help him in his own work.', start(F) { const W = F.A.work; W.root.visible = true; W.look = null; F.set.show(0); F.set.panels.forEach(p => p.g.userData.pop = 0); F.place(W, 0, 3.8, Math.PI); W.play('walk', {}, 0); F.hubReady = true; F.camP = null; }, run(F, u, t, d) { const W = F.A.work, z = Math.max(1.0, 3.8 - t * 1.2); W.root.position.z = z; if (z <= 1.0) { F.once('w', () => W.play('wonder', {}, 0.4)); if (t > 4.4) { F.once('h', () => W.play('wave', {}, 0.4)); const q = ease((t - 4.4) / 0.8); W.root.rotation.y = Math.PI * (1 - q); } } W.update(d, 1.2); F.heroLight(W, { rim: '#67e8f9', rimI: 1.05, rimDir: [-0.72, 0.36, -0.58], kicker: 5.5 * (1 - u * 0.5), keyI: 3.4 * (1 - u * 0.5), keyColor: '#ffe0b8', keyOff: [1.4, 0.9, 1.6], dof: 0 }); F.set.show(cl((t - 1.1) / 3.0) * F.apps.length + 0.001); const por = F.cam.aspect < 0.9, q = F.cam.aspect; F.viewRaw(mv([0.6, 1.25, 6.6], por ? [0, 2.0, 8.6] : [0, 1.95, HZ(q)], ease(u)), mv([0, 1.7, -4], por ? [0, 1.95, -1.5] : [0, 1.98, -1], ease(u)), mix(38, por ? 36 : 41, ease(u))); F.camP = null; } },
];
SHOTS.at(-1).last = true;
