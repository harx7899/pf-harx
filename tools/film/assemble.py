"""grade + export frames; fill in BOX and FOCUS in film.js"""
import re,sys
from concurrent.futures import ProcessPoolExecutor
from grade import *
src=open('render.py').read();ns={'np':np};exec(src[src.index('KEY=['):src.index('C=V(')],ns)
F=[round(.5-float(ns['ev'](i/12)[5]),3) for i in range(13)]
x0,y0,x1,y1=644,192,1020,672
def job(a):
    p,q=a;im=grade(Image.open(p))
    if 'loop-' in q:
        im=im.crop((x0,y0,x1,y1))
    im.save(D/q,quality=74 if 'base' not in q else 84,method=5);return q
def loopfull(k):
    b=Image.open('out/loop_000.png').convert('RGB')
    if k:
        l=Image.open(f'out/loop_{k:03d}.png').convert('RGB');b.paste(l.crop((x0,y0,x1,y1)),(x0,y0))
    im=grade(b).crop((x0,y0,x1,y1)); a=im
    a.save(D/f'loop-{k:02d}.webp',quality=74,method=5)
if __name__=='__main__':
    J=[('out/loop_000.png','base.webp')]+[(f'out/scrub_{i:03d}.png',f's-{i:02d}.webp') for i in range(72) if Path(f'out/scrub_{i:03d}.png').exists()]
    J+=[(f'out/st_{n}.png',f'{n}.webp') for n in('mask','crest','glove','back','wide') if Path(f'out/st_{n}.png').exists()]
    with ProcessPoolExecutor(3) as ex:
        list(ex.map(job,J));list(ex.map(loopfull,[k for k in range(60) if Path(f'out/loop_{k:03d}.png').exists()]))
    p=Path(Path(__file__).resolve().parents[2]/'src/js/film.js');s=p.read_text()
    s=re.sub(r'const BOX = \[.*?\];',f'const BOX = [{x0}, {y0}, {x1-x0}, {y1-y0}];'.replace('\\',''),s);s=re.sub(r'const FOCUS = \[.*?\];',f'const FOCUS = {F};',s);p.write_text(s)
    print(F,sum(f.stat().st_size for f in D.iterdir())//1024,'KB',len(list(D.iterdir())))
