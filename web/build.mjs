/* npm run build: bundles the film and writes the pages.
   ../index.html + ../app/  the site, for any web host
   ../dist/index.html       the same page for claude.ai (no PDF button: that host blocks downloads)
   Preview builds: ENTRY=src/_film.js OUT=dir DEV=1 node build.mjs */
import * as esbuild from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const { ENTRY, OUT, DEV } = process.env, base = { bundle: true, format: 'esm', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning' };
// the page is in English: leave out code and non-Latin fonts
const latin = { name: 'latin', setup: b => b.onLoad({ filter: /theme-stone[\\/]fonts\.css$/ }, a => ({ loader: 'css', contents: readFileSync(a.path, 'utf8').replace(/@font-face\s*{[^}]*}/g, f => /jetbrains|cyrillic|greek|vietnamese/i.test(f) ? '' : f) })) };
if (!ENTRY) rmSync('../app', { recursive: true, force: true });
await esbuild.build({ ...base, entryPoints: [ENTRY || 'src/main.jsx'], outdir: OUT || '../app', minify: !DEV, plugins: [latin], target: 'es2022', loader: { '.woff2': 'file' }, legalComments: 'eof', splitting: true, chunkNames: '[name]-[hash]', assetNames: 'fonts/[name]-[hash]' });
if (!ENTRY) {
  const tmp = new URL('./node_modules/.static.mjs', import.meta.url);
  await esbuild.build({ ...base, platform: 'node', packages: 'external', outfile: tmp.pathname, stdin: { resolveDir: '.', loader: 'jsx', contents: "import{renderToStaticMarkup as r}from'react-dom/server';import{Static}from'./src/static.jsx';export default r(<Static/>);" } });
  const { default: body } = await import(pathToFileURL(tmp.pathname));
  const page = hosted => `<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<title>Harshal Pawar Portfolio</title>
<meta name="claude:search" content="Portfolio of Harshal Pawar, a QA engineer who tests banking and payment systems. It opens as a short animated 3D film: a boy runs to school across a real 3D map of Chiplun, studies in Khed and Panvel, starts in ATM support, moves to software testing, meets AI and builds apps. Visitors then pick one of nine apps around him; he jumps to it and its demo and overview open. Resume and contact are included.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="description" content="Harshal Pawar, QA engineer for banking and payments. A short 3D film of his story, and the nine apps he built.">
<meta name="theme-color" content="#0b1026">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%230b1026'/%3E%3Cpath d='M9 7v18M23 7v18M9 16h14' stroke='%23ffc983' stroke-width='4' fill='none'/%3E%3C/svg%3E">
<link rel="stylesheet" href="app/main.css">
<style>.plain{max-width:70ch;margin:0 auto;padding:24px;height:100dvh;overflow-y:auto;font:17px/1.55 system-ui,sans-serif;color:#fbf3e6;box-sizing:border-box}.plain h1{font-size:34px;font-weight:700}.plain h2{font-size:26px;font-weight:700;margin:40px 0 8px}.plain h3{font-size:19px;font-weight:700;margin:24px 0 4px}.plain p{margin:0 0 12px}.plain ul{list-style:disc;padding-left:20px;margin:0 0 12px}.plain img{max-width:100%;height:auto;border-radius:8px}.plain a{color:#ffc983}.js .plain{display:none}</style>
<script>if(location.protocol!=='file:')document.documentElement.classList.add('js');window.HOSTED=${hosted}</script>
</head>
<body>
<div id="root">${body}</div>
<script type="module" src="app/main.js"></script>
</body>
</html>
`;
  writeFileSync('../index.html', page(false)); mkdirSync('../dist', { recursive: true }); writeFileSync('../dist/index.html', page(true));
}
