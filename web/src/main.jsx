import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-stone/theme.css';
import '@astryxdesign/theme-stone/fonts.css';
import './film.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Theme } from '@astryxdesign/core/theme';
import { stoneTheme } from '@astryxdesign/theme-stone/built';
import { Button } from '@astryxdesign/core/Button';
import { APPS } from './apps.js';
import { AppWindow, PageWindow } from './ui.jsx';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gl = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
const Icon = ({ d }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d={d} /></svg>;
const PLAY = 'M7 4.5v15l12.5-7.5z', PAUSE = 'M6.5 5h4v14h-4zM13.5 5h4v14h-4z';

function App() {
  const cv = useRef(null), film = useRef(null), track = useRef(null), rail = useRef(null), back = useRef(null);
  const wasPlaying = useRef(false), nextTimer = useRef(null), modeRef = useRef('load'), openRef = useRef(-1), pageRef = useRef(null);
  const [load, setLoad] = useState(0), [loadStage, setLoadStage] = useState('Setting the scene'), [flat, setFlat] = useState(() => !gl()), [mode, setMode] = useState('load'), [shot, setShot] = useState(null), [i, setI] = useState(-1), [playing, setPlaying] = useState(true);
  const [open, setOpen] = useState(-1), [page, setPage] = useState(null), [sel, setSel] = useState(-1), [shots, setShots] = useState([]), [skipEarly, setSkipEarly] = useState(false), [act, setAct] = useState('village'), [cutPulse, setCutPulse] = useState(null);
  const skipEarlyRef = useRef(false), cutTimer = useRef(null);
  modeRef.current = mode; openRef.current = open; pageRef.current = page;

  const applyHash = useCallback((h, F, isInit = false) => {
    if (!F) return;
    if (h === 'apps' || APPS.some(a => a.id === h)) {
      clearTimeout(nextTimer.current);
      setPage(null);
      F.enterHub(true);
      const k = APPS.findIndex(a => a.id === h);
      if (k >= 0) {
        F.sel = k;
        setSel(k);
        setOpen(k);
        requestAnimationFrame(() => { back.current = document.getElementById('app-' + h); });
      } else {
        F.sel = -1; setSel(-1); setOpen(-1);
      }
      return true;
    }
    if (['about', 'resume', 'contact'].includes(h)) {
      setOpen(-1); setSel(-1);
      if (isInit || !F.set) F.go(0);
      if (!isInit) wasPlaying.current = F.playing;
      else wasPlaying.current = false;
      F.pause(); setPlaying(false); setPage(h);
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    if (flat) { setMode('hub'); return; } let dead = false;
    let F = null;
    (async () => {
      try {
        const { Film, SHOTS } = await import('./film.js');
        await document.fonts?.load('700 40px Montserrat').catch(() => { });
        if (dead || !cv.current) return;
        F = film.current = window.FILM = new Film(cv.current, APPS.map(a => ({ ...a, thumb: `assets/demo/${a.thumb}-md.webp` })), 'assets/film3d/', {
          progress: (p, label) => { if (!dead) { setLoad(p); if (label) setLoadStage(label); } },
          shot: (n, s) => { if (!dead) { setI(n); setShot(s); setMode('film'); } },
          act: a => { if (!dead) setAct(a); },
          cut: (style, dur) => { if (!dead) { clearTimeout(cutTimer.current); setCutPulse({ style, dur, k: Math.random() }); cutTimer.current = setTimeout(() => setCutPulse(null), dur * 1000 + 80); } },
          end: () => { if (!dead) { setMode('hub'); setShot(null); setPlaying(true); setAct('future'); } },
          pick: n => { if (!dead) setSel(n); },
          open: n => { if (!dead) setOpen(n); },
          hover() { },
          tick: (n, u) => { const e = track.current?.children[n]?.firstChild; if (e) e.style.transform = `scaleX(${u})`; }
        }, { calm });
        await F.load(); if (dead) { F.dispose?.(); return; } setShots(SHOTS);
        const h = skipEarlyRef.current ? 'apps' : location.hash.slice(1);
        if (calm && !['about', 'resume', 'contact'].includes(h) && !APPS.some(a => a.id === h)) {
          F.enterHub(true);
        } else if (!applyHash(h, F, true)) {
          F.play();
        }
      } catch (e) { console.error(e); if (!dead) { setFlat(true); setMode('hub'); } }
    })();
    return () => { dead = true; clearTimeout(nextTimer.current); clearTimeout(cutTimer.current); F?.dispose?.(); if (film.current === F) film.current = null; };
  }, []);

  useEffect(() => {
    const onHash = () => {
      const F = film.current, h = location.hash.slice(1);
      if (flat) {
        if (APPS.some(a => a.id === h)) { const k = APPS.findIndex(a => a.id === h); setPage(null); setSel(k); setOpen(k); }
        else if (['about', 'resume', 'contact'].includes(h)) { setOpen(-1); setPage(h); }
        else if (h === 'apps') { setOpen(-1); setPage(null); setSel(-1); }
        return;
      }
      if (!F?.ready) return;
      applyHash(h, F, false);
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, [flat, applyHash]);

  const toggle = useCallback(() => { const F = film.current; if (!F) return; F.playing ? F.pause() : F.play(); setPlaying(F.playing); }, []);
  useEffect(() => { const F = film.current; if (F) F.covered = open >= 0 || (!!page && mode === 'hub'); }, [open, page, mode]);
  useEffect(() => {
    const k = e => {
      if (openRef.current >= 0 || pageRef.current || e.target.closest('button,a,input,dialog')) return;
      if (e.code === 'Space' && mode === 'film') { e.preventDefault(); toggle(); }
      else if (mode === 'film' && film.current && shots.length) {
        if (e.key === 'ArrowRight') { e.preventDefault(); const n = Math.min(shots.length - 1, film.current.i + 1); film.current.go(n); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); const n = Math.max(0, film.current.i - 1); film.current.go(n); }
      }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [mode, shots.length, toggle]);

  const pick = n => { clearTimeout(nextTimer.current); back.current = document.activeElement; if (flat || calm) { setSel(n); setOpen(n); return; } film.current.pick(n); };
  const close = () => { clearTimeout(nextTimer.current); setOpen(-1); setSel(-1); film.current?.release?.(); requestAnimationFrame(() => { if (back.current && rail.current?.contains(back.current)) back.current.focus(); }); };
  const next = () => { const n = (open + 1) % APPS.length; setOpen(-1); film.current?.release?.(); clearTimeout(nextTimer.current); nextTimer.current = setTimeout(() => { if (openRef.current < 0 && !pageRef.current) pick(n); }, 120); };
  const show = p => {
    clearTimeout(nextTimer.current);
    if (mode === 'film' && film.current) { wasPlaying.current = film.current.playing; film.current.pause(); setPlaying(false); }
    else wasPlaying.current = false;
    setPage(p);
  };
  const hidePage = () => {
    setPage(null);
    if (mode === 'film' && wasPlaying.current && film.current) { film.current.play(); setPlaying(true); }
    wasPlaying.current = false;
  };
  const skipFromLoad = () => { skipEarlyRef.current = true; setSkipEarly(true); if (film.current?.ready) { film.current.enterHub(true); } };
  useEffect(() => { if (sel >= 0) rail.current?.children[sel]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); }, [sel]);
  const ch = shots.map((s, n) => [s.chapter, n]).filter(c => c[0]);
  return <main className={`stage ${mode} act-${act} ${flat ? 'flat' : ''} ${sel >= 0 ? 'busy' : ''} ${!playing && mode === 'film' ? 'paused' : ''}`}>
    {!flat && <canvas ref={cv} role="img" aria-label="Animated 3D film of Harshal’s story. The captions below tell it in words." />}
    {cutPulse && <div key={cutPulse.k} className={`cut-veil s${cutPulse.style}`} style={{ animationDuration: `${cutPulse.dur}s` }} aria-hidden="true" />}
    <header className="top"><h1 className="who"><b>Harshal Pawar</b><span>QA engineer, banking and payments</span></h1>
      <nav aria-label="More"><Button label="About" variant="ghost" onClick={() => show('about')} /><Button label="Resume" variant="ghost" onClick={() => show('resume')} /><Button label="Contact" variant="secondary" onClick={() => show('contact')} /></nav></header>
    {mode === 'load' && <div className="loading" role="status"><p className="eyebrow">A short 3D film</p><p className="title">From Chiplun to code</p><div className="bar"><i style={{ transform: `scaleX(${load})` }} /></div><span className="load-meta">{skipEarly ? 'Opening his apps…' : `${loadStage}, ${Math.round(load * 100)}%`}</span><div className="load-skip"><Button label="Skip to his apps" variant="secondary" size="lg" onClick={skipFromLoad} /></div></div>}
    {mode === 'film' && shot && <>
      {shot.title && <div className="film-title" key="t"><span className="eyebrow">Konkan · Panvel · 2050</span><p className="title">From Chiplun to code</p><i className="rule" /></div>}
      {shot.big && <p className="cgpa" key="c"><b>{shot.big[0]}</b> {shot.big[1]}</p>}
      <div className="deck">{shot.credit && <p className="credit">{shot.credit}</p>}<p className="cap" key={i} aria-live="polite">{shot.cap}</p>
        <div className="ctl"><Button label={playing ? 'Pause' : 'Play'} isIconOnly variant="ghost" size="lg" icon={<Icon d={playing ? PAUSE : PLAY} />} onClick={toggle} />
          <div className="track" ref={track}>{shots.map((s, n) => { const c = [...ch].reverse().find(x => x[1] <= n); return <button key={n} className={n < i ? 'done' : n === i ? 'now' : ''} onClick={() => { film.current.go(n); if (!film.current.playing) toggle(); }} aria-label={`${c ? c[0] : 'Scene'}, scene ${n + 1}`} aria-current={n === i || undefined}><i />{s.chapter && <span>{s.chapter}</span>}</button>; })}</div>
          <Button label="Skip to his apps" variant="secondary" size="lg" onClick={() => film.current.enterHub()} /></div></div></>}
    {mode === 'hub' && <div className="hub">
      <div className="hub-line"><p className="cap" aria-live="polite">{sel >= 0 ? APPS[sel].name : flat ? 'The apps he built' : calm ? 'Pick an app to explore.' : 'Pick an app. He will jump to it.'}</p>{!flat && <Button label="Watch the film" variant="ghost" icon={<Icon d={PLAY} />} onClick={() => { clearTimeout(nextTimer.current); setSel(-1); setOpen(-1); film.current.go(0); film.current.play(); setPlaying(true); }} />}</div>
      <div className="rail" ref={rail} role="group" aria-label="His apps">{APPS.map((a, n) => <button key={a.id} id={'app-' + a.id} data-testid={'app-' + a.id} className={n === sel ? 'on' : ''} style={{ '--app': a.color }} onClick={() => pick(n)}>{flat && <img src={`assets/demo/${a.thumb}-md.webp`} alt="" loading="lazy" />}<b>{a.short}</b><span>{a.kind}</span></button>)}</div></div>}
    <AppWindow app={APPS[open]} next={APPS[(open + 1) % APPS.length]} onClose={close} onNext={next} />
    <PageWindow page={page} onClose={hidePage} />
  </main>;
}
createRoot(document.getElementById('root')).render(<Theme theme={stoneTheme} mode="dark"><App /></Theme>);
