/* film.js - the Sentinel theme: plays the pre-rendered 3D film (assets/film) against the scroll position,
   with live embers on top; then reveals, counters and the scroll beam for the rest of the page.
   Frames: base.webp + loop-NN.webp (idle, only the cape area changes) and s-NN.webp (the camera flight). */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const root = document.documentElement;
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

  // ================================================================== the film
  const film = $('#film');
  const FW = 1280, FH = 720, LOOP = 60, SCRUB = 72;
  const BOX = [644, 192, 376, 480];                         // where the idle frames sit on the base frame: x, y, w, h
  const FOCUS = [0.7, 0.681, 0.641, 0.607, 0.604, 0.632, 0.672, 0.704, 0.71, 0.698, 0.677, 0.658, 0.65];                     // horizontal position of the hero (0..1) along the flight
  (function run() {
    const cv = $('canvas', film); const ctx = cv.getContext('2d');
    const beats = $$('.beat', film); const ticks = $$('.film-nav i', film);
    const RANGE = [[-1, 0, .10, .17], [.24, .31, .41, .48], [.54, .61, .71, .78], [.86, .94, 2, 3]];   // fade in, full, full, fade out
    const img = {}; const url = (n) => `assets/film/${n}.webp`;
    const load = (n) => new Promise((ok) => { const i = new Image(); i.decoding = 'async'; i.onload = () => { (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => { img[n] = i; ok(); }); }; i.onerror = ok; i.src = url(n); });
    const nn = (p, k) => p + String(k).padStart(2, '0');
    let W = 0, H = 0, dpr = 1, cur = 0, goal = 0, on = true, raf = 0, last = 0, px = 0, py = 0, qx = 0, qy = 0, lastY = 0, up = false;
    const still = calm();
    if (still) film.classList.add('still');

    function size() { dpr = Math.min(window.devicePixelRatio || 1, 1.75); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const focus = (t) => { const f = t * (FOCUS.length - 1); const i = Math.min(Math.floor(f), FOCUS.length - 2); return FOCUS[i] + (FOCUS[i + 1] - FOCUS[i]) * (f - i); };
    /** Cover the screen; on narrow screens keep the hero in the middle and lift the picture above the text. */
    function frame(t) {
      const tall = W < 981; const h = tall ? H * .74 : H; const s = Math.max(W / FW, h / FH) * 1.03; const w = FW * s;
      const fx = tall ? .5 : focus(t);
      return { s, x: clamp(W * fx - w * focus(t), W - w, 0) + (tall ? 0 : qx * 9), y: (tall ? 0 : (H - FH * s) / 2) + (tall ? 0 : qy * 6) };
    }
    const nearest = (k) => { for (let d = 0; d < SCRUB; d++) { if (img[nn('s-', k - d)]) return img[nn('s-', k - d)]; if (img[nn('s-', k + d)]) return img[nn('s-', k + d)]; } return null; };

    const embers = Array.from({ length: 46 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: .3 + Math.random() * .7, p: i * 1.7 }));
    function drawEmbers(now, dt) {
      ctx.globalCompositeOperation = 'lighter';
      for (const e of embers) {
        e.y -= dt * .035 * e.z; e.x -= dt * .028 * e.z; if (e.y < -.03 || e.x < -.03) { e.y = 1.03; e.x = Math.random() * 1.2; }
        const x = (e.x + Math.sin(now / 1300 + e.p) * .008) * W; const y = e.y * H; const r = e.z * 1.7; const a = (.35 + .3 * Math.sin(now / 420 + e.p)) * e.z;
        ctx.fillStyle = `rgba(255,150,80,${(a * .22).toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, 7); ctx.fill();
        ctx.fillStyle = `rgba(255,205,160,${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    function paint(now, dt) {
      const f = frame(cur);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = '#07080e'; ctx.fillRect(0, 0, W, H);
      const idle = clamp(1 - (cur - .004) / .02, 0, 1);
      ctx.save(); ctx.translate(f.x, f.y); ctx.scale(f.s, f.s);
      if (idle > 0 && img.base) {
        ctx.drawImage(img.base, 0, 0, FW, FH);
        const l = still ? null : img[nn('loop-', Math.floor(now / 1000 * 20) % LOOP)]; if (l) ctx.drawImage(l, BOX[0], BOX[1], BOX[2], BOX[3]);
      }
      if (idle < 1) {
        const k = cur * (SCRUB - 1); const a = Math.floor(k); const A = nearest(a) || img.base; const B = img[nn('s-', Math.min(a + 1, SCRUB - 1))];
        ctx.globalAlpha = 1 - idle; if (A) ctx.drawImage(A, 0, 0, FW, FH);
        const m = clamp((k - a - .3) / .4, 0, 1); if (B && m > 0 && idle === 0) { ctx.globalAlpha = m; ctx.drawImage(B, 0, 0, FW, FH); }
      }
      ctx.restore(); ctx.globalAlpha = 1;
      if (!still) drawEmbers(now, dt);
    }
    function story() {
      beats.forEach((b, i) => {
        const [a, c, d, e] = RANGE[i]; const v = cur < c ? clamp((cur - a) / (c - a), 0, 1) : cur > d ? clamp(1 - (cur - d) / (e - d), 0, 1) : 1;
        b.style.opacity = v.toFixed(3); b.style.visibility = v > .01 ? 'visible' : 'hidden'; b.classList.toggle('on', v > .5);
        b.style.transform = `translateY(${((cur < c ? 1 : -1) * (1 - v) * 34).toFixed(1)}px)`;
        if (ticks[i]) ticks[i].style.setProperty('--p', clamp((cur - i / 4) * 4, 0, 1).toFixed(3));
      });
      film.classList.toggle('moved', cur > .02);
      // the header steps aside for the close-up; scrolling up or tabbing to it brings it back
      const y = window.scrollY; if (Math.abs(y - lastY) > 2) { up = y < lastY; lastY = y; }
      root.classList.toggle('hdr-away', cur > .5 && cur < .999 && !up || goal === 1 && !up && film.getBoundingClientRect().bottom > window.innerHeight * .6);
      film.style.setProperty('--end', clamp((cur - .9) * 10, 0, 1).toFixed(2));
    }
    function progress() { const r = film.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - window.innerHeight), 0, 1); }
    function tick(now) {
      raf = 0; if (!on || document.hidden) return;
      const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
      goal = progress(); cur += (goal - cur) * (1 - Math.exp(-dt * 9)); if (Math.abs(goal - cur) < .0004) cur = goal;
      qx += (px - qx) * .05; qy += (py - qy) * .05;
      if (cv.clientWidth !== W || cv.clientHeight !== H) size();
      if (W) { paint(now, dt); story(); }
      raf = requestAnimationFrame(tick);
    }
    const start = () => { if (!raf && !still) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    size();
    load('base').then(() => {
      if (still) { const p = () => { size(); if (W) paint(0, 0); }; p(); window.addEventListener('resize', p); return; }
      film.classList.add('open'); cur = progress(); start();
      // every 8th flight frame first, so a quick scroll already has the whole move; then the idle cape; then the gaps
      const all = Array.from({ length: SCRUB }, (_, i) => i); const step = (n, m) => all.filter((i) => i % n === 0 && !(m && i % m === 0)).map((i) => nn('s-', i));
      const queue = [...step(8), nn('s-', SCRUB - 1), ...Array.from({ length: LOOP }, (_, i) => nn('loop-', i)), ...step(4, 8), ...step(2, 4), ...step(1, 2)];
      const lane = async () => { while (queue.length) await load(queue.shift()); };
      for (let i = 0; i < 6; i++) lane();
    });
    if (still) return;
    new IntersectionObserver((es) => { on = es[es.length - 1].isIntersecting; if (on) start(); else root.classList.remove('hdr-away'); }).observe(film);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
    window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { px = .5 - e.clientX / window.innerWidth; py = .5 - e.clientY / window.innerHeight; } }, { passive: true });
  })();

  // ================================================================== a film cut between views
  let first = true;
  document.addEventListener('viewchange', () => {
    if (first || calm()) { first = false; return; }
    const w = document.createElement('div'); w.className = 'cut'; w.setAttribute('aria-hidden', 'true');
    document.body.appendChild(w); setTimeout(() => w.remove(), 750);
  });

  // ================================================================== reveals, counters, beam
  if (!calm() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target); e.target.classList.add('in');
      setTimeout(() => e.target.classList.remove('rv', 'in'), 1500);
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    $$('.sec-head, .demo-head-copy, .skill, .pj-index a, .edu > div, .demo-jump a, .facts, .role-head, .ai-note, .proj > div, .gal, .arch, .contact, .footage, .player').forEach((el) => {
      const i = Array.from(el.parentElement.children).indexOf(el);
      el.style.setProperty('--rd', `${Math.min(i, 5) * 60}ms`); el.classList.add('rv'); io.observe(el);
    });
    const cnt = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      cnt.unobserve(e.target);
      const el = e.target; const full = el.textContent; const m = full.match(/\d+/); const to = +m[0]; const t0 = performance.now();
      (function step(now) { const k = clamp((now - t0) / 1100, 0, 1); el.textContent = k < 1 ? full.replace(m[0], String(Math.round(to * ease(k)))) : full; if (k < 1) requestAnimationFrame(step); })(t0);
    }), { threshold: 0.6 });
    $$('.proof b, .figs b').forEach((b) => { const m = b.textContent.match(/\d+/); if (m && +m[0] > 9) cnt.observe(b); });
  }
  const bar = $('.beam'); const proj = $('.proj'); let sq = 0;
  function onScroll() {
    sq = 0;
    const max = root.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? clamp(window.scrollY / max, 0, 1) : 0})`;
    const r = proj.getBoundingClientRect();
    if (r.height) proj.style.setProperty('--fill', clamp((window.innerHeight * 0.7 - r.top) / r.height, 0, 1).toFixed(3));
  }
  window.addEventListener('scroll', () => { if (!sq) sq = requestAnimationFrame(onScroll); }, { passive: true });
  onScroll();
})();
