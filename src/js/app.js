/* app.js - page behaviour: views, theme, copy, the hero rosette and showreel, galleries, the full-size viewer
   and the step-by-step demos of the real apps (frames and click targets come from demos.js). */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* not remembered */ } },
  };

  // ================================================================== toast + copy
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.h);
    toast.h = setTimeout(() => t.classList.remove('show'), 2400);
  }
  function selectText(el) {
    try { const r = document.createRange(); r.selectNodeContents(el); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) { /* ignore */ }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    const text = b.dataset.copy;
    const target = document.getElementById(b.dataset.copyTarget);
    const fallback = () => { if (target) selectText(target); toast('Address selected. Copy it with your keyboard or long-press.'); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => toast('Email address copied'), fallback);
      else fallback();
    } catch (err) { fallback(); }
  });

  // ================================================================== sliding thumbs and indicators
  /** Move an indicator element to sit under / behind `target` (inset px on each side). First placement does not animate. */
  function place(el, target, inset, container) {
    if (!el || !target || !target.offsetWidth) return;
    const first = !container.classList.contains('ready');
    if (first) el.style.transition = 'none';
    el.style.width = `${target.offsetWidth - 2 * inset}px`;
    el.style.transform = `translateX(${target.offsetLeft + inset}px)`;
    if (first) { void el.offsetWidth; el.style.transition = ''; container.classList.add('ready'); }
  }
  const activeIn = (el) => $('[aria-checked="true"], [aria-selected="true"]', el);
  function syncThumb(tgl) { place($('.tgl-thumb', tgl), activeIn(tgl), 0, tgl); }
  function syncNav() {
    const nav = $('.hdr-nav');
    const a = $('a[aria-current="page"]', nav);
    if (a) place($('.nav-ind', nav), a, 0, nav);
  }
  function syncAll() { $$('.tgl').forEach(syncThumb); syncNav(); }
  let resizeT;
  window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(syncAll, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncAll).catch(() => {});

  /** Arrow keys move the selection inside a radio group / tab list (roving tabindex). */
  function arrowKeys(group, items, select) {
    group.addEventListener('keydown', (e) => {
      const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      if (!(e.key in keys) && e.key !== 'Home' && e.key !== 'End') return;
      const list = items();
      const cur = list.findIndex((b) => b.getAttribute('aria-checked') === 'true' || b.getAttribute('aria-selected') === 'true');
      let n = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : (cur + keys[e.key] + list.length) % list.length;
      if (n < 0) n = 0;
      e.preventDefault();
      select(n);
      list[n].focus();
    });
  }

  // ================================================================== theme (the new theme spreads out from the button)
  const rootEl = document.documentElement;
  const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');
  /** The theme on screen: an explicit choice, or else the device setting. */
  const effectiveTheme = () => (rootEl.dataset.theme === 'light' || rootEl.dataset.theme === 'dark' ? rootEl.dataset.theme : darkMQ.matches ? 'dark' : 'light');
  function themeChanged() {
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', effectiveTheme() === 'light' ? '#f3f5f1' : '#0a0b12');
    document.dispatchEvent(new Event('themechange'));
  }
  function setTheme(t) {
    rootEl.dataset.theme = t;
    store.set('theme', t);
    themeChanged();
  }
  if (darkMQ.addEventListener) darkMQ.addEventListener('change', themeChanged);
  $('#theme-btn').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const next = effectiveTheme() === 'light' ? 'dark' : 'light';
    btn.classList.add('spin');
    setTimeout(() => btn.classList.remove('spin'), 520);
    if (!document.startViewTransition || reduceMotion()) { setTheme(next); return; }
    const r = btn.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    let vt;
    try { vt = document.startViewTransition(() => setTheme(next)); } catch (err) { setTheme(next); return; }
    vt.ready.then(() => {
      rootEl.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 620, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => { /* theme already applied */ });
  });

  // ================================================================== views
  const VIEWS = ['profile', 'demos', 'resume'];
  const ALIAS = { simulator: 'demos' };   // links shared before the demos replaced the browser simulator
  let current = null;
  let lastTarget = null;

  function show(view, section) {
    if (current !== view) {
      VIEWS.forEach((v) => { $('#view-' + v).hidden = v !== view; });
      $$('.hdr-nav a').forEach((a) => { if (a.dataset.go === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      const el = $('#view-' + view);
      el.classList.remove('view-anim');
      void el.offsetWidth;
      if (!reduceMotion()) el.classList.add('view-anim');
      if (current === 'demos') Demos.pauseAll();
      current = view;
      Reel.visible(view === 'profile');
      requestAnimationFrame(syncAll);
    }
    const target = section && document.getElementById(section);
    if (target) requestAnimationFrame(() => target.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' }));
    else window.scrollTo(0, 0);
  }

  function route(target) {
    target = ALIAS[target] || target;
    lastTarget = target;
    if (VIEWS.includes(target)) return show(target);
    const el = target && document.getElementById(target);
    if (el) {
      const view = (el.closest('.view') || {}).id;
      if (view) return show(view.replace('view-', ''), target);
      if (target === 'main') { el.setAttribute('tabindex', '-1'); el.focus(); return; }
    }
    show('profile');
  }

  function go(target) {
    if (location.hash.slice(1) === target) { route(target); return; }
    try { location.hash = target; } catch (e) { route(target); return; }
    setTimeout(() => { if (lastTarget !== target) route(target); }, 60);   // some embedded viewers ignore hash changes
  }

  // Capture phase, and no defaultPrevented check: an embedding host that pre-handles link clicks must not stop view changes.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-go]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    e.preventDefault();
    go(a.dataset.to || a.dataset.go);
  }, true);
  window.addEventListener('hashchange', () => route(location.hash.slice(1)));

  // ================================================================== guilloche rosette behind the hero
  // Security-printing pattern: bands of sine-modulated rings; two phase-shifted families per band weave the mesh.
  // Drawn once per size / theme; CSS turns the canvas slowly.
  const Rosette = (() => {
    const cv = $('#rosette');
    if (!cv || !cv.getContext) return { draw() {} };
    let queued = 0;
    const BANDS = [   // [inner, outer] as a share of the radius, rings, waves per turn, amplitude, ink, two families?
      [0.08, 0.24, 14, 10, 0.05, 1, true],
      [0.30, 0.46, 18, 24, 0.034, 1, true],
      [0.53, 0.68, 16, 36, 0.026, 2, true],
      [0.75, 0.93, 22, 64, 0.016, 1, false],
    ];
    function ring(ctx, r0, amp, n, phase) {
      const steps = Math.max(360, n * 14);
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const r = r0 + amp * Math.sin(n * t + phase);
        if (i) ctx.lineTo(r * Math.cos(t), r * Math.sin(t)); else ctx.moveTo(r * Math.cos(t), r * Math.sin(t));
      }
      ctx.stroke();
    }
    function draw() {
      queued = 0;
      const size = cv.clientWidth;
      if (!size) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const px = Math.round(size * dpr);
      if (cv.width !== px) { cv.width = px; cv.height = px; }
      const ctx = cv.getContext('2d');
      const cs = getComputedStyle(rootEl);
      const dark = effectiveTheme() === 'dark';
      const inks = { 1: cs.getPropertyValue('--accent').trim(), 2: cs.getPropertyValue('--accent-2').trim() };
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.translate(size / 2, size / 2);
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
      ctx.lineWidth = Math.max(0.55, size / 1700);
      const R = size / 2;
      BANDS.forEach(([a, b, count, n, amp, ink, woven], bi) => {
        ctx.strokeStyle = inks[ink];
        ctx.globalAlpha = (dark ? 0.34 : 0.28) * (bi === 3 ? 0.7 : 1);
        for (let k = 0; k < count; k++) {
          const r0 = R * (a + ((b - a) * k) / (count - 1));
          ring(ctx, r0, R * amp, n, k * 0.21);
          if (woven) ring(ctx, r0, R * amp, n, Math.PI - k * 0.21);
        }
      });
    }
    window.addEventListener('resize', () => { if (!queued) queued = requestAnimationFrame(draw); });
    document.addEventListener('themechange', draw);
    return { draw };
  })();

  // ================================================================== hero showreel: the three real apps in turn
  const Reel = (() => {
    const reel = $('#reel');
    if (!reel) return { visible() {} };
    const imgs = $$('.reel-screen img', reel);
    const btns = $$('.reel-apps button', reel);
    const MS = 5000;
    let at = 0;
    let timer = 0;
    let shown = true;
    let held = false;
    reel.style.setProperty('--reel-ms', `${MS}ms`);
    function pick(i) {
      at = i;
      imgs.forEach((im, j) => im.classList.toggle('on', j === i));
      btns.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
      $('#reel-title').textContent = $('b', btns[i]).textContent;
      schedule();
    }
    function schedule() {
      clearTimeout(timer);
      if (shown && !held && !reduceMotion()) timer = setTimeout(() => pick((at + 1) % imgs.length), MS);
    }
    function hold(on) { held = on; reel.classList.toggle('paused', on); schedule(); }
    btns.forEach((b, i) => b.addEventListener('click', () => pick(i)));
    reel.addEventListener('mouseenter', () => hold(true));
    reel.addEventListener('mouseleave', () => hold(false));
    reel.addEventListener('focusin', () => hold(true));
    reel.addEventListener('focusout', () => hold(false));
    document.addEventListener('visibilitychange', () => { shown = !document.hidden && current === 'profile'; schedule(); });
    if (reduceMotion()) reel.classList.add('paused');
    return { visible(on) { shown = on; schedule(); } };
  })();

  // ================================================================== skills highlight toggles
  (() => {
    const group = $('#skill-tgl');
    const grid = $('#skills-grid');
    $$('.skill ul', grid).forEach((ul) => $$('li', ul).forEach((li, i) => li.style.setProperty('--i', i)));
    group.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-k]');
      if (!b) return;
      const k = b.dataset.k;
      $$('button', group).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      grid.classList.toggle('focus', k !== 'all');
      $$('.skill', grid).forEach((s) => {
        s.classList.remove('lit', 'wave');
        if (reduceMotion() && k === 'all') return;
        void s.offsetWidth;
        if (k === 'all') s.classList.add('wave');
        else if (s.dataset.k === k) s.classList.add('lit');
      });
    });
  })();

  // ================================================================== project story tabs
  (() => {
    const group = $('#proj-tgl');
    const tabs = $$('[role=tab]', group);
    const panelOf = (t) => document.getElementById(t.getAttribute('aria-controls'));
    function select(i) {
      const prev = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
      tabs.forEach((t, j) => { const on = j === i; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; panelOf(t).hidden = !on; });
      const p = panelOf(tabs[i]);
      p.classList.remove('enter-l', 'enter-r');
      if (prev !== i && !reduceMotion()) { void p.offsetWidth; p.classList.add(i > prev ? 'enter-r' : 'enter-l'); }
      syncThumb(group);
    }
    tabs.forEach((t, i) => t.addEventListener('click', () => select(i)));
    arrowKeys(group, () => tabs, select);
  })();

  // ================================================================== full-size viewer (screenshot galleries and demo steps share it)
  const Viewer = (() => {
    const lb = $('#lb');
    const img = $('#lb-img');
    let items = [];
    let at = 0;
    let title = '';
    let opener = null;
    let onStep = null;
    function render() {
      const it = items[at];
      img.src = it.src;
      img.width = it.w;
      img.height = it.h;
      img.alt = it.alt;
      $('#lb-cap').textContent = it.cap;
      $('#lb-title').textContent = `${title} · ${at + 1} / ${items.length}`;
    }
    function step(d) {
      at = (at + d + items.length) % items.length;
      render();
      if (onStep) onStep(at);
    }
    function closed() {
      rootEl.classList.remove('lb-open');
      lb.classList.remove('fallback');
      if (opener) opener.focus();
    }
    function close() {
      if (lb.classList.contains('fallback') || typeof lb.close !== 'function') { lb.removeAttribute('open'); closed(); } else lb.close();
    }
    lb.addEventListener('close', closed);
    lb.addEventListener('click', (e) => { if (e.target === lb) close(); });    // a click on the backdrop
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'Escape' && lb.classList.contains('fallback')) close();
    });
    $('#lb-prev').addEventListener('click', () => step(-1));
    $('#lb-next').addEventListener('click', () => step(1));
    $('#lb-close').addEventListener('click', close);
    return {
      /** items: [{src, w, h, alt, cap}]; onStep(i) keeps the page in step with the viewer. */
      open(list, i, name, from, cb) {
        items = list; at = i; title = name; opener = from; onStep = cb;
        render();
        try { lb.showModal(); } catch (e) { lb.setAttribute('open', ''); lb.classList.add('fallback'); }
        rootEl.classList.add('lb-open');
        $('#lb-close').focus();
      },
    };
  })();

  // ================================================================== project screenshots: thumbnails swap the big shot; the big shot opens the viewer
  (() => {
    const shotUrl = (b, size) => `assets/shots/${b.dataset.shot}-${size}.webp`;
    function pick(gal, i) {
      const thumbs = $$('.gal-thumbs button', gal);
      const b = thumbs[i];
      thumbs.forEach((t) => t.setAttribute('aria-pressed', String(t === b)));
      const img = $('.gal-open img', gal);
      img.srcset = `${shotUrl(b, 'md')} 1100w, ${shotUrl(b, 'lg')} 1920w`;
      img.src = shotUrl(b, 'md');
      img.width = Number(b.dataset.w);
      img.height = Number(b.dataset.h);
      img.alt = b.dataset.alt;
      img.classList.remove('swap');
      if (!reduceMotion()) { void img.offsetWidth; img.classList.add('swap'); }
      $('figcaption', gal).textContent = b.dataset.cap;
      gal.dataset.at = String(i);
    }
    $$('.gal').forEach((gal) => {
      const thumbs = $$('.gal-thumbs button', gal);
      thumbs.forEach((b, i) => b.addEventListener('click', () => pick(gal, i)));
      $('.gal-open', gal).addEventListener('click', (e) => {
        const list = thumbs.map((b) => ({ src: shotUrl(b, 'lg'), w: Number(b.dataset.w), h: Number(b.dataset.h), alt: b.dataset.alt, cap: b.dataset.cap }));
        Viewer.open(list, Number(gal.dataset.at || 0), $('h3', gal.closest('.pj')).textContent, e.currentTarget, (i) => pick(gal, i));
      });
    });
  })();

  // ================================================================== demos of the real apps: recorded screens + the next click
  const Demos = (() => {
    const DATA = window.DEMOS || {};
    const NAMES = { iso: 'ISO 8583 Simulator', sms: 'SMS Automation Studio', spx: 'SP Executor' };
    const STEP_MS = 4200;
    const players = [];
    const url = (s, size) => `assets/demo/${s.img}-${size}.webp`;
    const ICON = {
      prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
      next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>',
      play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z"/></svg>',
      pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
      full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>',
    };

    function build(el) {
      const key = el.dataset.demo;
      const steps = DATA[key];
      if (!steps) return;
      const name = NAMES[key] || key;
      el.tabIndex = 0;
      el.setAttribute('role', 'region');
      el.setAttribute('aria-label', `${name} demo, ${steps.length} steps. Use the arrow keys to move between steps.`);
      el.innerHTML = `
        <div class="pl-stage">
          <img alt="" width="${steps[0].w}" height="${steps[0].h}" decoding="async" sizes="(max-width: 1272px) calc(100vw - 34px), 1200px">
          <button class="pl-hot" type="button"><span class="pl-tip"></span></button>
          <span class="pl-done" hidden>End of the demo</span>
        </div>
        <div class="pl-foot">
          <div class="pl-steps" role="group" aria-label="Steps">${steps.map((s, i) => `<button type="button" aria-label="Step ${i + 1}: ${esc(s.title)}"></button>`).join('')}</div>
          <div class="pl-row">
            <div class="pl-cap" aria-live="polite">
              <span class="pl-num"></span><h3></h3><p class="pl-text"></p><p class="pl-next"></p>
            </div>
            <div class="pl-ctrl">
              <button class="icon-btn pl-prev" type="button" aria-label="Previous step">${ICON.prev}</button>
              <button class="btn btn-sm pl-play" type="button" aria-pressed="false">${ICON.play}<span>Play</span></button>
              <button class="icon-btn pl-next-btn" type="button" aria-label="Next step">${ICON.next}</button>
              <button class="icon-btn pl-full" type="button" aria-label="View this screen full size">${ICON.full}</button>
            </div>
          </div>
        </div>`;
      const p = { el, key, name, steps, at: -1, playing: false, timer: 0 };
      const img = $('.pl-stage img', el);
      const hot = $('.pl-hot', el);
      const segs = $$('.pl-steps button', el);
      const playBtn = $('.pl-play', el);

      function preload(i) {
        if (i >= steps.length) return;
        const im = new Image();
        im.sizes = img.sizes;
        im.srcset = `${url(steps[i], 'md')} 1100w, ${url(steps[i], 'lg')} 1920w`;
        im.src = url(steps[i], 'md');
      }
      function render(i, animate) {
        const s = steps[i];
        p.at = i;
        img.srcset = `${url(s, 'md')} 1100w, ${url(s, 'lg')} 1920w`;
        img.src = url(s, 'md');
        img.alt = `${name}, step ${i + 1}: ${s.title}`;
        img.classList.remove('swap');
        if (animate && !reduceMotion()) { void img.offsetWidth; img.classList.add('swap'); }
        if (s.hot) {
          const [x, y, w, h] = s.hot;
          Object.assign(hot.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
          hot.classList.toggle('below', y < 0.12);
          hot.classList.toggle('at-left', x + w / 2 < 0.16);
          hot.classList.toggle('at-right', x + w / 2 > 0.84);
          $('.pl-tip', hot).textContent = `Click ${s.action}`;
          hot.setAttribute('aria-label', `Next: ${s.action}`);
          hot.hidden = false;
        } else hot.hidden = true;
        $('.pl-done', el).hidden = i !== steps.length - 1;
        segs.forEach((b, j) => {
          b.classList.toggle('done', j < i);
          if (j === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
        });
        $('.pl-num', el).innerHTML = `${i + 1}<small>/${steps.length}</small>`;
        $('.pl-cap h3', el).textContent = s.title;
        $('.pl-text', el).textContent = s.text;
        $('.pl-next', el).textContent = s.action ? `Next: ${s.action}` : i < steps.length - 1 ? 'Next: wait for the run to finish' : 'Done. Replay, or open another app below.';
        $('.pl-next-btn', el).setAttribute('aria-label', i === steps.length - 1 ? 'Back to step 1' : 'Next step');
        preload(i + 1);
      }
      function setPlaying(on) {
        p.playing = on;
        clearTimeout(p.timer);
        playBtn.setAttribute('aria-pressed', String(on));
        playBtn.innerHTML = on ? `${ICON.pause}<span>Pause</span>` : `${ICON.play}<span>${p.at === steps.length - 1 ? 'Replay' : 'Play'}</span>`;
        if (on) {
          players.forEach((o) => { if (o !== p && o.playing) o.stop(); });
          if (p.at === steps.length - 1) render(0, true);
          tick();
        }
      }
      function tick() {
        clearTimeout(p.timer);
        if (!p.playing) return;
        p.timer = setTimeout(() => {
          if (p.at >= steps.length - 1) { setPlaying(false); return; }
          if (!hot.hidden && !reduceMotion()) {
            hot.classList.remove('press'); void hot.offsetWidth; hot.classList.add('press');
            p.timer = setTimeout(() => { render(p.at + 1, true); tick(); }, 450);
          } else { render(p.at + 1, true); tick(); }
        }, STEP_MS);
      }
      function goTo(i) {
        render(Math.max(0, Math.min(steps.length - 1, i)), true);
        if (p.playing) tick();
        if (!p.playing) playBtn.innerHTML = `${ICON.play}<span>${p.at === steps.length - 1 ? 'Replay' : 'Play'}</span>`;
      }
      hot.addEventListener('click', () => goTo(p.at + 1));
      segs.forEach((b, i) => b.addEventListener('click', () => goTo(i)));
      $('.pl-prev', el).addEventListener('click', () => goTo(p.at - 1));
      $('.pl-next-btn', el).addEventListener('click', () => goTo(p.at === steps.length - 1 ? 0 : p.at + 1));
      playBtn.addEventListener('click', () => setPlaying(!p.playing));
      $('.pl-full', el).addEventListener('click', (e) => {
        const list = steps.map((s, i) => ({ src: url(s, 'lg'), w: s.w, h: s.h, alt: `${name}, step ${i + 1}: ${s.title}`, cap: `${i + 1}. ${s.title}. ${s.text}` }));
        setPlaying(false);
        Viewer.open(list, p.at, name, e.currentTarget, (i) => render(i, false));
      });
      el.addEventListener('keydown', (e) => {
        if (e.target !== el) return;
        if (e.key === 'ArrowRight') { e.preventDefault(); goTo(p.at + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(p.at - 1); }
      });
      p.stop = () => setPlaying(false);
      render(0, false);
      players.push(p);
    }

    $$('.player[data-demo]').forEach(build);
    return { pauseAll() { players.forEach((p) => p.stop()); } };
  })();

  // ================================================================== boot
  const saved = store.get('theme');
  if (saved === 'light' || saved === 'dark') setTheme(saved); else themeChanged();   // both draw the rosette
  $('#year').textContent = String(new Date().getFullYear());
  route(location.hash.slice(1));
})();
