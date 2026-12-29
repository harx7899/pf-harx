/* Windows that open over the film: an app (demo + overview), about, resume, contact. Built with Astryx. */
import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Link } from '@astryxdesign/core/Link';
import { Token } from '@astryxdesign/core/Token';
import * as ME from './me.js';

const H = ({ children }) => <Heading level={3} className="h">{children}</Heading>;
/* one small line icon per app, for the window's badge */
const ICON = { iso: 'M4 8h13l-3-3M20 16H7l3 3', sms: 'M5 5h14v10H11l-4 4v-4H5zM9 10h6', api: 'M9 5 4 12l5 7M15 5l5 7-5 7', spx: 'M5 6c0-3 14-3 14 0v12c0 3-14 3-14 0zM5 6c0 3 14 3 14 0M5 12c0 3 14 3 14 0', auction: 'm8 9 5-5 5 5-5 5zM10.500 11.500 4 18M12 20h8', issues: 'M10.500 4a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13M15.500 15.500 20 20M10.500 7.500v3.500M10.500 13.700v.1', card: 'M4 6h16v12H4zM4 10h16M7 15h4', ibcb: 'm4 9 8-5 8 5zM6 9v8M10 9v8M14 9v8M18 9v8M4 20h16', dao: 'M12 4a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7M5 20c0-7 9-7 11-4M18 16v5M15.500 18.500h5' };
const Badge = ({ id }) => <span className="badge" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICON[id]} /></svg></span>;
const src = (s, z) => `assets/demo/${s.img}-${z}.webp`;

export function Demo({ app }) {
  const [i, setI] = useState(0), [auto, setAuto] = useState(false), s = app.steps[i], n = app.steps.length, last = i === n - 1, [big, setBig] = useState(false), box = useRef(null), [img, setImg] = useState(''), [turn, setTurn] = useState(0);
  const go = d => setI(v => Math.min(n - 1, Math.max(0, v + d)));
  useEffect(() => { const next = app.steps[i + 1]; if (next) new Image().src = src(next, innerWidth > 700 ? 'lg' : 'md'); if (!auto) return; if (last) { setAuto(false); return; } const t = setTimeout(() => go(1), 5200); return () => clearTimeout(t); }, [i, auto]);
  useEffect(() => { const b = box.current; if (b) { b.scrollLeft = s.hot ? s.hot[0] * b.scrollWidth - b.clientWidth / 2 : 0; b.scrollTop = s.hot ? s.hot[1] * b.scrollHeight - b.clientHeight / 2 : 0; } }, [i, big]);
  useEffect(() => setImg(''), [s.img]);
  const key = e => { if (e.key === 'ArrowRight') { go(1); e.preventDefault(); } if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); } };
  return <section className="demo" aria-label={`${app.name} demo`} onKeyDown={key}>
    <div className={`screen ${big ? 'big' : ''} ${img ? 'ready' : ''}`} ref={box} style={{ aspectRatio: `${s.w}/${s.h}` }}><div className="sheet">
      <img key={s.img + turn} onLoad={() => setImg('ok')} onError={() => setImg('off')} src={src(s, 'lg')} srcSet={`${src(s, 'md')} 1100w, ${src(s, 'lg')} 1920w`} sizes="(max-width: 700px) 100vw, 900px" width={s.w} height={s.h} alt={`${app.name}: ${s.title}`} />
      {s.hot && !last && <button className="hot" onClick={() => go(1)} aria-label={`${s.action}: next step`} style={{ left: s.hot[0] * 100 + '%', top: s.hot[1] * 100 + '%', width: s.hot[2] * 100 + '%', height: s.hot[3] * 100 + '%' }} />}
    </div>{img === 'off' && <div className="screen-off" role="alert"><Text>This screen did not load.</Text><Button label="Try again" variant="secondary" onClick={() => { setImg(''); setTurn(turn + 1); }} /></div>}</div>
    <div className="step">
      <div className="step-text" aria-live="polite"><Text type="supporting" hasTabularNumbers>Step {i + 1} of {n}</Text><H>{s.title}</H><Text as="p" display="block">{s.text}</Text></div>
      <div className="step-nav">
        <Button label="Back" variant="secondary" size="lg" isDisabled={i === 0} onClick={() => go(-1)} />
        {last ? <Button label="Start again" variant="primary" size="lg" onClick={() => setI(0)} /> : <Button label={s.action || 'Next'} variant="primary" size="lg" onClick={() => go(1)} />}
        {n > 3 && <Button label={auto ? 'Pause' : 'Play all'} variant="ghost" size="lg" onClick={() => { if (last) setI(0); setAuto(!auto); }} />}
        <Button label={big ? 'Fit screen' : 'Zoom in'} variant="ghost" size="lg" onClick={() => setBig(!big)} />
      </div>
    </div>
  </section>;
}

export function Overview({ app }) {
  return <section className="overview" aria-label={`${app.name} overview`}>
    <dl className="facts">{app.facts.map(([v, l]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
    <div className="cols"><div><H>The problem</H><Text as="p" display="block">{app.problem}</Text></div>
      <div><H>What it does</H><ul>{app.does.map(d => <li key={d}><Text>{d}</Text></li>)}</ul></div></div>
    <div className="tech">{app.tech.map(t => <Token key={t} label={t} />)}</div>
    <Text as="p" type="supporting" display="block">Built by Harshal with AI help. All screens show sample data, never real customer data.</Text>
  </section>;
}

export function AppWindow({ app, onClose, onNext, next }) {
  const [tab, setTab] = useState('demo');
  useEffect(() => setTab('demo'), [app]);
  return <Dialog isOpen={!!app} onOpenChange={o => !o && onClose()} width="min(1080px, 96vw)" maxHeight="94dvh" padding={5}>
    {app && <div className="win" style={{ '--app': app.color }}>
      <DialogHeader startContent={<Badge id={app.id} />} title={app.name} subtitle={app.kind} onOpenChange={onClose} hasDivider />
      <div className="win-bar"><SegmentedControl label="What to show" value={tab} onChange={setTab}><SegmentedControlItem value="demo" label="Demo" /><SegmentedControlItem value="overview" label="Overview" /></SegmentedControl>
        {next && <Button label="Next app" tooltip={next.short} variant="ghost" onClick={onNext} />}</div>
      <div className="win-body">{tab === 'demo' ? <Demo key={app.id} app={app} /> : <Overview app={app} />}</div>
    </div>}
  </Dialog>;
}

const Rows = ({ of }) => <div className="rows">{of.map(([a, b, c]) => <div key={a}><Text weight="semibold" display="block">{a}</Text><Text color="secondary" display="block">{b}</Text>{c && <Text type="supporting" display="block" hasTabularNumbers>{c}</Text>}</div>)}</div>;

export function Contact() {
  const [done, setDone] = useState('');
  const copy = async () => { try { await navigator.clipboard.writeText(ME.EMAIL); setDone('Copied'); } catch { setDone('Select the address above to copy it'); } setTimeout(() => setDone(''), 2600); };
  return <div className="contact"><Text as="p" display="block">Hiring for QA in banking, payments or fintech? Email is the quickest way to reach me.</Text>
    <p className="mail">{ME.EMAIL}</p>
    <div className="btns"><Button label={done || 'Copy email'} variant="primary" size="lg" onClick={copy} /><Button label="Open LinkedIn" variant="secondary" size="lg" href={ME.LINKEDIN} target="_blank" rel="noopener noreferrer" /></div>
    <span className="vh" role="status">{done}</span></div>;
}
const About = () => <div className="prose"><div>{ME.ABOUT.map(p => <Text as="p" display="block" key={p}>{p}</Text>)}</div><div><H>How I built the apps</H><Text as="p" display="block">{ME.AI_NOTE}</Text></div><div><H>Skills</H><Rows of={ME.SKILLS} /></div></div>;
const Resume = () => <div className="prose">
  <div className="cv-top"><Heading level={3} type="display-2">Harshal Avinash Pawar</Heading><Text display="block">QA Engineer · Banking &amp; Payment Systems</Text><Text color="secondary" display="block">Kamothe, Navi Mumbai – 410209 · +91 79773 05792 · {ME.EMAIL} · <Link href={ME.LINKEDIN} target="_blank" rel="noopener noreferrer">linkedin.com/in/harshal-pawar</Link></Text>{!window.HOSTED && <Button label="Open the PDF" variant="secondary" href={ME.PDF} target="_blank" />}</div>
  <div><H>Summary</H><Text as="p" display="block">{ME.SUMMARY}</Text></div>
  <div><H>{ME.JOB.title}, {ME.JOB.at}</H><Text type="supporting" display="block">{ME.JOB.when}</Text><ul>{ME.JOB.did.map(d => <li key={d}><Text>{d}</Text></li>)}</ul></div>
  <div><H>Key projects</H><Rows of={ME.PROJECTS} /></div><div><H>Core skills</H><Rows of={ME.SKILLS} /></div><div><H>Education and certification</H><Rows of={ME.EDUCATION} /></div></div>;

const PAGES = { about: ['About Harshal', 'QA engineer for banking and payments', About], resume: ['Resume', null, Resume], contact: ['Contact', null, Contact] };
export function PageWindow({ page, onClose }) {
  const [title, sub, Body] = PAGES[page] || [];
  return <Dialog isOpen={!!Body} onOpenChange={o => !o && onClose()} width={`min(${page === 'contact' ? 520 : 760}px, 96vw)`} maxHeight="92dvh" padding={5}>
    {Body && <div className="win"><DialogHeader title={title} subtitle={sub || undefined} onOpenChange={onClose} hasDivider /><div className="win-body"><Body /></div></div>}
  </Dialog>;
}
