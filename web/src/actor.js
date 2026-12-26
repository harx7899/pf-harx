/* Natural full-frame-rate human acting & locomotion.
   All poses run continuously at full display refresh rate (zero stepping).
   Walk & run cycles are mathematically stride-locked to ground speed so planted stance feet never slide.
   Original procedural biomechanics inspired by standard human gait curves (heel-strike -> flat -> toe-off,
   pelvic obliquity & yaw, thoracic counter-rotation, clavicle lead, relaxed arm lag, head stabilization,
   alternating idle weight shift, breathing, blinking with occasional double-blinks, and eye saccades).
   Bones have no rest rotation, so directions are in character space: x = his left, y = up, z = facing. */
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const S2 = ['L', 'R'];
const E = new THREE.Euler();
const Q = () => new THREE.Quaternion();
const sin = Math.sin, cos = Math.cos, PI = Math.PI;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const smoother = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const q1 = Q(), q2 = Q(), q3 = Q(), v1 = V(), v2 = V(), v3 = V();

const base = () => ({
  hip: V(), hipR: V(), spine: V(), chest: V(), neck: V(), head: V(),
  upL: V(0.16, -1, 0.04), upR: V(-0.16, -1, 0.04),
  foL: V(0.05, -1, 0.24), foR: V(-0.05, -1, 0.24),
  haL: V(), haR: V(),
  ftL: V(0, 0, 0), ftR: V(0, 0, 0),
  piL: 0, piR: 0,
  toL: 0, toR: 0,
  curl: 0.30, smile: 0.35, open: 0, browup: 0, sad: 0, browdown: 0, blinkHold: 0,
});

export class Actor {
  constructor(boy) {
    Object.assign(this, boy);
    this.pose = base();
    this.t = Math.random() * 9;
    this.phase = 0;
    this.mode = 'idle';
    this.from = null;
    this.mix = 1;
    this.blend = 0.3;
    this.mt = 0;
    this.look = null;
    this.lookQ = V();
    this.args = {};
    const J = {};
    for (const k in this.B) J[k] = this.B[k].userData.joint;
    this.J = J;
    this.len = {};
    for (const s of S2) {
      this.len['u' + s] = J['uleg' + s].distanceTo(J['lleg' + s]);
      this.len['l' + s] = J['lleg' + s].distanceTo(J['foot' + s]);
    }
    this.leg = this.len.uL + this.len.lL;
    this.dir = {};
    for (const s of S2) {
      this.dir['u' + s] = J['larm' + s].clone().sub(J['uarm' + s]).normalize();
      this.dir['f' + s] = J['hand' + s].clone().sub(J['larm' + s]).normalize();
    }
    // Natural blink & eye saccade state
    this.blinkAt = 1.6 + Math.random() * 2.8;
    this.doubleBlink = false;
    this.saccAt = 0.8 + Math.random() * 1.4;
    this.saccX = 0; this.saccY = 0;
    this.curSaccX = 0; this.curSaccY = 0;
  }

  play(mode, args = {}, blend = 0.32) {
    if (mode === this.mode && !args.restart) {
      Object.assign(this.args, args);
      return this;
    }
    this.from = this.clonePose(this.pose);
    this.mode = mode;
    this.args = args;
    this.mix = blend > 0 ? 0 : 1;
    this.blend = blend;
    this.mt = 0;
    return this;
  }

  clonePose(p) {
    const o = {};
    for (const k in p) o[k] = p[k].isVector3 ? p[k].clone() : p[k];
    return o;
  }

  target() {
    const p = base();
    const t = this.t, m = this.mt, a = this.args, L = this.leg, w = Math.abs(this.J.footL.x);
    const breathe = sin(t * 1.75);
    const breathe2 = sin(t * 1.75 - 0.55);

    // Subtle living torso breathing
    p.chest.x = breathe * 0.014;
    p.spine.x = breathe2 * 0.006;
    p.hip.y = breathe * 0.0025;
    p.ftL.x = -w * 0.32;
    p.ftR.x = w * 0.32;

    // Stride-locked biomechanical walk & run (exact stance-foot lock = zero foot sliding!)
    const gait = (run) => {
      const ph = this.phase * 2 * PI;
      const stance = run ? 0.36 : 0.60;
      const st = run ? L * 0.46 : L * 0.34;      // half-stride travel on ground
      const lift = run ? L * 0.36 : L * 0.135;   // swing foot clearance height
      const stanceW = run ? 0.72 : 0.56;
      p.ftL.x = -w * stanceW;
      p.ftR.x = w * stanceW;

      for (const [s, o] of [['L', 0], ['R', PI]]) {
        const c = (((ph + o) / (2 * PI)) % 1 + 1) % 1;
        const f = p['ft' + s];
        const g = s === 'L' ? 1 : -1;
        if (c < stance) {
          // Stance phase: foot translates linearly backward matching world ground speed -> 0 slide!
          const u = c / stance;
          f.z = st * (1 - 2 * u);
          if (run) {
            // Mid-foot/forefoot landing -> smooth spring compression -> explosive toe-off
            f.y = u > 0.72 ? Math.pow((u - 0.72) / 0.28, 1.5) * L * 0.065 : 0;
            p['pi' + s] = u < 0.22 ? -0.14 * (1 - u / 0.22) : u > 0.62 ? Math.pow((u - 0.62) / 0.38, 1.25) * 0.72 : 0;
            p['to' + s] = u > 0.66 ? Math.sin(((u - 0.66) / 0.34) * PI * 0.7) * 0.65 : 0;
          } else {
            // Natural walking rockers: heel-strike -> foot-flat -> heel-off -> toe-off
            p['pi' + s] = u < 0.16 ? -0.32 * (1 - ease(u / 0.16)) : u > 0.66 ? ease((u - 0.66) / 0.34) * 0.58 : 0;
            p['to' + s] = u > 0.68 ? ease((u - 0.68) / 0.32) * 0.55 : 0;
            f.y = u > 0.72 ? Math.pow((u - 0.72) / 0.28, 1.4) * L * 0.055 : 0;
          }
        } else {
          // Swing phase: smooth arc forward with natural knee tuck & dorsiflexion clearance
          const u = (c - stance) / (1 - stance);
          const e = smoother(u);
          f.z = st * (-1 + 2 * e);
          const liftArc = sin(Math.pow(u, 0.85) * PI);
          f.y = liftArc * lift + (1 - u) * (run ? L * 0.04 : L * 0.025);
          p['pi' + s] = run
            ? 0.68 * (1 - ease(u * 1.4)) - 0.22 * ease((u - 0.55) / 0.45)
            : 0.45 * (1 - ease(u * 1.6)) - 0.26 * ease((u - 0.6) / 0.4);
          p['to' + s] = (1 - ease(u * 2.2)) * 0.4;
        }

        // Relaxed counter-swing arms with natural forearm elbow lag
        const sw = sin(ph + o + PI + (run ? 0.08 : 0.14));
        const swLag = sin(ph + o + PI - (run ? 0.48 : 0.55));
        if (run) {
          p['up' + s].set(g * (0.20 + 0.05 * sw), -1 + 0.22 * Math.abs(sw), sw * 0.78 - 0.08);
          p['fo' + s].set(-g * 0.22, -0.05 + 0.48 * swLag, 0.92);
          p['ha' + s].set(0.08 * swLag, 0, -g * 0.06);
        } else {
          p['up' + s].set(g * (0.14 + 0.02 * sw), -1, sw * 0.36);
          p['fo' + s].set(g * 0.04, -1, swLag * 0.38 + 0.34);
          p['ha' + s].set(-0.08 * swLag, 0, 0);
        }
      }

      // Pelvis: realistic double-frequency vertical bob, hip sway, obliquity (drop toward swing leg), and yaw
      const bob = cos(2 * ph - (run ? 0.45 : 0.2));
      p.hip.y = run ? L * (-0.068 + 0.052 * bob) : L * (-0.020 + 0.015 * bob);
      p.hip.x = sin(ph) * (run ? L * 0.016 : L * 0.024);
      p.hipR.y = sin(ph) * (run ? 0.15 : 0.085);          // yaw forward with lead leg
      p.hipR.z = -sin(ph) * (run ? 0.055 : 0.042);        // obliquity drops over swing leg
      p.hipR.x = run ? 0.15 + 0.02 * bob : 0.035;         // athletic lean

      // Thoracic counter-rotation cancels pelvis yaw cleanly
      p.spine.y = -sin(ph) * (run ? 0.12 : 0.07);
      p.spine.x = run ? 0.06 : 0.012;
      p.chest.y = -sin(ph) * (run ? 0.22 : 0.115);
      p.chest.z = sin(ph) * (run ? 0.042 : 0.030);
      // Head stabilization keeps gaze smooth & focused forward
      p.neck.y = sin(ph) * (run ? 0.10 : 0.055);
      p.neck.x = run ? -0.09 : -0.015;
      p.head.y = sin(ph) * (run ? 0.08 : 0.045);
      p.head.x = run ? -0.06 : -0.01;
      p.curl = run ? 0.78 : 0.34;
    };

    switch (this.mode) {
      case 'walk': gait(false); break;
      case 'run': gait(true); p.smile = 0.78; p.open = 0.03; break;
      case 'idle': {
        // Living natural idle: slow alternating weight shift between L and R hip, counter-balanced shoulders
        const ws = sin(t * 0.72);
        const wsSlow = sin(t * 0.31 + 1.1);
        p.hip.x = ws * 0.024;
        p.hip.y = -Math.abs(ws) * 0.008 + breathe * 0.0025;
        p.hipR.z = -ws * 0.052;
        p.hipR.y = wsSlow * 0.045;
        p.spine.z = ws * 0.028;
        p.chest.z = ws * 0.020;
        p.chest.y = -wsSlow * 0.032;
        p.ftL.z = ws * 0.018;
        p.ftR.z = -ws * 0.018;
        p.upL.set(0.16 + 0.02 * breathe, -1, 0.04 + 0.02 * ws);
        p.upR.set(-0.16 - 0.02 * breathe, -1, 0.04 - 0.02 * ws);
        p.foL.set(0.05, -1, 0.24 + 0.02 * breathe2);
        p.foR.set(-0.05, -1, 0.24 + 0.02 * breathe2);
        p.head.y = sin(t * 0.48) * 0.065;
        p.head.x = sin(t * 0.37) * 0.032;
        p.head.z = ws * 0.022;
        p.smile = a.smile ?? 0.55;
        break;
      }
      case 'hips': {
        const ws = sin(t * 0.65);
        p.hip.x = ws * 0.018;
        p.hipR.z = -ws * 0.04;
        p.chest.z = ws * 0.03;
        p.chest.x = -0.05 + breathe * 0.015;
        p.upL.set(0.60, -0.78, -0.20); p.foL.set(-0.72, -0.46, 0.40);
        p.upR.set(-0.60, -0.78, -0.20); p.foR.set(0.72, -0.46, 0.40);
        p.curl = 0.65; p.smile = a.smile ?? 0.85;
        p.head.y = sin(t * 0.45) * 0.055;
        break;
      }
      case 'wonder': {
        p.head.x = -0.18 + sin(t * 0.8) * 0.03;
        p.neck.x = -0.09;
        p.chest.x = -0.05 + breathe * 0.016;
        p.upL.set(0.18, -1, 0.06); p.upR.set(-0.18, -1, 0.06);
        p.foL.set(0.06, -1, 0.26); p.foR.set(-0.06, -1, 0.26);
        p.browup = 0.72; p.open = 0.08; p.smile = 0.55;
        break;
      }
      case 'wave': {
        const wv = sin(t * 6.8);
        const wvLag = sin(t * 6.8 - 0.5);
        p.hip.x = 0.018;
        p.hipR.z = -0.035;
        p.chest.z = 0.04;
        p.chest.y = -0.08;
        p.upR.set(-0.84, 0.36 + 0.04 * wv, 0.16);
        p.foR.set(-0.14 + 0.32 * wv, 1.0, 0.12);
        p.haR.set(0, 0, -0.18 * wvLag);
        p.curl = 0.06; p.smile = 1.0; p.open = 0.05; p.head.z = 0.06;
        break;
      }
      case 'point': {
        p.chest.y = -0.12;
        p.upR.set(-0.42, 0.16, 0.86);
        p.foR.set(-0.22, 0.24, 1.0);
        p.curl = 0.18; p.smile = 0.85;
        break;
      }
      case 'sit': {
        p.hip.set(0, (a.seat ?? 0.48) - this.J.hips.y + 0.08, -0.03);
        p.hipR.x = a.lean ?? 0.06;
        p.spine.x = 0.02 + breathe * 0.008;
        p.ftL.set(-w * 0.30, 0, L * 0.50);
        p.ftR.set(w * 0.30, 0, L * 0.50);
        const kL = a.type ? (sin(t * 10.5) * 0.022 + sin(t * 17.3) * 0.008) : 0;
        const kR = a.type ? (sin(t * 12.1 + 1.8) * 0.022 + sin(t * 15.7) * 0.008) : 0;
        p.upL.set(0.20, -0.76, 0.62); p.foL.set(-0.20, -0.04 + kL, 0.98); p.haL.set(a.type ? sin(t * 13) * 0.08 : 0, 0, 0);
        p.upR.set(-0.20, -0.76, 0.62); p.foR.set(0.20, -0.04 - kR, 0.98); p.haR.set(a.type ? -sin(t * 11) * 0.08 : 0, 0, 0);
        p.curl = a.type ? 0.28 + 0.08 * sin(t * 14) : 0.32;
        p.head.x = 0.10 + sin(t * 0.9) * 0.02;
        p.smile = 0.0;
        break;
      }
      case 'despair': {
        const sigh = sin(t * 1.15);
        p.hip.set(0, (a.seat ?? 0.48) - this.J.hips.y + 0.08, -0.03);
        p.hipR.x = 0.20;
        p.spine.x = 0.18 + sigh * 0.02;
        p.chest.x = 0.22 + sigh * 0.032;
        p.ftL.set(-w * 0.30, 0, L * 0.50);
        p.ftR.set(w * 0.30, 0, L * 0.50);
        p.upL.set(0.36, -0.30, 0.88); p.foL.set(-0.34, 1.0, -0.08);
        p.upR.set(-0.36, -0.30, 0.88); p.foR.set(0.34, 1.0, -0.08);
        p.haL.set(-0.48, 0, 0); p.haR.set(-0.48, 0, 0);
        p.neck.x = 0.18; p.head.x = 0.26 + sigh * 0.025; p.head.y = sin(t * 1.05) * 0.11;
        p.curl = 0.35; p.sad = 1; p.smile = 0; p.blinkHold = 0.72;
        break;
      }
      case 'cheer': {
        const j = a.jump === false ? 0 : Math.pow(Math.max(0, sin(m * 5.2)), 0.85);
        const squash = a.jump === false ? 0 : (1 - j) * L * 0.04;
        p.hip.y = j * L * 0.28 - squash;
        p.ftL.y = p.ftR.y = j * L * 0.28;
        p.ftL.z = -j * 0.05; p.ftR.z = -j * 0.09;
        p.piL = p.piR = j * 0.65;
        p.toL = p.toR = j * 0.4;
        p.upL.set(0.40, 1.0, 0.10); p.foL.set(0.10, 1.0, 0.05 + 0.12 * sin(m * 9.0));
        p.upR.set(-0.40, 1.0, 0.10); p.foR.set(-0.10, 1.0, 0.05 - 0.12 * sin(m * 9.0));
        p.curl = 0.70; p.smile = 1.0; p.open = 0.18; p.browup = 0.45; p.head.x = -0.16;
        break;
      }
      case 'throw': {
        // Anticipation dip (0..0.16s) -> explosive upward release -> smooth follow-through
        const ant = clamp(m / 0.16);
        const rel = ease((m - 0.14) / 0.40);
        p.hip.y = -L * 0.075 * sin(ant * PI) * (1 - rel * 0.5);
        p.hipR.x = 0.16 * sin(ant * PI) * (1 - rel);
        p.upR.set(-0.32, -1.0 + 2.15 * rel, 0.22);
        p.foR.set(-0.04, -0.25 + 1.35 * rel, 0.55 * (1 - rel));
        p.upL.set(0.44, -0.65 + 1.25 * rel, 0.10);
        p.foL.set(0.18, 1.0, 0.20);
        p.head.x = -0.34 * rel; p.neck.x = -0.12 * rel;
        p.smile = 1.0; p.open = 0.16; p.browup = 0.45; p.curl = 0.08;
        break;
      }
      case 'crouch': {
        const e = smoother(m / (a.d ?? 0.22));
        p.hip.y = -L * 0.26 * e;
        p.hipR.x = 0.42 * e;
        p.spine.x = 0.12 * e;
        p.upL.set(0.24, -0.88, -0.78 * e); p.foL.set(0.05, -0.95, -0.35 * e + 0.12);
        p.upR.set(-0.24, -0.88, -0.78 * e); p.foR.set(-0.05, -0.95, -0.35 * e + 0.12);
        p.head.x = -0.44 * e;
        p.smile = 0.72; p.browdown = 0.18;
        break;
      }
      case 'air': {
        const u = clamp(m / (a.d ?? 0.74));
        const k = sin(u * PI);
        p.hip.y = 0;
        p.hipR.x = -0.10 + 0.16 * u;
        p.ftL.set(-w * 0.5, L * 0.30 * k + 0.02, -L * 0.18);
        p.ftR.set(w * 0.5, L * 0.54 * k + 0.02, L * 0.14);
        p.piL = 0.85 * k; p.piR = 0.35 * k;
        p.toL = 0.5 * k; p.toR = 0.3 * k;
        const r = ease(u * 2.5);
        p.upL.set(0.72, -0.35 + 0.52 * k, -0.14);
        p.foL.set(0.42, 0.20, 0.36);
        if (a.tap !== false) {
          p.upR.set(-0.16, -0.58 + 1.60 * r, 0.34 + 0.56 * r);
          p.foR.set(-0.02, 0.42 + 0.58 * r, 0.75);
          p.curl = 0.12;
        } else {
          p.upR.set(-0.72, -0.35 + 0.52 * k, -0.14);
          p.foR.set(-0.42, 0.20, 0.36);
        }
        p.head.x = -0.28; p.chest.y = 0.22 * r;
        p.smile = 1.0; p.open = 0.14; p.browup = 0.52;
        break;
      }
      case 'land': {
        const u = clamp(m / 0.40);
        const k = sin(Math.pow(u, 0.52) * PI);
        p.hip.y = -L * 0.23 * k;
        p.hipR.x = 0.34 * k;
        p.spine.x = 0.08 * k;
        p.upL.set(0.55, -0.78, 0.26 * k); p.upR.set(-0.55, -0.78, 0.26 * k);
        p.foL.set(0.15, -0.72, 0.50); p.foR.set(-0.15, -0.72, 0.50);
        p.smile = 0.9;
        break;
      }
      case 'tapfront': {
        const u = clamp(m / 0.5);
        const r = ease(u * 2);
        p.upR.set(-0.20, -0.35 + 0.55 * r, 0.95);
        p.foR.set(0.02, 0.25, 1.0);
        p.curl = 0.15; p.chest.y = 0.2 * r; p.smile = 0.9; p.head.x = -0.05;
        break;
      }
    }
    if (a.face) Object.assign(p, a.face);
    return p;
  }

  update(dt, speed = 0) {
    this.t += dt;
    this.mt += dt;
    const run = this.mode === 'run', walk = this.mode === 'walk';
    // Exact mathematical stance-foot velocity matching -> ZERO foot sliding at any speed!
    if (run || walk) {
      const sp = speed || (run ? 3.2 : 1.2);
      const strideGround = this.leg * (run ? 2 * 0.46 / 0.36 : 2 * 0.34 / 0.60);
      this.phase += dt * sp / Math.max(strideGround, 0.1);
    }
    const p = this.target();
    if (this.mix < 1) {
      this.mix = Math.min(1, this.mix + dt / Math.max(this.blend, 1e-4));
      const e = smoother(this.mix);
      for (const k in p) {
        if (k in this.from) {
          p[k] = p[k].isVector3 ? this.from[k].clone().lerp(p[k], e) : this.from[k] + (p[k] - this.from[k]) * e;
        }
      }
    }
    this.pose = p;
    this.apply(p, dt);
  }

  rot(b, v) { this.B[b].quaternion.setFromEuler(E.set(v.x, v.y, v.z, 'YXZ')); }

  apply(p, dt) {
    const B = this.B, J = this.J;
    B.hips.position.copy(J.hips).add(p.hip);
    this.rot('hips', p.hipR);
    v1.copy(p.spine).multiplyScalar(0.5);
    this.rot('spine1', v1);
    this.rot('spine2', v1);
    this.rot('chest', p.chest);

    // Smooth head & eye tracking
    let ly = 0, lx = 0;
    if (this.look) {
      this.root.worldToLocal(v1.copy(this.look));
      v1.sub(v2.copy(J.head).add(p.hip));
      ly = clamp(Math.atan2(v1.x, v1.z) - p.hipR.y - p.chest.y, -1.25, 1.25);
      lx = clamp(-Math.atan2(v1.y - 0.05, Math.hypot(v1.x, v1.z)) - p.hipR.x * 0.7, -0.75, 0.6);
    }
    const kk = dt ? 1 - Math.exp(-dt * 6.5) : 1;
    this.lookQ.x += (lx - this.lookQ.x) * kk;
    this.lookQ.y += (ly - this.lookQ.y) * kk;

    v1.set(p.neck.x + this.lookQ.x * 0.35, p.neck.y + this.lookQ.y * 0.35, p.neck.z);
    this.rot('neck', v1);
    v1.set(p.head.x * (this.look ? 0.3 : 1) + this.lookQ.x * 0.5, p.head.y + this.lookQ.y * 0.45, p.head.z);
    this.rot('head', v1);

    // Subtle natural eye saccades
    if (this.t > this.saccAt) {
      this.saccX = (Math.random() - 0.5) * 0.045;
      this.saccY = (Math.random() - 0.5) * 0.070;
      this.saccAt = this.t + 0.9 + Math.random() * 1.9;
    }
    const sk = dt ? 1 - Math.exp(-dt * 24) : 1;
    this.curSaccX += (this.saccX - this.curSaccX) * sk;
    this.curSaccY += (this.saccY - this.curSaccY) * sk;
    v1.set(this.lookQ.x * 0.28 + this.curSaccX, this.lookQ.y * 0.34 + this.curSaccY, 0);
    this.rot('eyeL', v1);
    this.rot('eyeR', v1);

    // Arms with clavicle raise + natural finger curls
    for (const s of S2) {
      const up = v1.copy(p['up' + s]);
      if (up.lengthSq() < 1e-6) up.set(0, -1, 0); else up.normalize();
      const raise = clamp(up.y * 0.5 + 0.35, 0, 1);
      const g = s === 'L' ? 1 : -1;
      E.set(0, 0, g * raise * 0.38);
      B['clav' + s].quaternion.setFromEuler(E);
      q3.copy(B['clav' + s].quaternion).invert();
      q2.setFromUnitVectors(this.dir['u' + s], v2.copy(up).applyQuaternion(q3));
      B['uarm' + s].quaternion.copy(q2);
      q3.copy(B['clav' + s].quaternion).multiply(q2).invert();
      v2.copy(p['fo' + s]);
      if (v2.lengthSq() < 1e-6) v2.set(0, -1, 0); else v2.normalize();
      v2.applyQuaternion(q3);
      B['larm' + s].quaternion.setFromUnitVectors(this.dir['f' + s], v2);
      this.rot('hand' + s, p['ha' + s]);
      for (let k = 1; k <= 5; k++) for (const h of ['a', 'b']) {
        const c = p.curl * (k === 1 ? 0.32 : h === 'a' ? 0.85 : 1.38);
        B[`f${k}${h}${s}`].quaternion.setFromAxisAngle(v3.set(k === 1 ? 0.3 : 0, k === 1 ? -g * 0.6 : 0, -g).normalize(), c);
      }

      // Legs: analytic 2-bone IK keeping stance feet planted flat on floor
      const foot = v1.copy(J['foot' + s]).add(p['ft' + s]);
      const pi = p['pi' + s];
      foot.y += Math.max(0, pi) * 0.068;
      foot.z += Math.max(0, pi) * 0.018;
      const hj = v2.copy(J['uleg' + s]).sub(J.hips).applyQuaternion(B.hips.quaternion).add(B.hips.position);
      const d = foot.sub(hj);
      const aL = this.len['u' + s], bL = this.len['l' + s];
      let Len = Math.max(1e-4, d.length());
      const mx = (aL + bL) * 0.998;
      if (Len > mx) { d.multiplyScalar(mx / Len); Len = mx; }
      const ca = clamp((aL * aL + Len * Len - bL * bL) / (2 * aL * Len), -1, 1);
      const al = Math.acos(ca);
      const fwd = v3.set(g * 0.10, 0, 1).addScaledVector(d, -(d.z + d.x * g * 0.10) / (Len * Len));
      if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1); else fwd.normalize();
      const knee = d.clone().normalize().multiplyScalar(cos(al) * aL).addScaledVector(fwd, sin(al) * aL);
      const shin = d.clone().sub(knee);
      const ru = J['lleg' + s].clone().sub(J['uleg' + s]).normalize();
      const rl = J['foot' + s].clone().sub(J['lleg' + s]).normalize();
      const hq = q2.copy(B.hips.quaternion).invert();
      if (knee.lengthSq() < 1e-6) knee.set(0, -1, 0);
      if (shin.lengthSq() < 1e-6) shin.set(0, -1, 0);
      const uq = B['uleg' + s].quaternion.setFromUnitVectors(ru, knee.normalize().applyQuaternion(hq));
      const tot = q3.copy(B.hips.quaternion).multiply(uq);
      B['lleg' + s].quaternion.setFromUnitVectors(rl, shin.normalize().applyQuaternion(tot.clone().invert()));
      const all = tot.multiply(B['lleg' + s].quaternion);
      B['foot' + s].quaternion.copy(all.invert()).multiply(q2.setFromEuler(E.set(pi, g * 0.05, 0)));
      const toeBend = p['to' + s] ?? Math.max(0, pi) * 0.65;
      E.set(-toeBend, 0, 0);
      B['toe' + s].quaternion.setFromEuler(E);
    }

    // Natural blinking with occasional double-blinks
    let bl = 0;
    if (this.t > this.blinkAt) {
      const u = (this.t - this.blinkAt) / 0.15;
      bl = u < 1 ? sin(u * PI) : 0;
      if (u >= 1) {
        if (this.doubleBlink) {
          this.doubleBlink = false;
          this.blinkAt = this.t + 0.14;
        } else {
          this.doubleBlink = Math.random() < 0.18;
          this.blinkAt = this.t + 2.2 + Math.random() * 3.0;
        }
      }
    }
    bl = Math.max(bl, p.blinkHold || 0);
    this.face('blink', bl);
    for (const k of ['smile', 'open', 'browup', 'sad', 'browdown']) this.face(k, p[k]);
  }

  handWorld(s = 'R', out = V()) { return this.B['f3b' + s].getWorldPosition(out); }
}
