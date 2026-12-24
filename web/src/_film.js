import{Film,SHOTS}from'./film.js';import{APPS}from'./apps.js';
const q=new URLSearchParams(location.search);document.body.innerHTML='<canvas style="width:100vw;height:100vh;display:block"></canvas>';
const t0=performance.now();const F=window.F=new Film(document.querySelector('canvas'),APPS.map(a=>({...a,thumb:'/demo/'+a.thumb+'-md.webp'})),'/assets/film3d/',{shot(){},end(){},progress(){},pick(){},open(i){window.OPENED=i},hover(){}});
await F.load();cancelAnimationFrame(F.raf);console.warn('load',Math.round(performance.now()-t0));F.dpr=1;F.resize();
window.at=(i,t)=>{F.go(i);F.playing=true;const s=i;let n=Math.round(t/.033);while(n--&&F.i===s)F.step(.033);F.render()};
window.hub=(k,t)=>{F.enterHub(true);for(let n=0;n<20;n++)F.step(.033);if(k>=0)F.pick(k);let n=Math.round(t/.033);while(n--)F.step(.033);F.render()};
window.READY=1;
