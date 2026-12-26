/* The boy's acting. Every action is a function that returns a pose; poses are blended, then solved onto the bones.
   Bones have no rest rotation, so all directions are in character space: x = his left, y = up, z = the way he faces. */
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), S2 = ['L', 'R'], E = new THREE.Euler(), Q = () => new THREE.Quaternion();
const sin = Math.sin, cos = Math.cos, PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const q1 = Q(), q2 = Q(), q3 = Q(), v1 = V(), v2 = V(), v3 = V(), m1 = new THREE.Matrix4();

const base = () => ({ hip: V(), hipR: V(), spine: V(), chest: V(), neck: V(), head: V(), upL: V(.16, -1, .02), upR: V(-.16, -1, .02), foL: V(.06, -1, .22), foR: V(-.06, -1, .22), haL: V(), haR: V(), ftL: V(.0, 0, 0), ftR: V(.0, 0, 0), piL: 0, piR: 0, curl: .35, smile: .3, open: 0, browup: 0, sad: 0, browdown: 0, spread: .0 });

export class Actor {
  constructor(boy) {
    Object.assign(this, boy); this.pose = base(); this.t = Math.random() * 9; this.phase = 0; this.mode = 'idle'; this.prev = null; this.mix = 1; this.mt = 0; this.look = null; this.lookQ = V(); this.args = {};
    const J = {}; for (const k in this.B) J[k] = this.B[k].userData.joint; this.J = J;
    this.len = {}; for (const s of S2) { this.len['u' + s] = J['uleg' + s].distanceTo(J['lleg' + s]); this.len['l' + s] = J['lleg' + s].distanceTo(J['foot' + s]); }
    this.leg = this.len.uL + this.len.lL; this.dir = {}; for (const s of S2) { this.dir['u' + s] = J['larm' + s].clone().sub(J['uarm' + s]).normalize(); this.dir['f' + s] = J['hand' + s].clone().sub(J['larm' + s]).normalize(); }
    this.blinkAt = 2; this.wide = 1;
  }
  play(mode, args = {}, blend = .28) { if (mode === this.mode && !args.restart) { Object.assign(this.args, args); return this; } this.from = this.clonePose(this.pose); this.mode = mode; this.args = args; this.mix = blend > 0 ? 0 : 1; this.blend = blend; this.mt = 0; return this; }
  clonePose(p) { const o = {}; for (const k in p) o[k] = p[k].isVector3 ? p[k].clone() : p[k]; return o; }
  target() {
    const p = base(), t = this.t, m = this.mt, a = this.args, L = this.leg, w = this.J.footL.x; const narrow = w * .42; p.ftL.x = -narrow; p.ftR.x = narrow;
    const breathe = sin(t * 1.9); p.chest.x = breathe * .012; p.hip.y = breathe * .002; p.head.y = sin(t * .7) * .05;
    const gait = (run) => {
      const ph = this.phase * 2 * PI, st = run ? L * .62 : L * .40, lift = run ? L * .42 : L * .14; p.ftL.x = -w * (run ? .80 : .62); p.ftR.x = w * (run ? .80 : .62);
      for (const [s, o] of [['L', 0], ['R', PI]]) {
        const c = ((ph + o) / (2 * PI)) % 1, stance = run ? .38 : .58, f = p['ft' + s];
        if (c < stance) { const u = c / stance; f.z = st * (1 - 2 * u) * (run ? .85 : 1); p['pi' + s] = run ? (u > .55 ? (u - .55) * 1.6 : 0) : (u < .15 ? -.35 * (1 - u / .15) : u > .7 ? (u - .7) * 1.7 : 0); if (u > .6) f.y = (u - .6) * L * .10; }
        else { const u = (c - stance) / (1 - stance), e = ease(u); f.z = st * (-1 + 2 * e) * (run ? .95 : 1); f.y = sin(u * PI) * lift * (run ? 1.05 - .5 * u : 1) + (1 - u) * L * .04; p['pi' + s] = run ? 1.05 * (1 - u) - .25 * u : .5 * (1 - u) - .3 * u; }
        const sw = sin(ph + o + PI + (run ? .1 : .25)); const g = s === 'L' ? 1 : -1;
        if (run) { p['up' + s].set(g * (.30 + .06 * sw), -1 + .25 * Math.abs(sw), sw * .85 - .12); p['fo' + s].set(-g * .22, .10 + .55 * sw, .9); }
        else { p['up' + s].set(g * .17, -1, sw * .42); p['fo' + s].set(g * .03, -1, sw * .42 + .32); }
      }
      p.hip.y = run ? L * (-.075 + .055 * cos(2 * ph - .5)) : L * (-.022 + .014 * cos(2 * ph)); p.hipR.y = sin(ph) * (run ? .16 : .08); p.hipR.x = run ? .16 : .03; p.spine.x = run ? .06 : .01; p.chest.y = -sin(ph) * (run ? .30 : .13); p.hipR.z = cos(ph) * .035; p.neck.x = run ? -.10 : 0; p.head.y = sin(ph) * .05; p.head.x = run ? -.06 : 0; p.curl = run ? .85 : .4;
    };
    switch (this.mode) {
      case 'walk': gait(false); break;
      case 'run': gait(true); p.smile = .8; p.open = .12; break;
      case 'idle': p.hipR.z = sin(t * .55) * .03; p.hip.x = sin(t * .55) * .012; p.upL.x = .19; p.upR.x = -.19; p.smile = a.smile ?? .55; break;
      case 'hips': p.upL.set(.62, -.8, -.22); p.foL.set(-.72, -.45, .42); p.upR.set(-.62, -.8, -.22); p.foR.set(.72, -.45, .42); p.curl = .7; p.smile = .8; p.chest.x = -.05; break;
      case 'wonder': p.head.x = -.20; p.neck.x = -.10; p.browup = .8; p.open = .12; p.smile = .6; p.chest.x = -.06; break;
      case 'wave': p.upR.set(-.85, .35, .15); p.foR.set(-.15 + .32 * sin(t * 7), 1, .12); p.curl = .05; p.smile = 1; p.open = .1; p.head.z = .06; break;
      case 'point': p.upR.set(-.45, .15, .85); p.foR.set(-.25, .25, 1); p.curl = .2; p.smile = .8; break;
      case 'sit': { p.hip.set(0, (a.seat ?? .48) - this.J.hips.y + .08, -.03); p.hipR.x = a.lean ?? .06; p.ftL.set(-w * .3, 0, L * .50); p.ftR.set(w * .3, 0, L * .50);
        const k = a.type ? sin(t * 11) * .022 : 0; p.upL.set(.24, -.72, .65); p.foL.set(-.18, -.08 + k, .98); p.upR.set(-.24, -.72, .65); p.foR.set(.18, -.08 - k, .98); p.curl = .35; p.head.x = .10; p.smile = 0; break; }
      case 'despair': { p.hip.set(0, (a.seat ?? .48) - this.J.hips.y + .08, -.03); p.hipR.x = .20; p.spine.x = .18; p.chest.x = .20 + breathe * .025; p.ftL.set(-w * .3, 0, L * .50); p.ftR.set(w * .3, 0, L * .50);
        p.upL.set(.34, -.32, .88); p.foL.set(-.36, 1, -.10); p.upR.set(-.34, -.32, .88); p.foR.set(.36, 1, -.10); p.haL.set(-.5, 0, 0); p.haR.set(-.5, 0, 0); p.neck.x = .20; p.head.x = .28; p.head.y = sin(t * 1.3) * .09; p.curl = .35; p.sad = 1; p.smile = 0; p.blinkHold = .75; break; }
      case 'cheer': { const j = a.jump === false ? 0 : Math.max(0, sin(m * 5.2)); p.hip.y = j * L * .30 - (1 - j) * L * .035; p.ftL.y = p.ftR.y = j * L * .30; p.ftL.z = -j * .06; p.ftR.z = -j * .10; p.piL = p.piR = j * .7; p.upL.set(.42, 1, .10); p.foL.set(.10, 1, .05 + .1 * sin(m * 9)); p.upR.set(-.42, 1, .10); p.foR.set(-.10, 1, .05 - .1 * sin(m * 9)); p.curl = .75; p.smile = 1; p.open = .35; p.browup = .5; p.head.x = -.18; break; }
      case 'throw': { const u = clamp(m / .55), e = ease(u); p.upR.set(-.35, -1 + 2.1 * e, .25); p.foR.set(-.05, -.2 + 1.3 * e, .5 * (1 - e)); p.upL.set(.45, -.6 + 1.2 * e, .1); p.foL.set(.2, 1, .2); p.hip.y = -L * .05 * sin(u * PI); p.head.x = -.35 * e; p.neck.x = -.12 * e; p.smile = 1; p.open = .35; p.browup = .5; p.curl = .1; break; }
      case 'crouch': { const e = ease(m / (a.d ?? .22)); p.hip.y = -L * .26 * e; p.hipR.x = .42 * e; p.spine.x = .12 * e; p.upL.set(.25, -.9, -.75 * e); p.foL.set(.05, -1, -.35 * e + .1); p.upR.set(-.25, -.9, -.75 * e); p.foR.set(-.05, -1, -.35 * e + .1); p.head.x = -.45 * e; p.smile = .7; p.browdown = .2; break; }
      case 'air': { const u = clamp(m / (a.d ?? .7)); const k = sin(u * PI); p.hip.y = 0; p.hipR.x = -.08 + .10 * u; p.ftL.set(-w * .5, L * .30 * k + .02, -L * .18); p.ftR.set(w * .5, L * .55 * k + .02, L * .14); p.piL = .9 * k; p.piR = .35 * k; const r = ease(u * 2.6);
        p.upL.set(.75, -.35 + .5 * k, -.15); p.foL.set(.45, .2, .35); if (a.tap !== false) { p.upR.set(-.16, -.6 + 1.6 * r, .35 + .55 * r); p.foR.set(-.02, .4 + .6 * r, .75); p.curl = .12; } else { p.upR.set(-.75, -.35 + .5 * k, -.15); p.foR.set(-.45, .2, .35); }
        p.head.x = -.30; p.chest.y = .22 * r; p.smile = 1; p.open = .3; p.browup = .6; break; }
      case 'land': { const u = clamp(m / .38), k = sin(Math.pow(u, .6) * PI); p.hip.y = -L * .22 * k; p.hipR.x = .34 * k; p.upL.set(.55, -.8, .25 * k); p.upR.set(-.55, -.8, .25 * k); p.foL.set(.15, -.7, .5); p.foR.set(-.15, -.7, .5); p.smile = .9; break; }
      case 'tapfront': { const u = clamp(m / .5), r = ease(u * 2); p.upR.set(-.20, -.35 + .55 * r, .95); p.foR.set(.02, .25, 1); p.curl = .15; p.chest.y = .2 * r; p.smile = .9; p.head.x = -.05; break; }
    }
    if (a.face) Object.assign(p, a.face);
    return p;
  }
  update(dt, speed = 0) {
    this.t += dt; this.mt += dt; const run = this.mode === 'run', walk = this.mode === 'walk';
    if (run || walk) this.phase += dt * (speed || (run ? 3 : 1.2)) / (this.leg * (run ? 2.9 : 1.38));
    const p = this.target(); if (this.mix < 1) { this.mix = Math.min(1, this.mix + dt / this.blend); const e = ease(this.mix); for (const k in p) if (k in this.from) p[k] = p[k].isVector3 ? this.from[k].clone().lerp(p[k], e) : this.from[k] + (p[k] - this.from[k]) * e; }
    this.pose = p; this.apply(p, dt);
  }
  rot(b, v) { this.B[b].quaternion.setFromEuler(E.set(v.x, v.y, v.z, 'YXZ')); }
  apply(p, dt) {
    const B = this.B, J = this.J; B.hips.position.copy(J.hips).add(p.hip); this.rot('hips', p.hipR);
    v1.copy(p.spine).multiplyScalar(.5); this.rot('spine1', v1); this.rot('spine2', v1); this.rot('chest', p.chest); 
    // eyes and head follow something he looks at
    let ly = 0, lx = 0; if (this.look) { this.root.worldToLocal(v1.copy(this.look)); v1.sub(v2.copy(J.head).add(p.hip)); ly = clamp(Math.atan2(v1.x, v1.z) - p.hipR.y - p.chest.y, -1.25, 1.25); lx = clamp(-Math.atan2(v1.y - .05, Math.hypot(v1.x, v1.z)) - p.hipR.x * .7, -.75, .6); }
    const kk = dt ? 1 - Math.exp(-dt * 7) : 1; this.lookQ.x += (lx - this.lookQ.x) * kk; this.lookQ.y += (ly - this.lookQ.y) * kk;
    v1.set(p.neck.x + this.lookQ.x * .35, p.neck.y + this.lookQ.y * .35, p.neck.z); this.rot('neck', v1); v1.set(p.head.x * (this.look ? .3 : 1) + this.lookQ.x * .5, p.head.y + this.lookQ.y * .45, p.head.z); this.rot('head', v1);
    const dart = Math.floor(this.t * .9) % 5 === 0 ? .10 : 0; v1.set(this.lookQ.x * .25, this.lookQ.y * .3 + dart * sin(this.t * 3.1 | 0), 0); this.rot('eyeL', v1); this.rot('eyeR', v1);
    // torso orientation in character space
    q1.copy(B.hips.quaternion).multiply(B.spine1.quaternion).multiply(B.spine2.quaternion).multiply(B.chest.quaternion);
    for (const s of S2) {
      const up = v1.copy(p['up' + s]); if (up.lengthSq() < 1e-6) up.set(0, -1, 0); else up.normalize(); const raise = clamp(up.y * .5 + .35, 0, 1), g = s === 'L' ? 1 : -1; E.set(0, 0, g * raise * .38); B['clav' + s].quaternion.setFromEuler(E);
      q2.setFromUnitVectors(this.dir['u' + s], q3.copy(B['clav' + s].quaternion).invert() && v2.copy(up).applyQuaternion(q3)); B['uarm' + s].quaternion.copy(q2);
      // forearm: direction in chest space, brought into the upper arm's frame
      q3.copy(B['clav' + s].quaternion).multiply(q2).invert(); v2.copy(p['fo' + s]); if (v2.lengthSq() < 1e-6) v2.set(0, -1, 0); else v2.normalize(); v2.applyQuaternion(q3); B['larm' + s].quaternion.setFromUnitVectors(this.dir['f' + s], v2); this.rot('hand' + s, p['ha' + s]);
      for (let k = 1; k <= 5; k++) for (const h of ['a', 'b']) { const c = p.curl * (k === 1 ? .35 : h === 'a' ? .9 : 1.5); B[`f${k}${h}${s}`].quaternion.setFromAxisAngle(v3.set(k === 1 ? .3 : 0, k === 1 ? -g * .6 : 0, -g).normalize(), c); }
      // leg: two-bone reach to the foot target
      const foot = v1.copy(J['foot' + s]).add(p['ft' + s]); const pi = p['pi' + s]; foot.y += Math.max(0, pi) * .07; foot.z += Math.max(0, pi) * .02;
      const hj = v2.copy(J['uleg' + s]).sub(J.hips).applyQuaternion(B.hips.quaternion).add(B.hips.position); const d = foot.sub(hj); const a = this.len['u' + s], b = this.len['l' + s]; let L = Math.max(1e-4, d.length()); const mx = (a + b) * .999; if (L > mx) { d.multiplyScalar(mx / L); L = mx; }
      const ca = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), al = Math.acos(ca); const f = v3.set(g * .10, 0, 1).addScaledVector(d, -(d.z + d.x * g * .10) / (L * L)); if (f.lengthSq() < 1e-6) f.set(0, 0, 1); else f.normalize();
      const knee = d.clone().normalize().multiplyScalar(cos(al) * a).addScaledVector(f, sin(al) * a); const shin = d.clone().sub(knee);
      const ru = J['lleg' + s].clone().sub(J['uleg' + s]).normalize(), rl = J['foot' + s].clone().sub(J['lleg' + s]).normalize(); const hq = q2.copy(B.hips.quaternion).invert();
      if (knee.lengthSq() < 1e-6) knee.set(0, -1, 0); if (shin.lengthSq() < 1e-6) shin.set(0, -1, 0);
      const uq = B['uleg' + s].quaternion.setFromUnitVectors(ru, knee.normalize().applyQuaternion(hq)); const tot = q3.copy(B.hips.quaternion).multiply(uq); B['lleg' + s].quaternion.setFromUnitVectors(rl, shin.normalize().applyQuaternion(tot.clone().invert()));
      const all = tot.multiply(B['lleg' + s].quaternion); B['foot' + s].quaternion.copy(all.invert()).multiply(q2.setFromEuler(E.set(pi, g * .06, 0))); E.set(-Math.max(0, pi) * .7, 0, 0); B['toe' + s].quaternion.setFromEuler(E);
    }
    // face
    let bl = 0; if (this.t > this.blinkAt) { const u = (this.t - this.blinkAt) / .16; bl = u < 1 ? sin(u * PI) : 0; if (u >= 1) this.blinkAt = this.t + 1.6 + Math.random() * 3; } bl = Math.max(bl, p.blinkHold || 0, p.smile * .10);
    this.face('blink', bl); for (const k of ['smile', 'open', 'browup', 'sad', 'browdown']) this.face(k, p[k]);
  }
  handWorld(s = 'R', out = V()) { return this.B['f3b' + s].getWorldPosition(out); }
}
