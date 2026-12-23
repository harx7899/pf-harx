"""lens finish: bloom, warm/cool split, vignette. Then webp."""
import sys,numpy as np
from PIL import Image,ImageFilter
from pathlib import Path
O=Path('out');D=Path(Path(__file__).resolve().parents[2]/'assets/film');D.mkdir(exist_ok=True)
def grade(im,vig=.34):
    a=np.asarray(im.convert('RGB'),np.float32)/255;h,w,_=a.shape
    l=a@np.array([.3,.59,.11],np.float32);hi=a*np.clip((l-.55)/.35,0,1)[...,None]
    H=Image.fromarray((np.clip(hi,0,1)*255).astype('uint8'));s=w/1280
    b=sum(np.asarray(H.filter(ImageFilter.GaussianBlur(r*s)),np.float32)/255*k for r,k in((5,.35),(18,.45),(60,.55)))
    a=1-(1-a)*(1-np.clip(b*np.array([1.05,.9,.8]),0,1))
    l=(a@np.array([.3,.59,.11],np.float32))[...,None];a=a+(1-l)**3*np.array([-.006,.002,.012])+l*np.array([.012,.002,-.012])
    y,x=np.mgrid[0:h,0:w];r=((x/w-.5)**2*1.3+(y/h-.5)**2*1.1);a*=(1-vig*np.clip(r*2.2,0,1)**1.4)[...,None]
    a=np.clip(a,0,1);a=a*a*(3-2*a)*.35+a*.65
    a+=np.random.default_rng(1).normal(0,.004,a.shape)
    return Image.fromarray((np.clip(a,0,1)*255).astype('uint8'))
