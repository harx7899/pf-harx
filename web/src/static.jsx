/* The page without JavaScript, 3D or a web server: plain text and pictures. Rendered once at build time. */
import { APPS } from './apps.js';
import * as ME from './me.js';
export const Static = () => <main className="plain"><h1>Harshal Pawar</h1><p>QA engineer, banking and payments</p>
  <p>A boy from Chiplun studied at Christ Jyoti Convent School and Mary Matha School, then at Rotary College in Khed and DBJ College in Chiplun. He came to Pillai College in Panvel for a degree in Information Technology, and passed in 2021 with a CGPA of 6.27. He joined Saraswat InfoTech, now Rugr SIL, in ATM Technical Support, then moved to Software as a tester. He wanted to build his own tools but was worn out by the number of programming languages. Then AI came into his life, and he built these apps for the work he does every day.</p>
  <h2>The apps he built</h2>{APPS.map(a => <section key={a.id}><h3>{a.name}</h3><p>{a.kind}</p><img src={`assets/demo/${a.thumb}-md.webp`} alt={`${a.name} screen, sample data`} width="1100" loading="lazy" /><p>{a.problem}</p><ul>{a.does.map(d => <li key={d}>{d}</li>)}</ul></section>)}
  <h2>About</h2>{ME.ABOUT.map(p => <p key={p}>{p}</p>)}<p>{ME.AI_NOTE}</p>
  <h2>Experience</h2><h3>{ME.JOB.title}, {ME.JOB.at}</h3><p>{ME.JOB.when}</p><ul>{ME.JOB.did.map(d => <li key={d}>{d}</li>)}</ul>
  <h2>Education</h2><ul>{ME.EDUCATION.map(e => <li key={e[0]}>{e.join(', ')}</li>)}</ul>
  <h2>Contact</h2><p>{ME.EMAIL}</p><p><a href={ME.LINKEDIN}>linkedin.com/in/harshal-pawar</a></p></main>;
