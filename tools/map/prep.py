import pickle,json,math,numpy as np,networkx as nx
from shapely import wkb;from shapely.geometry import LineString;from PIL import Image,ImageFilter
from scipy.ndimage import gaussian_filter
import os;OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/map/')
def proj(b):
    k=111320*math.cos(math.radians((b[1]+b[3])/2));cx,cy=(b[0]+b[2])/2,(b[1]+b[3])/2
    return lambda lo,la:((lo-cx)*k,-(la-cy)*110700)
def graph(lines):
    G=nx.Graph()
    for L in lines:
        c=[(round(x,5),round(y,5)) for x,y in L]
        for a,b in zip(c,c[1:]):
            if a!=b:G.add_edge(a,b,w=math.hypot((a[0]-b[0])*106000,(a[1]-b[1])*110700))
    return G
def near(G,p,C): return min(C,key=lambda n:(n[0]-p[0])**2+(n[1]-p[1])**2)
def bridge(G,tol):   # join pieces whose ends almost touch
    comps=[list(c) for c in nx.connected_components(G)];ends=[n for n in G if G.degree(n)==1];E=np.array(ends)
    for n in ends:
        d=np.hypot((E[:,0]-n[0])*106000,(E[:,1]-n[1])*110700)
        for j in np.where((d>0)&(d<tol))[0]:G.add_edge(n,ends[j],w=d[j]*2)
def path(G,a,b,P,tol):
    C=max(nx.connected_components(G),key=len);p=nx.shortest_path(G,near(G,a,C),near(G,b,C),weight='w');q=LineString([P(*n) for n in p]).simplify(tol);print('route km',round(q.length/1000,1),len(q.coords));return [int(round(v)) for c in q.coords for v in c]
def lines(rows):
    for r in rows:
        g=wkb.loads(r['geometry']);yield r,[c[:2] for c in g.coords]
# ---- Chiplun
b=(73.497,17.505,73.573,17.559);P=proj(b);seg=[(r,c) for r,c in lines(pickle.load(open('segment.pkl','rb'))['chiplun']) if any(b[0]<x<b[2] and b[1]<y<b[3] for x,y in c)]
G=graph([c for r,c in seg if r['subtype']=='road']);bridge(G,12)
PL={'colony':(73.52195,17.5431),'jyoti':(73.51146,17.54774),'mary':(73.53331,17.52492),'dbj':(73.52604,17.52322),'sati':(73.5618,17.5161),'station':(73.52195,17.5425)}
rt={'jyoti':path(G,PL['colony'],PL['jyoti'],P,6),'mary':path(G,PL['sati'],PL['mary'],P,6)}
im=Image.open('c.png').convert('RGB');a=np.asarray(im).astype(float)/255;a=np.clip(a*1.55,0,1)**.86;l=a.mean(2,keepdims=True);a=np.clip(l+(a-l)*1.12,0,1)
im=Image.fromarray((a*255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(3,60,2));im.save(OUT+'chiplun.webp',quality=82,method=6)
A=np.asarray(im);H,W=A.shape[:2];B=[]
for r in pickle.load(open('b.pkl','rb')):
    g=wkb.loads(r['geometry']);c=g.centroid
    if not(b[0]<c.x<b[2] and b[1]<c.y<b[3]):continue
    q=LineString([P(*p[:2]) for p in (g.exterior if g.geom_type=='Polygon' else g.convex_hull.exterior).coords]).minimum_rotated_rectangle
    if q.geom_type!='Polygon' or q.area<18:continue
    e=list(q.exterior.coords);d1=math.dist(e[0],e[1]);d2=math.dist(e[1],e[2]);an=math.degrees(math.atan2(e[1][1]-e[0][1],e[1][0]-e[0][0]))
    x,y=P(c.x,c.y);h=r['height'] or (3.2*r['num_floors'] if r['num_floors'] else 3.4+min(9,math.sqrt(q.area)*.22));px=A[min(H-1,int((b[3]-c.y)/(b[3]-b[1])*H)),min(W-1,int((c.x-b[0])/(b[2]-b[0])*W))]
    B.append([round(x),round(y),round(d1),round(d2),round(an)%180,round(h),int(px[0])>>4<<8|int(px[1])>>4<<4|int(px[2])>>4])
B.sort(key=lambda r:-r[2]*r[3]);h=np.load('c.npy');rail=[[int(round(v)) for p in LineString([P(*p) for p in c]).simplify(8).coords for v in p] for r,c in seg if r['subtype']=='rail']
roads=[[int(round(v)) for p in LineString([P(*p) for p in c]).simplify(8).coords for v in p] for r,c in seg if r['class'] in('trunk','primary','secondary','tertiary')]
x0,z0=P(b[0],b[3]);json.dump({'w':round(-2*x0),'d':round(-2*z0),'nx':h.shape[1],'nz':h.shape[0],'h':[int(v*10) for v in np.maximum(h,0).ravel()],'places':{k:[round(v) for v in P(*p)] for k,p in PL.items()},'routes':rt,'rail':rail,'roads':roads,'b':[v for r in B for v in r]},open(OUT+'chiplun.json','w'),separators=(',',':'));print('buildings',len(B))
# ---- Konkan
b=(72.80,17.30,73.90,19.15);P=proj(b);G=graph([c for r,c in lines(pickle.load(open('r.pkl','rb')))]);bridge(G,900)
K={'chiplun':(73.52195,17.5425),'khed':(73.4107,17.7127),'khedcol':(73.4196,17.7305),'panvel':(73.1206,18.9890),'pillai':(73.12793,18.99003)}
rt={'khed':path(G,K['chiplun'],K['khed'],P,60),'panvel':path(G,K['khed'],K['panvel'],P,60)}
h=np.load('k.npy');E=np.asarray(Image.open('kE.png').convert('RGB')).astype(float)/255;Wt=np.asarray(Image.open('kW.png').convert('RGB')).astype(float)/255;H,W=E.shape[:2];sea=np.asarray(Image.fromarray(h.astype(np.float32)).resize((W,H),Image.BICUBIC))
# the two satellite tiles overlap by about 10 km: match the west one to the east one there, then cross-fade
from scipy.ndimage import gaussian_filter1d as gf,distance_transform_edt as dt
vE,vW=E.sum(2)>.05,Wt.sum(2)>.05;m=(vE&vW&(sea>4))[...,None].astype(float);n=gf(m.sum(1),160,axis=0);print('overlap px',m.sum(1).min(),m.sum(1).max());n=np.maximum(n,.5)
def st(w):
    mu=gf((w*m).sum(1),160,axis=0)/n;return mu,np.sqrt(np.maximum(gf((w*w*m).sum(1),160,axis=0)/n-mu*mu,1e-6))
(mw,sw),(me,se)=st(Wt),st(E);Wt=np.clip((Wt-mw[:,None])*np.clip(se/sw,.5,1.6)[:,None]+me[:,None],.01,1)
dE,dW=np.where(vE,dt(vE),0),np.where(vW,dt(vW),0);w=np.clip(np.where(vW,dE/np.maximum(dE+dW,1),1),0,1);w=np.clip((w-.15)/.7,0,1)[...,None];w=np.where(vE[...,None],w,0);a=E*w+Wt*(1-w);a[~(vE|vW)]=0
a=np.clip(a*1.6,0,1)**.86;l=a.mean(2,keepdims=True);a=np.clip(l+(a-l)*1.15,0,1);bl=np.clip((3-gaussian_filter(sea,1.5))/4,0,1);bl*= (np.arange(W)/W<.62)[None,:];deep=np.clip(-sea/40,0,1)[...,None];sc=np.array([.16,.38,.44])*(1-deep)+np.array([.05,.17,.27])*deep
a=a*(1-bl[...,None])+sc*bl[...,None];a[a.sum(2)<.03]=[.08,.2,.28]
Image.fromarray((a*255).astype(np.uint8)).save(OUT+'konkan.webp',quality=80,method=6)
x0,z0=P(b[0],b[3]);json.dump({'w':round(-2*x0),'d':round(-2*z0),'nx':h.shape[1],'nz':h.shape[0],'h':[int(v) for v in np.maximum(h,0).ravel()],'places':{k:[round(v) for v in P(*p)] for k,p in K.items()},'routes':rt},open(OUT+'konkan.json','w'),separators=(',',':'))
