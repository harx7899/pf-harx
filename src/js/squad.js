/* squad.js - the Vaultguard theme: the animated hero scene (city, coin moon, five heroes, bugs to zap), the skill
   card portraits, the opening title, scroll reveals, counters, card tilt and the slab wipe between views.
   Every figure is drawn here in code; there are no image files. Runs after app.js. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const root = document.documentElement;
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  // ================================================================== the heroes
  // Unit space: feet at y = 0, top of the head near y = -1. w = build. Hands and elbows are [x, y].
  const HEROES = {
    test: { w: 0.94, suit: '#1c6f9c', dark: '#123f63', glow: '#58dcff', cape: 0, head: 'hood', armL: [[-0.17, -0.63], [-0.13, -0.47]], armR: [[0.2, -0.66], [0.24, -0.52]], gear: 'staff' },
    pay: { w: 1.5, suit: '#6a4bc9', dark: '#3a2a80', glow: '#c3adff', cape: 0, head: 'helm', armL: [[-0.27, -0.62], [-0.27, -0.42]], armR: [[0.27, -0.62], [0.27, -0.42]], gear: 'plates' },
    lead: { w: 1.06, suit: '#26305f', dark: '#171c3f', glow: '#ffb03a', cape: '#e4572e', head: 'mask', armL: [[-0.24, -0.64], [-0.09, -0.5]], armR: [[0.24, -0.64], [0.09, -0.5]], gear: 'hex' },
    tools: { w: 0.9, suit: '#b8336a', dark: '#6d1c48', glow: '#ff8fc0', cape: '#6d1c48', short: true, head: 'hair', armL: [[-0.16, -0.62], [-0.1, -0.49]], armR: [[0.2, -0.7], [0.27, -0.84]], gear: 'orbit' },
    auto: { w: 1.02, suit: '#1f8a7a', dark: '#125048', glow: '#6ff5cf', cape: 0, head: 'bot', armL: [[-0.2, -0.65], [-0.25, -0.52]], armR: [[0.2, -0.65], [0.25, -0.52]], gear: 'jet' },
  };
  const ORDER = ['test', 'tools', 'lead', 'auto', 'pay'];
  const INK = '#070614';

  /** A tapered limb as one closed path. */
  function limb(pts, w0, w1) {
    const p = new Path2D();
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const a = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
      const n = pts.length - 1;
      const r1 = w0 + ((w1 - w0) * i) / n;
      const r2 = w0 + ((w1 - w0) * (i + 1)) / n;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const q = new Path2D();
      q.moveTo(x1 + c * r1, y1 + s * r1);
      q.lineTo(x2 + c * r2, y2 + s * r2);
      q.arc(x2, y2, r2, a, a - Math.PI, true);
      q.lineTo(x1 - c * r1, y1 - s * r1);
      q.arc(x1, y1, r1, a + Math.PI, a, true);
      q.closePath();
      p.addPath(q);
    }
    return p;
  }
  function poly(pts) { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; }
  function hexPath(x, y, r, rot = 0) { const pts = []; for (let i = 0; i < 6; i++) pts.push([x + r * Math.cos(rot + (i * TAU) / 6 + Math.PI / 6), y + r * Math.sin(rot + (i * TAU) / 6 + Math.PI / 6)]); return poly(pts); }
  function disc(x, y, r) { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; }

  function capePath(h, t, wide) {
    const len = h.short ? -0.42 : -0.05;
    const p = new Path2D();
    const top = 0.1 * h.w;
    const sway = (k) => 0.035 * Math.sin(t * 2.3 + k * 2.1) + 0.02 * Math.sin(t * 3.9 + k * 3.3);
    p.moveTo(-top, -0.815);
    p.quadraticCurveTo(-wide * 0.75, -0.5, -wide - 0.05 + sway(0), len + sway(1));
    const n = 5;
    for (let i = 1; i <= n; i++) {
      const x0 = -wide - 0.05 + ((2 * wide + 0.02) * (i - 0.5)) / n + 0.03 * i / n;
      const x1 = -wide - 0.05 + ((2 * wide + 0.02) * i) / n + 0.03 * i / n;
      p.quadraticCurveTo(x0 + sway(i), len - 0.045 + sway(i + 0.4), x1 + sway(i), len + sway(i + 1));
    }
    p.quadraticCurveTo(wide * 0.75, -0.5, top, -0.815);
    p.closePath();
    return p;
  }

  /** Draw one hero with feet at (x, y), s pixels tall. */
  function drawHero(ctx, key, x, y, s, t, aim) {
    const h = HEROES[key];
    const w = h.w;
    const breathe = 0.006 * Math.sin(t * 2 + w * 9);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (h.gear === 'jet') {
      const f = 0.1 + 0.025 * Math.sin(t * 31);
      ctx.translate(0, -0.075 + 0.014 * Math.sin(t * 2.2));
      for (const fx of [-0.085, 0.085]) {
        const g = ctx.createLinearGradient(0, 0, 0, f);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, h.glow); g.addColorStop(1, 'rgba(111,245,207,0)');
        ctx.fillStyle = g;
        ctx.fill(poly([[fx - 0.03, 0], [fx + 0.03, 0], [fx, f]]));
      }
    }
    if (h.cape) {
      const c = capePath(h, t, h.short ? 0.15 : 0.25);
      ctx.strokeStyle = INK; ctx.lineWidth = 0.022; ctx.stroke(c);
      const g = ctx.createLinearGradient(-0.2, -0.8, 0.25, 0);
      g.addColorStop(0, h.cape); g.addColorStop(1, h.short ? '#3d0f2a' : '#7d1f1f');
      ctx.fillStyle = g; ctx.fill(c);
    }
    const sy = -0.79 + breathe;
    const sh = 0.115 * w;
    const a = w > 1.3 ? 0.052 : 0.034;
    const armR = aim ? [[0.13 * w + 0.07 * aim[0], sy + 0.02 + 0.09 * aim[1]], [0.13 * w + 0.2 * aim[0], sy + 0.02 + 0.2 * aim[1]]] : h.armR;
    const legs = w > 1.3 ? 0.062 : 0.045;
    const parts = [
      [limb([[-0.045 * w, -0.47], [-0.085 * w, -0.25], [-0.09 * w, -0.03]], legs, legs * 0.62), h.dark],
      [limb([[0.045 * w, -0.47], [0.085 * w, -0.25], [0.09 * w, -0.03]], legs, legs * 0.62), h.dark],
      [poly([[-0.09 * w - 0.034, -0.17], [-0.09 * w + 0.034, -0.17], [-0.09 * w + 0.036, 0], [-0.09 * w - 0.075, 0], [-0.09 * w - 0.045, -0.035]]), h.suit],
      [poly([[0.09 * w + 0.034, -0.17], [0.09 * w - 0.034, -0.17], [0.09 * w - 0.036, 0], [0.09 * w + 0.075, 0], [0.09 * w + 0.045, -0.035]]), h.suit],
      [poly([[-sh - 0.012, sy - 0.015], [-0.035, sy - 0.04], [0.035, sy - 0.04], [sh + 0.012, sy - 0.015], [sh, sy + 0.13], [0.062 * w, -0.54], [0.08 * w, -0.45], [0, -0.41], [-0.08 * w, -0.45], [-0.062 * w, -0.54], [-sh, sy + 0.13]]), h.suit],
      [limb([[-sh, sy + 0.015], h.armL[0], h.armL[1]], a * 1.18, a * 0.78), h.dark],
      [limb([[sh, sy + 0.015], armR[0], armR[1]], a * 1.18, a * 0.78), h.dark],
      [disc(h.armL[1][0], h.armL[1][1], a * (w > 1.3 ? 1.25 : 0.95)), h.suit],
      [disc(armR[1][0], armR[1][1], a * (w > 1.3 ? 1.25 : 0.95)), h.suit],
    ];
    const hy = -0.905 + breathe;
    if (h.head === 'hood') parts.push([poly([[-0.075, sy - 0.02], [-0.066, hy - 0.02], [0, hy - 0.105], [0.066, hy - 0.02], [0.075, sy - 0.02], [0, sy + 0.05]]), h.dark]);
    else if (h.head === 'helm') parts.push([poly([[-0.062, hy + 0.055], [-0.07, hy - 0.03], [-0.035, hy - 0.075], [0.035, hy - 0.075], [0.07, hy - 0.03], [0.062, hy + 0.055], [0, hy + 0.08]]), h.dark]);
    else if (h.head === 'bot') parts.push([poly([[-0.06, hy + 0.05], [-0.075, hy - 0.035], [-0.045, hy - 0.062], [0.045, hy - 0.062], [0.075, hy - 0.035], [0.06, hy + 0.05]]), h.suit], [limb([[0.06, hy - 0.04], [0.095, hy - 0.14]], 0.009, 0.006), h.dark], [limb([[-0.06, hy - 0.04], [-0.095, hy - 0.14]], 0.009, 0.006), h.dark]);
    else {
      parts.push([limb([[0, sy], [0, hy + 0.02]], 0.03, 0.03), h.dark]);
      if (h.head === 'hair') { const f = 0.015 * Math.sin(t * 2.6); parts.push([poly([[-0.062, hy], [-0.05, hy - 0.07], [0.02, hy - 0.092], [0.066, hy - 0.05], [0.06, hy + 0.02], [-0.05, hy + 0.03], [-0.15 - f, hy + 0.09 + f], [-0.11, hy + 0.02], [-0.17 - f, hy + 0.01 - f]]), '#ffd0a6']); }
      parts.push([poly([[-0.05, hy - 0.045], [0, hy - 0.068], [0.05, hy - 0.045], [0.052, hy + 0.012], [0.026, hy + 0.058], [-0.026, hy + 0.058], [-0.052, hy + 0.012]]), h.head === 'mask' ? h.suit : '#d98d62']);
      if (h.head === 'mask') parts.push([poly([[-0.036, hy + 0.012], [0.036, hy + 0.012], [0.024, hy + 0.054], [-0.024, hy + 0.054]]), '#c98256']);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.022;
    parts.forEach(([p]) => ctx.stroke(p));
    parts.forEach(([p, c]) => { ctx.strokeStyle = INK; ctx.lineWidth = 0.007; ctx.fillStyle = c; ctx.fill(p); ctx.stroke(p); });
    // light from the moon on one side of the torso, then belt and chest panel
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.fill(poly([[0.012, sy - 0.03], [sh, sy - 0.012], [sh - 0.006, sy + 0.12], [0.055 * w, -0.54], [0.012, -0.52]]));
    ctx.fillStyle = h.dark;
    ctx.fill(poly([[-0.066 * w, -0.535], [0.066 * w, -0.535], [0.074 * w, -0.5], [-0.074 * w, -0.5]]));
    // glowing parts
    const pulse = 0.7 + 0.3 * Math.sin(t * 3 + w * 5);
    ctx.shadowColor = h.glow;
    ctx.shadowBlur = s * 0.05 * pulse;
    ctx.fillStyle = h.glow;
    ctx.strokeStyle = h.glow;
    if (h.head === 'bot') { ctx.fill(poly([[-0.052, hy - 0.022], [0.052, hy - 0.022], [0.044, hy + 0.012], [-0.044, hy + 0.012]])); ctx.fill(disc(0.095, hy - 0.14, 0.012)); ctx.fill(disc(-0.095, hy - 0.14, 0.012)); }
    else if (h.head === 'helm') { ctx.fill(poly([[-0.05, hy - 0.012], [0, hy + 0.012], [0.05, hy - 0.012], [0.044, hy + 0.012], [0, hy + 0.036], [-0.044, hy + 0.012]])); }
    else { ctx.fill(poly([[-0.042, hy - 0.016], [-0.008, hy - 0.004], [-0.012, hy + 0.01], [-0.036, hy + 0.006]])); ctx.fill(poly([[0.042, hy - 0.016], [0.008, hy - 0.004], [0.012, hy + 0.01], [0.036, hy + 0.006]])); }
    const cy = sy + 0.085;
    ctx.lineWidth = 0.011;
    if (h.gear === 'hex') {
      ctx.stroke(hexPath(0, cy, 0.05));
      const tick = new Path2D(); tick.moveTo(-0.022, cy); tick.lineTo(-0.005, cy + 0.018); tick.lineTo(0.026, cy - 0.02);
      ctx.stroke(tick);
    } else if (h.gear === 'staff') {
      const st = new Path2D(); st.moveTo(0.24, 0); st.lineTo(0.24, -1.02);
      ctx.save(); ctx.shadowBlur = 0; ctx.strokeStyle = INK; ctx.lineWidth = 0.028; ctx.stroke(st); ctx.strokeStyle = '#a9c6d8'; ctx.lineWidth = 0.014; ctx.stroke(st); ctx.restore();
      ctx.stroke(disc(0.24, -1.08, 0.052));
      ctx.fill(disc(0.24, -1.08, 0.02 + 0.007 * pulse));
      ctx.fill(poly([[-0.03, cy - 0.02], [0.03, cy - 0.02], [0, cy + 0.035]]));
    } else if (h.gear === 'plates') {
      for (const m of [-1, 1]) { ctx.save(); ctx.shadowBlur = 0; ctx.fillStyle = h.suit; ctx.strokeStyle = INK; ctx.lineWidth = 0.014; const p = hexPath(m * (sh + 0.012), sy + 0.004, 0.082); ctx.fill(p); ctx.stroke(p); ctx.restore(); ctx.stroke(hexPath(m * (sh + 0.012), sy + 0.004, 0.044)); }
      for (let i = -1; i <= 1; i++) ctx.fill(poly([[i * 0.045 - 0.014, cy - 0.02], [i * 0.045 + 0.014, cy - 0.02], [i * 0.045 + 0.014, cy + 0.04], [i * 0.045 - 0.014, cy + 0.04]]));
    } else if (h.gear === 'orbit') {
      for (let i = 0; i < 3; i++) { const q = t * 1.8 + (i * TAU) / 3; ctx.stroke(hexPath(armR[1][0] + 0.085 * Math.cos(q), armR[1][1] - 0.05 + 0.035 * Math.sin(q), 0.026, q)); }
      ctx.stroke(hexPath(0, cy, 0.03));
    } else if (h.gear === 'jet') {
      ctx.fill(disc(0, cy, 0.018)); ctx.stroke(disc(0, cy, 0.036));
    }
    if (aim) { ctx.fill(disc(armR[1][0], armR[1][1], 0.04)); }
    ctx.restore();
    return [x + armR[1][0] * s, y + armR[1][1] * s];
  }

  /** The invaders: a beetle built from glitchy blocks. */
  function drawBug(ctx, b, t) {
    const r = b.r;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.vy, b.vx) * 0.25 + 0.12 * Math.sin(t * 5 + b.k));
    const flap = Math.abs(Math.sin(t * 26 + b.k));
    ctx.fillStyle = 'rgba(255,120,110,.32)';
    for (const m of [-1, 1]) { ctx.beginPath(); ctx.ellipse(m * r * 0.95, -r * 0.35, r * 0.9, r * (0.16 + 0.42 * flap), m * -0.5, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#3b0d1c'; ctx.lineWidth = r * 0.14; ctx.lineCap = 'round';
    for (const m of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(m * r * 0.5, r * (-0.1 + i * 0.35)); ctx.lineTo(m * r * (1 + 0.08 * Math.sin(t * 12 + i)), r * (0.1 + i * 0.42)); ctx.stroke(); }
    ctx.fillStyle = '#5a1328'; ctx.strokeStyle = '#1c0510'; ctx.lineWidth = r * 0.1;
    ctx.beginPath(); ctx.ellipse(0, r * 0.2, r * 0.68, r * 0.88, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#87203a'; ctx.beginPath(); ctx.arc(0, -r * 0.62, r * 0.42, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff5a4d';
    const j = Math.sin(t * 17 + b.k) > 0.6 ? r * 0.14 : 0;
    ctx.fillRect(-r * 0.4 + j, 0, r * 0.3, r * 0.2); ctx.fillRect(r * 0.08 - j, r * 0.32, r * 0.36, r * 0.18); ctx.fillRect(-r * 0.28, r * 0.62, r * 0.22, r * 0.16);
    ctx.shadowColor = '#ff5a4d'; ctx.shadowBlur = r * 0.8; ctx.fillStyle = '#ffd9b0';
    ctx.fillRect(-r * 0.27, -r * 0.76, r * 0.18, r * 0.18); ctx.fillRect(r * 0.09, -r * 0.76, r * 0.18, r * 0.18);
    ctx.restore();
  }

  // ================================================================== a canvas that only runs while it is on screen
  function stage(cv, paint, layout) {
    const ctx = cv.getContext('2d');
    let W = 0; let H = 0; let raf = 0; let on = false; let last = 0; let time = 0;
    function size() {
      W = cv.clientWidth; H = cv.clientHeight;
      if (!W || !H) return false;
      const d = Math.min(window.devicePixelRatio || 1, 1.75);
      cv.width = Math.round(W * d); cv.height = Math.round(H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      if (layout) layout(W, H, d);
      return true;
    }
    function frame(now) {
      raf = 0;
      if (!on || document.hidden) return;
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now; time += dt;
      paint(ctx, W, H, time, dt);
      raf = requestAnimationFrame(frame);
    }
    function still() { if (size()) paint(ctx, W, H, 20, 0); }
    function start() { if (calm()) { still(); return; } if (!raf && on) { last = 0; raf = requestAnimationFrame(frame); } }
    new ResizeObserver(() => { if (size()) { if (calm()) still(); else paint(ctx, W, H, time, 0); } }).observe(cv);
    new IntersectionObserver((es) => { on = es[es.length - 1].isIntersecting; if (on) start(); }, { rootMargin: '80px' }).observe(cv);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
    document.addEventListener('themechange', () => { if (size()) paint(ctx, W, H, calm() ? 20 : time, 0); });
  }

  // ================================================================== hero scene
  (() => {
    const cv = $('#scene');
    if (!cv || !cv.getContext) return;
    const band = cv.closest('.hero-band');
    const score = $('#zap-n');
    let layers = []; let stars = []; let team = []; let moon = {}; let floor = 0;
    let bugs = []; let sparks = []; let rings = []; let beams = []; let embers = [];
    let shotIn = 3; let caught = 0; let mx = 0; let my = 0; let px = 0; let py = 0;
    let dark = true; let shake = 0;

    const SKY = {
      dark: { sky: ['#0a0820', '#1d1450', '#5b2359', '#b8443c'], far: '#2b1c58', mid: '#1a1240', near: '#0d0925', win: ['#ffc46b', '#58dcff', '#ff9d5c'], moon: ['#ffe1a3', '#ff9b3d'], roof: '#090618', line: '#ffb03a' },
      light: { sky: ['#8fc4f5', '#bcdcfb', '#e2ecfb', '#ffe0c2'], far: '#b3c6ea', mid: '#8ea5d8', near: '#5c70b5', win: ['#ffffff', '#fff3c9', '#d8f3ff'], moon: ['#fff7da', '#ffc45c'], roof: '#262a5c', line: '#d2410c' },
    };

    function skyline(W, H, d, seed, col, win, lo, hi, step, lit) {
      const c = document.createElement('canvas');
      const w = W + 160;
      c.width = Math.round(w * d); c.height = Math.round(H * d);
      const g = c.getContext('2d');
      g.scale(d, d);
      const r = seeded(seed);
      let x = -10;
      while (x < w) {
        const bw = step * (0.6 + r() * 0.9);
        const bh = H * (lo + (hi - lo) * r());
        const top = H - bh;
        g.fillStyle = col;
        g.fillRect(x, top, bw + 1, bh);
        const kind = r();
        if (kind < 0.25) { g.beginPath(); g.moveTo(x, top); g.lineTo(x + bw, top); g.lineTo(x + bw, top - bw * 0.35); g.fill(); }
        else if (kind < 0.45) { g.fillRect(x + bw * 0.2, top - 14, bw * 0.6, 15); g.fillRect(x + bw * 0.48, top - 44, 2, 32); }
        else if (kind < 0.55) { g.beginPath(); g.arc(x + bw / 2, top + 1, bw * 0.3, Math.PI, 0); g.fill(); }
        for (let yy = top + 12; yy < H - 8; yy += 13) for (let xx = x + 7; xx < x + bw - 8; xx += 10) if (r() < lit) { g.globalAlpha = 0.25 + r() * 0.6; g.fillStyle = win[Math.floor(r() * win.length)]; g.fillRect(xx, yy, 4, 6); }
        g.globalAlpha = 1;
        x += bw + (r() < 0.3 ? 6 : 0);
      }
      return { c, w };
    }

    function layout(W, H, d) {
      dark = isDark();
      const P = SKY[dark ? 'dark' : 'light'];
      layers = [
        [skyline(W, H, d, 77, P.far, P.win, 0.26, 0.52, 74, 0.1), 6],
        [skyline(W, H, d, 1234, P.mid, P.win, 0.16, 0.4, 96, 0.17), 14],
        [skyline(W, H, d, 5150, P.near, P.win, 0.07, 0.24, 120, 0.2), 26],
      ];
      const r = seeded(42);
      stars = Array.from({ length: 90 }, () => [r() * W, r() * H * 0.6, 0.5 + r() * 1.3, r() * TAU]);
      const small = W <= 980;
      const s = small ? Math.min(260, W * 0.44) : Math.min(H * 0.46, W * 0.222, 380);
      const cx = small ? W * 0.5 : Math.min(W - 1.14 * s - 12, W / 2 + 420);
      floor = H - (small ? 74 : 72);
      const gap = s * 0.385;
      const slots = [[-1.95, 0.86], [-1.02, 0.92], [0, 1.08], [1.0, 0.95], [2.02, 1.0]];
      team = ORDER.map((k, i) => ({ k, x: cx + slots[i][0] * gap, s: s * slots[i][1], at: 0.5 + [1, 2, 0, 3, 4][i] * 0.28, hit: false, aim: null, aimT: 0 }));
      moon = { x: cx, y: floor - s * (small ? 0.72 : 0.86), r: s * (small ? 0.78 : 0.86) };
      if (!bugs.length) bugs = Array.from({ length: small ? 4 : 7 }, (_, i) => spawn(W, H, i));
      if (!embers.length) embers = Array.from({ length: small ? 22 : 46 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 12 + Math.random() * 34, r: 0.8 + Math.random() * 2, k: Math.random() * TAU }));
    }

    function spawn(W, H, k) {
      const small = W <= 980;
      const a = -Math.random() * Math.PI;
      const rr = moon.r * (1.1 + Math.random() * 0.4);
      return { x: moon.x + rr * Math.cos(a), y: small ? moon.y - moon.r * 0.4 - Math.random() * 70 : Math.max(120, moon.y + rr * Math.sin(a)), vx: (Math.random() - 0.5) * 60, vy: 10, r: small ? 9 + Math.random() * 4 : 11 + Math.random() * 8, k: k * 1.7 + Math.random() * 3, born: 0 };
    }

    function boom(x, y, col, n = 22) {
      for (let i = 0; i < n; i++) { const a = Math.random() * TAU; const v = 50 + Math.random() * 230; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.4 + Math.random() * 0.5, c: Math.random() < 0.5 ? col : '#ff5a4d', z: 2 + Math.random() * 4 }); }
      rings.push({ x, y, l: 0, c: col });
    }
    function kill(b, col, W, H) {
      boom(b.x, b.y, col);
      bugs[bugs.indexOf(b)] = Object.assign(spawn(W, H, b.k), { born: -0.8 - Math.random() });
    }

    function shoot(target, W, H, t) {
      // nearest hero who has landed takes the shot
      const m = team.filter((h) => t > h.at + 0.6 && h.k !== 'pay').sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
      if (!m) return;
      const dx = target.x - m.x; const dy = target.y - (floor - m.s * 0.76);
      const n = Math.hypot(dx, dy) || 1;
      m.aim = [dx / n, dy / n]; m.aimT = 0.5;
      const w = HEROES[m.k].w;
      const hand = [m.x + (0.13 * w + 0.2 * m.aim[0]) * m.s, floor + (-0.77 + 0.2 * m.aim[1]) * m.s - (m.k === 'auto' ? m.s * 0.075 : 0)];
      beams.push({ a: hand, b: [target.x, target.y], c: HEROES[m.k].glow, l: 0.26 });
      kill(target, HEROES[m.k].glow, W, H);
    }

    function drawMoon(ctx, P, t) {
      const { x, y, r } = moon;
      const halo = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 2);
      halo.addColorStop(0, dark ? 'rgba(255,155,61,.42)' : 'rgba(255,214,130,.6)'); halo.addColorStop(1, 'rgba(255,155,61,0)');
      ctx.fillStyle = halo; ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
      const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      g.addColorStop(0, P.moon[0]); g.addColorStop(1, P.moon[1]);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      // it is a coin: milled edge, inner rim, and a hex tick struck into its face
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.03);
      ctx.strokeStyle = 'rgba(125,52,10,.3)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i < 96; i++) { const a = (i * TAU) / 96; ctx.moveTo(r * 0.94 * Math.cos(a), r * 0.94 * Math.sin(a)); ctx.lineTo(r * 0.985 * Math.cos(a), r * 0.985 * Math.sin(a)); }
      ctx.stroke(); ctx.restore();
      ctx.strokeStyle = 'rgba(125,52,10,.24)'; ctx.lineWidth = r * 0.014; ctx.beginPath(); ctx.arc(x, y, r * 0.88, 0, TAU); ctx.stroke();
      ctx.lineWidth = r * 0.045; ctx.stroke(hexPath(x, y - r * 0.08, r * 0.66));
    }

    function paint(ctx, W, H, t, dt) {
      if (!layers.length) return;
      const P = SKY[dark ? 'dark' : 'light'];
      px += (mx - px) * 0.06; py += (my - py) * 0.06;
      shake = Math.max(0, shake - dt * 3);
      ctx.save();
      if (shake) ctx.translate(Math.sin(t * 90) * shake * 5, Math.cos(t * 77) * shake * 5);
      const g = ctx.createLinearGradient(0, 0, 0, H);
      P.sky.forEach((c, i) => g.addColorStop([0, 0.42, 0.78, 1][i], c));
      ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, H + 20);
      if (dark) { ctx.fillStyle = '#fff'; stars.forEach(([x, y, r, k]) => { ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.6 + k); ctx.fillRect(x - px * 3, y, r, r); }); ctx.globalAlpha = 1; }
      ctx.save(); ctx.translate(-px * 5, -py * 3); drawMoon(ctx, P, t); ctx.restore();
      layers.forEach(([L, k], i) => {
        ctx.drawImage(L.c, -80 - px * k, -py * k * 0.25, L.w, H);
        // payments crossing the city as pulses of light
        if (i < 2) for (let q = 0; q < 5; q++) {
          const v = 90 + q * 34 + i * 50; const dir = q % 2 ? 1 : -1; const len = 60 + q * 16;
          const span = W + 300; let x = (t * v + q * 331 + i * 170) % span; if (dir < 0) x = span - x; x -= 150;
          const y = H * (0.7 + 0.05 * q) + i * 24;
          const lg = ctx.createLinearGradient(x - dir * len, 0, x, 0);
          const c = P.win[q % 3];
          lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, c);
          ctx.strokeStyle = lg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - dir * len, y); ctx.lineTo(x, y); ctx.stroke();
        }
      });
      // rooftop
      const x0 = team[0].x - team[0].s * 0.36; const x1 = team[4].x + team[4].s * 0.42;
      ctx.fillStyle = P.roof;
      ctx.fillRect(x0, floor, x1 - x0, H - floor + 12); ctx.fillRect(x0 - 10, floor, x1 - x0 + 20, 11);
      ctx.fillStyle = P.line; ctx.globalAlpha = 0.85; ctx.fillRect(x0 - 10, floor, x1 - x0 + 20, 2); ctx.globalAlpha = 1;
      // bugs
      bugs.forEach((b) => {
        b.born += dt;
        if (b.born < 0) return;
        const small = W <= 980;
        const tx = moon.x + Math.sin(t * 0.45 + b.k * 2) * moon.r * (small ? 1.05 : 1.35);
        const ty = moon.y - moon.r * (small ? 0.62 : 0.72) + Math.sin(t * 0.8 + b.k * 3) * moon.r * 0.3;
        b.vx += ((tx - b.x) * 0.9 - b.vx * 0.9) * dt; b.vy += ((ty - b.y) * 0.9 - b.vy * 0.9) * dt;
        b.x = clamp(b.x + b.vx * dt, 14, W - 14); b.y = Math.max(small ? 14 : 100, b.y + b.vy * dt);
        ctx.globalAlpha = clamp(b.born * 2 + (dt ? 0 : 1), 0, 1); drawBug(ctx, b, t); ctx.globalAlpha = 1;
      });
      if (dt) { shotIn -= dt; if (shotIn < 0) { shotIn = 1.1 + Math.random() * 1.3; const live = bugs.filter((b) => b.born > 1.2); if (live.length) shoot(live[Math.floor(Math.random() * live.length)], W, H, t); } }
      // the squad drops in, one after another
      [0, 4, 1, 3, 2].forEach((i) => {
        const h = team[i];
        const e = clamp((t - h.at) / 0.42, 0, 1);
        if (e <= 0) return;
        const y = floor - (1 - e * e) * H * 1.05;
        if (e < 1) { const tr = ctx.createLinearGradient(0, y - h.s * 2.2, 0, y); tr.addColorStop(0, 'rgba(255,255,255,0)'); tr.addColorStop(1, HEROES[h.k].glow); ctx.fillStyle = tr; ctx.globalAlpha = 0.6; ctx.fillRect(h.x - h.s * 0.09, y - h.s * 2.2, h.s * 0.18, h.s * 2.2); ctx.globalAlpha = 1; }
        else if (!h.hit) { h.hit = true; if (dt) { boom(h.x, floor, HEROES[h.k].glow, 14); shake = 1; } }
        h.aimT -= dt;
        drawHero(ctx, h.k, h.x, y, h.s, t, h.aimT > 0 ? h.aim : null);
      });
      // beams, sparks, shock rings, embers
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
      beams = beams.filter((b) => (b.l -= dt) > 0);
      beams.forEach((b) => { ctx.globalAlpha = clamp(b.l * 5, 0, 1); ctx.lineCap = 'round'; [[9, b.c, 0.45], [3, '#ffffff', 1]].forEach(([w, c, o]) => { ctx.globalAlpha = clamp(b.l * 5, 0, 1) * o; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...b.a); ctx.lineTo(...b.b); ctx.stroke(); }); });
      sparks = sparks.filter((p) => (p.l -= dt) > 0);
      sparks.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; ctx.globalAlpha = clamp(p.l * 2, 0, 1); ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.z, p.z); });
      rings = rings.filter((r) => (r.l += dt) < 0.5);
      rings.forEach((r) => { ctx.globalAlpha = 1 - r.l * 2; ctx.strokeStyle = r.c; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(r.x, r.y, 10 + r.l * 150, (10 + r.l * 150) * (r.y >= floor - 1 ? 0.22 : 1), 0, 0, TAU); ctx.stroke(); });
      ctx.fillStyle = dark ? '#ffb03a' : '#ffffff';
      embers.forEach((e) => { e.y -= e.v * dt; e.x += Math.sin(t + e.k) * 14 * dt; if (e.y < -5) { e.y = H + 5; e.x = Math.random() * W; } ctx.globalAlpha = 0.3 + 0.4 * Math.sin(t * 3 + e.k) ** 2; ctx.fillRect(e.x, e.y, e.r, e.r); });
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    let size = [0, 0];
    stage(cv, (ctx, W, H, t, dt) => { size = [W, H]; paint(ctx, W, H, t, dt); }, layout);

    const hitBug = (e) => { const r = cv.getBoundingClientRect(); const x = e.clientX - r.left; const y = e.clientY - r.top; return bugs.find((b) => b.born > 0 && Math.hypot(b.x - x, b.y - y) < b.r + 20); };
    band.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || calm()) return;
      const r = band.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width) * 2 - 1; my = ((e.clientY - r.top) / r.height) * 2 - 1;
      band.style.cursor = !e.target.closest('a, button') && hitBug(e) ? 'crosshair' : '';
    });
    band.addEventListener('click', (e) => {
      if (calm() || e.target.closest('a, button')) return;
      const b = hitBug(e);
      if (!b) return;
      kill(b, '#ffb03a', size[0], size[1]);
      caught++;
      score.textContent = String(caught);
    });
  })();

  // ================================================================== skill card portraits
  $$('.skill[data-k]').forEach((card) => {
    const cv = $('canvas', card);
    if (!cv || !HEROES[card.dataset.k]) return;
    const h = HEROES[card.dataset.k];
    stage(cv, (ctx, W, H, t) => {
      ctx.clearRect(0, 0, W, H);
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, h.dark); g.addColorStop(1, h.suit);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(W / 2, H * 0.55); ctx.rotate(t * 0.12); ctx.fillStyle = h.glow; ctx.globalAlpha = 0.2;
      for (let i = 0; i < 14; i++) { const a = (i * TAU) / 14; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * Math.cos(a), W * Math.sin(a)); ctx.lineTo(W * Math.cos(a + 0.22), W * Math.sin(a + 0.22)); ctx.fill(); }
      ctx.restore(); ctx.globalAlpha = 1;
      const s = H * 1.42;
      drawHero(ctx, card.dataset.k, W / 2 - (card.dataset.k === 'test' ? s * 0.05 : 0), H * 1.62, s, t, null);
    });
  });

  // ================================================================== opening title (once per visit, any input skips it)
  (() => {
    let seen = false;
    try { seen = sessionStorage.getItem('intro') === '1'; sessionStorage.setItem('intro', '1'); } catch (e) { /* plays again */ }
    const at = location.hash.slice(1);
    if (seen || calm() || (at && at !== 'profile')) return;
    const el = document.createElement('div');
    el.className = 'intro';
    el.setAttribute('aria-hidden', 'true');
    let shards = '';
    for (let i = 0; i < 6; i++) {
      const p = (k, r) => `${(60 + r * Math.cos((k * Math.PI) / 3 + Math.PI / 6)).toFixed(2)},${(60 + r * Math.sin((k * Math.PI) / 3 + Math.PI / 6)).toFixed(2)}`;
      const a = ((i + 0.5) * Math.PI) / 3 + Math.PI / 6;
      shards += `<polygon points="${p(i, 54)} ${p(i + 1, 54)} ${p(i + 1, 40)} ${p(i, 40)}" style="--dx:${(Math.cos(a) * 170).toFixed(0)}px;--dy:${(Math.sin(a) * 170).toFixed(0)}px;--i:${i}"/>`;
    }
    el.innerHTML = `<div class="intro-in"><svg viewBox="0 0 120 120">${shards}<path pathLength="1" d="M39 61l14 15 29-33"/></svg><b>Harshal Pawar</b><span>QA · Banking &amp; Payments</span></div>`;
    document.body.appendChild(el);
    const end = () => { if (el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => el.remove(), 650); ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach((n) => window.removeEventListener(n, end)); };
    ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach((n) => window.addEventListener(n, end, { passive: true }));
    setTimeout(end, 1900);
  })();

  // ================================================================== slab wipe between views
  document.addEventListener('viewchange', () => {
    if (calm()) return;
    $$('.wipe').forEach((w) => w.remove());
    const w = document.createElement('div');
    w.className = 'wipe';
    w.setAttribute('aria-hidden', 'true');
    w.innerHTML = '<i></i><i></i><i></i>';
    document.body.appendChild(w);
    setTimeout(() => w.remove(), 900);
  });

  // ================================================================== reveals, counters, beam
  if (!calm() && 'IntersectionObserver' in window) {
    const groups = [
      ['.sec-head', 'rv-head'], ['.demo-head-copy', 'rv-head'],
      ['.about .prose > p, .ticks > li', 'rv-side'],
      ['.skill, .pj-index a, .edu > div, .figs li, .demo-jump a', 'rv-slam'],
      ['.facts, .role-head, .ai-note, .proj > div, .gal, .arch, .try, .contact, .footage, .pj-head, .player', 'rv-up'],
    ];
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      e.target.classList.add('in');
      setTimeout(() => e.target.classList.remove('rv', 'rv-head', 'rv-side', 'rv-slam', 'rv-up', 'in'), 1500);
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    groups.forEach(([sel, cls]) => $$(sel).forEach((el) => {
      const i = Array.from(el.parentElement.children).indexOf(el);
      el.style.setProperty('--rd', `${Math.min(i, 6) * 70}ms`);
      el.classList.add('rv', cls);
      io.observe(el);
    }));
    const cnt = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      cnt.unobserve(e.target);
      const el = e.target; const full = el.textContent; const m = full.match(/\d+/); const to = +m[0]; const t0 = performance.now();
      (function step(now) { const k = clamp((now - t0) / 1100, 0, 1); el.textContent = k < 1 ? full.replace(m[0], String(Math.round(to * ease(k)))) : full; if (k < 1) requestAnimationFrame(step); })(t0);
    }), { threshold: 0.6 });
    $$('.proof b, .figs b').forEach((b) => { if (/\d/.test(b.textContent) && parseInt(b.textContent.match(/\d+/)[0], 10) > 3) cnt.observe(b); });
  }
  const bar = $('.beam');
  const proj = $('.proj');
  let sq = 0;
  function onScroll() {
    sq = 0;
    const max = root.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? clamp(window.scrollY / max, 0, 1) : 0})`;
    const r = proj.getBoundingClientRect();
    if (r.height) proj.style.setProperty('--fill', clamp((window.innerHeight * 0.7 - r.top) / r.height, 0, 1).toFixed(3));
  }
  window.addEventListener('scroll', () => { if (!sq) sq = requestAnimationFrame(onScroll); }, { passive: true });
  onScroll();

  // ================================================================== cards lean towards the pointer
  if (window.matchMedia('(hover: hover)').matches) $$('.skill, .pj-index a').forEach((c) => {
    c.addEventListener('pointermove', (e) => {
      if (calm()) return;
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--ry', `${((x - 0.5) * 13).toFixed(2)}deg`); c.style.setProperty('--rx', `${((0.5 - y) * 11).toFixed(2)}deg`);
      c.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`); c.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
    });
    c.addEventListener('pointerleave', () => ['--rx', '--ry'].forEach((p) => c.style.removeProperty(p)));
  });
})();
