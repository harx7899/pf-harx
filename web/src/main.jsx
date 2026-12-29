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
  const [load, setLoad] = useState(0), [flat, setFlat] = useState(() => !gl()), [mode, setMode] = useState('load'), [shot, setShot] = useState(null), [i, setI] = useState(-1), [playing, setPlaying] = useState(true);
  const [open, setOpen] = useState(-1), [page, setPage] = useState(null), [sel, setSel] = useState(-1), [shots, setShots] = useState([]);
  useEffect(() => {
    if (flat) { setMode('hub'); return; } let dead = false;
    (async () => {
      try {
        const { Film, SHOTS } = await import('./film.js'); await document.fonts?.load('700 40px Montserrat').catch(() => { });
        const F = film.current = window.FILM = new Film(cv.current, APPS.map(a => ({ ...a, thumb: `assets/demo/${a.thumb}-md.webp` })), 'assets/film3d/', {
          progress: p => setLoad(p), shot: (n, s) => { setI(n); setShot(s); setMode('film'); }, end: () => { setMode('hub'); setShot(null); setPlaying(true); }, pick: n => setSel(n), open: n => setOpen(n), hover() { },
          tick: (n, u) => { const e = track.current?.children[n]?.firstChild; if (e) e.style.transform = `scaleX(${u})`; } });
        await F.load(); if (dead) return; setShots(SHOTS); const h = location.hash.slice(1);
        if (calm || h === 'apps' || APPS.some(a => a.id === h)) { F.enterHub(true); const k = APPS.findIndex(a => a.id === h); if (k >= 0) { setSel(k); setOpen(k); } } else F.play();
        if (['about', 'resume', 'contact'].includes(h)) { setPage(h); F.pause(); setPlaying(false); }
      } catch (e) { console.error(e); if (!dead) { setFlat(true); setMode('hub'); } }
    })(); return () => { dead = true; };
  }, []);
  const toggle = useCallback(() => { const F = film.current; if (!F) return; F.playing ? F.pause() : F.play(); setPlaying(F.playing); }, []);
  useEffect(() => { document.documentElement.style.setProperty('--win', open >= 0 ? APPS[open].color : '#ffb35c'); }, [open]);
  useEffect(() => { const F = film.current; if (F) F.covered = open >= 0 || (!!page && mode === 'hub'); }, [open, page, mode]);
  useEffect(() => { const k = e => { if (e.code === 'Space' && mode === 'film' && !page && !e.target.closest('button,a,input')) { e.preventDefault(); toggle(); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [mode, page]);
  const pick = n => { back.current = document.activeElement; if (flat || calm) { setSel(n); setOpen(n); return; } film.current.pick(n); };
  const close = () => { setOpen(-1); setSel(-1); film.current?.release?.(); requestAnimationFrame(() => rail.current?.contains(back.current) && back.current.focus()); };
  const next = () => { const n = (open + 1) % APPS.length; setOpen(-1); film.current?.release?.(); setTimeout(() => pick(n), 120); };
  const show = p => { if (mode === 'film' && film.current?.playing) { film.current.pause(); setPlaying(false); setPage(p); show.resume = true; } else setPage(p); };
  const hidePage = () => { setPage(null); if (mode === 'film' && !playing) { film.current.play(); setPlaying(true); } };
  useEffect(() => { if (sel >= 0) rail.current?.children[sel]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); }, [sel]);
  const ch = shots.map((s, n) => [s.chapter, n]).filter(c => c[0]);
  return <main className={`stage ${mode} ${flat ? 'flat' : ''} ${sel >= 0 ? 'busy' : ''}`}>
    {!flat && <canvas ref={cv} role="img" aria-label="Animated 3D film of Harshal’s story. The captions below tell it in words." />}
    <header className="top"><h1 className="who"><b>Harshal Pawar</b><span>QA engineer, banking and payments</span></h1>
      <nav aria-label="More"><Button label="About" variant="ghost" onClick={() => show('about')} /><Button label="Resume" variant="ghost" onClick={() => show('resume')} /><Button label="Contact" variant="secondary" onClick={() => show('contact')} /></nav></header>
    {mode === 'load' && <div className="loading" role="status"><p className="title">From Chiplun to code</p><div className="bar"><i style={{ transform: `scaleX(${load})` }} /></div><span>Setting the scene, {Math.round(load * 100)}%</span></div>}
    {mode === 'film' && shot && <>
      {shot.title && <p className="title film-title" key="t">From Chiplun to code</p>}
      {shot.big && <p className="cgpa" key="c"><b>{shot.big[0]}</b> {shot.big[1]}</p>}
      <div className="deck">{shot.credit && <p className="credit">{shot.credit}</p>}<p className="cap" key={i} aria-live="polite">{shot.cap}</p>
        <div className="ctl"><Button label={playing ? 'Pause' : 'Play'} isIconOnly variant="ghost" size="lg" icon={<Icon d={playing ? PAUSE : PLAY} />} onClick={toggle} />
          <div className="track" ref={track}>{shots.map((s, n) => { const c = [...ch].reverse().find(x => x[1] <= n); return <button key={n} className={n < i ? 'done' : n === i ? 'now' : ''} onClick={() => { film.current.go(n); if (!film.current.playing) toggle(); }} aria-label={`${c[0]}, scene ${n + 1}`} aria-current={n === i || undefined}><i />{s.chapter && <span>{s.chapter}</span>}</button>; })}</div>
          <Button label="Skip to his apps" variant="secondary" size="lg" onClick={() => film.current.enterHub()} /></div></div></>}
    {mode === 'hub' && <div className="hub">
      <div className="hub-line"><p className="cap" aria-live="polite">{sel >= 0 ? APPS[sel].name : flat ? 'The apps he built' : 'Pick an app. He will jump to it.'}</p>{!flat && <Button label="Watch the film" variant="ghost" icon={<Icon d={PLAY} />} onClick={() => { film.current.go(0); film.current.play(); setPlaying(true); }} />}</div>
      <div className="rail" ref={rail} role="group" aria-label="His apps">{APPS.map((a, n) => <button key={a.id} id={'app-' + a.id} data-testid={'app-' + a.id} className={n === sel ? 'on' : ''} style={{ '--app': a.color }} onClick={() => pick(n)}>{flat && <img src={`assets/demo/${a.thumb}-md.webp`} alt="" loading="lazy" />}<b>{a.short}</b><span>{a.kind}</span></button>)}</div></div>}
    <AppWindow app={APPS[open]} next={APPS[(open + 1) % APPS.length]} onClose={close} onNext={next} />
    <PageWindow page={page} onClose={hidePage} />
  </main>;
}
createRoot(document.getElementById('root')).render(<Theme theme={stoneTheme} mode="dark"><App /></Theme>);
