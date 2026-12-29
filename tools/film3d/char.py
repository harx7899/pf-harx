"""Builds the boy (three ages/outfits) from the CC0 MakeHuman base mesh and writes small binary files for the web page.
Coordinates: metres, y up, +z is the way he faces, his left is +x."""
import bpy, bmesh, json, math, random, struct, sys, os
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
import os;SP=os.environ.get('FILM3D_WORK','.').rstrip('/')+'/';MH=SP+'mh/';T=SP+'mhx/r/makehuman/data/targets/'
co0=[];groups={};g=''
for l in open(MH+'base.obj'):
    if l[:2]=='v ': co0.append([float(x) for x in l.split()[1:4]])
    elif l[:2]=='g ': g=l.split()[1]
    elif l[:2]=='f ': groups.setdefault(g,[]).append([int(t.split('/')[0])-1 for t in l.split()[1:]])
co0=np.array(co0)*.1;N=len(co0)
_c={}
def tgt(p):
    if p not in _c:
        d=np.zeros((N,3))
        for l in open(T+p+'.target'):
            if l[0]=='#' or not l.strip(): continue
            i,x,y,z=l.split();d[int(i)]=[float(x)*.1,float(y)*.1,float(z)*.1]
        _c[p]=d
    return _c[p]
BONES=[('hips',None),('spine1','hips'),('spine2','spine1'),('chest','spine2'),('neck','chest'),('head','neck')]
for s in 'LR':
    BONES+=[('eye'+s,'head'),('clav'+s,'chest'),('uarm'+s,'clav'+s),('larm'+s,'uarm'+s),('hand'+s,'larm'+s)]
    for k in range(1,6): BONES+=[(f'f{k}a{s}','hand'+s),(f'f{k}b{s}',f'f{k}a{s}')]
    BONES+=[('uleg'+s,'hips'),('lleg'+s,'uleg'+s),('foot'+s,'lleg'+s),('toe'+s,'foot'+s)]
BI={b:i for i,(b,_) in enumerate(BONES)}
def mapb(n):
    s=n[-1] if n[-2:] in('.L','.R') else '';b=n[:-2] if s else n
    if b in('root','pelvis'):return 'hips'
    if b in('spine05','spine04'):return 'spine1'
    if b in('spine03','spine02','breast'):return 'spine2'
    if b=='spine01':return 'chest'
    if b.startswith('neck'):return 'neck'
    for a,c in(('clavicle','clav'),('shoulder','clav'),('upperarm','uarm'),('lowerarm','larm'),('wrist','hand'),('metacarpal','hand'),('upperleg','uleg'),('lowerleg','lleg'),('foot','foot'),('toe','toe')):
        if b.startswith(a):return c+s
    if b.startswith('finger'):return f"f{b[6]}{'a' if b[-1]=='1' else 'b'}{s}"
    if b=='eye':return 'eye'+s
    return 'head'
W0=np.zeros((N,len(BONES)))
for b,l in json.load(open(MH+'default_weights.mhw'))['weights'].items():
    for i,w in l: W0[i,BI[mapb(b)]]+=w
W0/=np.maximum(W0.sum(1,keepdims=True),1e-6)
SK=json.load(open(MH+'default.mhskel'))
HEADJ={'hips':'root','spine1':'spine05','spine2':'spine03','chest':'spine01','neck':'neck01','head':'head'}
for s in 'LR':
    HEADJ.update({'eye'+s:'eye.'+s,'clav'+s:'clavicle.'+s,'uarm'+s:'upperarm01.'+s,'larm'+s:'lowerarm01.'+s,'hand'+s:'wrist.'+s,'uleg'+s:'upperleg01.'+s,'lleg'+s:'lowerleg01.'+s,'foot'+s:'foot.'+s,'toe'+s:'toe2-1.'+s})
    for k in range(1,6): HEADJ[f'f{k}a{s}']=f'finger{k}-1.{s}';HEADJ[f'f{k}b{s}']=f'finger{k}-2.{s}'
def srgb(h):
    c=[int(h[i:i+2],16)/255 for i in(0,2,4)];return np.array(c)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)

class Boy:
    def __init__(s,age,headk,skinny=0.0):
        r=random.Random(7);s.r=r
        # age 0 = child of about 8, 1 = young man
        P=co0.copy()
        for eth,w in(('caucasian',.45),('asian',.2),('african',.35)):
            P+=tgt(f'macrodetails/{eth}-male-child')*w*(1-age)+tgt(f'macrodetails/{eth}-male-young')*w*age
        P+=tgt('macrodetails/universal-male-child-averagemuscle-averageweight')*(1-age)+tgt('macrodetails/universal-male-young-averagemuscle-averageweight')*age
        for n,w in(('eyes/%s-eye-scale-incr',1.7),('eyes/%s-eye-height2-incr',.55),('cheek/%s-cheek-volume-incr',.35),('ears/%s-ear-scale-decr',.15)):
            for q in 'lr': P+=tgt(n%q)*w
        P+=tgt('head/head-round')*.4+tgt('head/head-age-decr')*.35+tgt('nose/nose-scale-horiz-decr')*.25+tgt('chin/chin-width-incr')*.0
        J={k:P[v].mean(0) for k,v in SK['joints'].items()}
        jt={b:J[SK['bones'][h]['head']] for b,h in HEADJ.items()}
        # bigger head for an animated-film look: scale about the skull base
        nk=jt['neck']*.25+jt['head']*.75
        def grow(X,y=None):
            k=1+(headk-1)*ss(nk[1]-.035,nk[1]+.035,X[...,1:2]);return nk+(X-nk)*k
        hd=(P[:,1]>nk[1]-.05)&(np.abs(P[:,0])<.16+.05*age)
        P[hd]=grow(P[hd]);s.hscale=headk
        for b in jt:
            if b in('head','eyeL','eyeR'): jt[b]=grow(jt[b])
        body=sorted({i for f in groups['body'] for i in f});y0=P[body,1].min();P[:,1]-=y0
        for b in jt: jt[b]=jt[b]-np.array([0,y0,0])
        s.P=P;s.J=jt;s.age=age;s.meshes=[];s.H=P[body,1].max()
        s.morph={}
        U='expression/units/caucasian/'
        for name,L in dict(blink=[('eye-left-closure',1),('eye-right-closure',1)],smile=[('mouth-corner-puller',1.35)],open=[('mouth-open',1)],
            browup=[('eyebrows-left-up',1),('eyebrows-right-up',1)],sad=[('eyebrows-left-inner-up',1),('eyebrows-right-inner-up',1),('mouth-depression',.8)],
            browdown=[('eyebrows-left-down',1),('eyebrows-right-down',1)]).items():
            s.morph[name]=sum(tgt(U+a)*w for a,w in L)*headk
        s.eye={}
        for q,S in(('l','L'),('r','R')):
            idx=sorted({i for f in groups[f'helper-{q}-eye'] for i in f});p=P[idx];s.eye[S]=((p.min(0)+p.max(0))/2,(p.max(0)-p.min(0)).max()/2)
    # ---- mesh helpers
    def take(s,faces):
        ids=sorted({i for f in faces for i in f});m={v:k for k,v in enumerate(ids)}
        return np.array(ids),s.P[ids].copy(),[[m[i] for i in f] for f in faces]
    def bm(s,ids,P,F):
        b=bmesh.new();lay=b.verts.layers.int.new('src');vs=[]
        dl=b.verts.layers.deform.new('d')
        for i,p in zip(ids,P):
            v=b.verts.new(p);v[lay]=int(i)
            for k in np.nonzero(W0[i]>1e-3)[0]: v[dl][int(k)]=float(W0[i,k])
            vs.append(v)
        for f in F:
            try:b.faces.new([vs[i] for i in f])
            except ValueError:pass
        b.normal_update();return b
    def out(s,name,b,colour,ao=None,morphs=None,src=None):
        """colour: rgb array or function(P,N)->(n,3)"""
        bmesh.ops.triangulate(b,faces=b.faces[:]);b.verts.ensure_lookup_table();b.verts.index_update();b.normal_update()
        P=np.array([v.co[:] for v in b.verts]);Nn=np.array([v.normal[:] for v in b.verts]);F=np.array([[v.index for v in f.verts] for f in b.faces])
        dl=b.verts.layers.deform.active;W=np.zeros((len(P),len(BONES)))
        for v in b.verts:
            for k,w in v[dl].items(): W[v.index,k]=w
        C=colour(P,Nn) if callable(colour) else np.tile(colour,(len(P),1))
        s.meshes.append(dict(name=name,P=P,N=Nn,F=F,W=W,C=np.clip(C,0,1),M=morphs or {}));return s.meshes[-1]
    def rigid(s,b,bone):
        dl=b.verts.layers.deform.active or b.verts.layers.deform.new('d')
        for v in b.verts: v[dl][BI[bone]]=1.0
        return b
    # ---- parts
    def skin(s,cover,tone='a97a5a',sock=None):
        ids,P,F=s.take(groups['body']);h0=cover(P,W0[ids]);ids,P,F=s.take([[int(ids[i]) for i in f] for f in F if min(h0[i] for i in f)<.93]);b=s.bm(ids,P,F);b.verts.ensure_lookup_table()
        hid=cover(P,W0[ids])
        if sock:
            tz=s.J['toeL'][2]-.004;T_=[v for v in b.verts if v.co.y<.09 and v.co.z>tz]
            for _ in range(26):
                nv={v:v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges),V())/len(v.link_edges),.5) for v in T_}
                for v,q in nv.items(): v.co=q
            b.normal_update()
            for v in T_: v.co+=v.normal*.007*float(ss(tz,tz+.02,np.array(v.co.z)))
            for v in b.verts:
                if v.co.y<sock: v.co+=v.normal*.003
        for v in b.verts:
            if hid[v.index]>0: v.co-=v.normal*float(hid[v.index])*.012
        lip=np.linalg.norm(tgt('expression/units/caucasian/mouth-eversion')[ids],axis=1);lip=ss(.25,.7,lip/lip.max())
        chk=np.linalg.norm(tgt('cheek/l-cheek-volume-incr')[ids]+tgt('cheek/r-cheek-volume-incr')[ids],axis=1);chk/=chk.max()
        base=srgb(tone);dark=base*np.array([.80,.74,.70]);red=np.array([.66,.33,.27]);lipc=np.array([.58,.29,.25])
        def col(PP,NN):
            c=np.tile(base,(len(PP),1))
            W=W0[ids]
            c=c*(1-chk[:,None]*.30)+red*chk[:,None]*.30
            for S in 'LR':                       # soft shade round the eyes, warm ears and nose tip
                e,r=s.eye[S];d=np.linalg.norm((PP-e)*[1,1.15,.7],axis=1)/r;k=(1-ss(1.05,1.9,d))[:,None]*.34;c=c*(1-k)+dark*.8*k
            c=c*(1-lip[:,None]*.72)+lipc*lip[:,None]*.72
            if s.age>.8: c=c*(1-s.beardmask(PP)[:,None]*.75)+srgb('241813')*s.beardmask(PP)[:,None]*.75
            if sock: c[PP[:,1]<sock]=srgb('17171b');c[(PP[:,1]<.07)&(PP[:,2]>s.J['toeL'][2]+.012)]=srgb('2456a8')
            hnd=sum(W[:,BI[f'f{k}b{S}']] for S in 'LR' for k in range(1,6))[:,None];c=c*(1-hnd*.12)+red*hnd*.12
            return c
        M={k:d[ids] for k,d in s.morph.items()}
        s.out('skin',b,col,morphs=M)
    def mouth(s):
        if not hasattr(s,'_m'):
            ids=np.array(sorted({i for f in groups['body'] for i in f}));l=np.linalg.norm(tgt('expression/units/caucasian/mouth-eversion')[ids],axis=1);Q=s.P[ids[l>.5*l.max()]];s._m=(Q.mean(0),(Q[:,0].max()-Q[:,0].min())/2,Q[:,1].min(),Q[:,1].max())
        return s._m
    def beardmask(s,P,soft=1.0):
        # 1 inside the beard and moustache, fading out at the cheek line and the neck
        c,w,lo,hi=s.mouth();e,r=s.eye['L'];hc=s.J['head'][2];az=np.arctan2(np.abs(P[:,0]),P[:,2]-hc*.6-.0);ear=1.42;q=.004*soft*s.hscale
        d=e[1]-c[1];ax=np.abs(P[:,0])
        cheek=np.where(ax<w*1.15,hi+d*.17-(ax/(w*1.15))**2*d*.10,c[1]+d*.02+np.clip((az-.42)/(ear-.42),0,1)**1.7*d*1.05)
        up=1-ss(-q,q,P[:,1]-cheek);chin=lo-d*.95;nk=ss(-q*2,q*3,P[:,1]-(chin+np.clip((az-.5)/.9,0,1)*d*.75));back=1-ss(ear-.05,ear+.05,az)
        lipk=ss(.0,q*.8,np.sqrt((ax/(w*.98))**2+((P[:,1]-c[1])/((hi-lo)*.62))**2)*(hi-lo)*.62-(hi-lo)*.62)
        soul=1.0
        return up*nk*back*lipk*(P[:,1]<e[1]+d*.3)
    def beard(s,colour='17100d',n=1500):
        r=random.Random(4);ids,P,F=s.take(groups['body']);m=s.beardmask(P);F=[f for f in F if max(m[i] for i in f)>.25];used=sorted({i for f in F for i in f});mp={v:q for q,v in enumerate(used)};mm=m[used]
        b=s.bm(ids[used],P[used],[[mp[i] for i in f] for f in F]);b.verts.ensure_lookup_table();k=s.hscale
        nn=[v.normal.copy() for v in b.verts]
        for v in b.verts: v.co+=nn[v.index if v.index>=0 else 0]*0
        b.verts.index_update()
        for v in b.verts: v.co+=nn[v.index]*(-.0015+.0075*float(mm[v.index]))*k
        M={a:s.morph[a][ids][used] for a in('smile','open','sad')}
        s.out('beard',b,srgb(colour),morphs=M)
        tri=[];area=[]
        for f in F:
            for a,b2,c in((f[0],f[1],f[2]),)+(((f[0],f[2],f[3]),) if len(f)>3 else ()):
                if min(m[a],m[b2],m[c])>.6: tri.append((a,b2,c));area.append(np.linalg.norm(np.cross(P[b2]-P[a],P[c]-P[a])))
        cu=np.cumsum(area);b=bmesh.new();dl=b.verts.layers.deform.new('d');near=[];col=[];ct=s.mouth()[0]
        for _ in range(n):
            a,b2,c=tri[int(np.searchsorted(cu,r.random()*cu[-1]))];u,v0=r.random(),r.random()
            if u+v0>1:u,v0=1-u,1-v0
            p=V(P[a]+(P[b2]-P[a])*u+(P[c]-P[a])*v0);nr=V(np.cross(P[b2]-P[a],P[c]-P[a])).normalized();dn=V((p.x-ct[0],0,0))*3+V((r.uniform(-.25,.25),-1,.15));dn=(dn-nr*dn.dot(nr)).normalized();sd=nr.cross(dn);ln=.0125*k*r.uniform(.7,1.4)*(.42 if p.y>ct[1] and abs(p.x)<s.mouth()[1]*1.3 else .55 if p.y>ct[1]+.01 else 1);w=.0017*k;sh=r.uniform(.7,1.9)
            pr=None
            for j in range(3):
                t=j/2;q=p+nr*(.0045+.0035*math.sin(t*2.6))*k+dn*ln*t;ww=w*(1,.9,.1)[j];rg=[]
                for g in range(3):
                    an=g*2.094;v=b.verts.new(q+sd*math.cos(an)*ww+nr*math.sin(an)*ww*.6);v[dl][BI['head']]=1;rg.append(v);near.append(a);col.append(sh)
                if pr:
                    for g in range(3): b.faces.new((pr[g],pr[(g+1)%3],rg[(g+1)%3],rg[g]))
                pr=rg
        bmesh.ops.recalc_face_normals(b,faces=b.faces[:]);cc=np.array(col)[:,None]*srgb(colour)
        s.out('beardhair',b,lambda P,N:cc,morphs={a:s.morph[a][ids][near] for a in('smile','open','sad')})
    def teeth(s):
        for g,k in(('helper-upper-teeth','teethU'),('helper-lower-teeth','teethL')):
            ids,P,F=s.take(groups[g]);b=s.bm(ids,P,F);dl=b.verts.layers.deform.active
            for v in b.verts: v[dl].clear();v[dl][BI['head']]=1
            s.out(k,b,srgb('f4efe6'),morphs={'open':s.morph['open'][ids]})
    def glasses(s,colour='d9b777'):
        k=s.hscale;ids,P,F=s.take(groups['body']);e0,r=s.eye['L'];C=srgb(colour);w,h=r*1.50,r*1.16
        fz=max(p[2] for p in P if abs(p[1]-e0[1])<r*1.4 and abs(p[0]-e0[0])<r*1.6)+.006*k
        for sg in(1,-1):
            cx=sg*(e0[0]+r*.10);cy=e0[1]-r*.12;pts=[]
            for a in np.linspace(0,2*math.pi,44,endpoint=False):
                ca,sa=math.cos(a),math.sin(a);x=math.copysign(abs(ca)**.62,ca)*w*(1.0+.05*sa);y=math.copysign(abs(sa)**.62,sa)*h;pts.append((cx+x,cy+y,fz-abs(cx+x)*.16+.010*k))
            s.tube('glassrim',pts,.0014*k,'head',C,closed=True,seg=7)
            b=bmesh.new();b.verts.layers.deform.new('d');b.faces.new([b.verts.new(p) for p in(pts if sg>0 else pts)]);b.normal_update();s.rigid(b,'head');s.out('lens',b,srgb('ffffff'))
            ear=s.J['eyeL'][2]-.105*k*(.9+.1*s.age);xo=cx+sg*w;ew=max(abs(p[0]) for p in P if abs(p[1]-e0[1]-.02)<.02 and p[2]<e0[2]-.03 and p[2]>e0[2]-.07)*.985
            z0=fz-abs(xo)*.16+.010*k;s.tube('glassarm',[(xo-sg*.001,cy+h*.50,z0),(xo*.5+sg*ew*.5,cy+h*.53,z0-.016*k),(sg*ew,cy+h*.52,z0-.045*k),(sg*ew,cy+h*.42,ear),(sg*ew*.98,cy-h*.3,ear-.018)],.0015*k,'head',C,seg=6)
        xi=e0[0]+r*.10-w;zb=fz-xi*.16+.010*k;s.tube('glassrim',[(xi,e0[1]+r*.32,zb),(xi*.4,e0[1]+r*.46,zb+.004),(-xi*.4,e0[1]+r*.46,zb+.004),(-xi,e0[1]+r*.32,zb)],.0014*k,'head',C,seg=6)
    def eyes(s):
        for S in 'LR':
            c,r=s.eye[S];b=bmesh.new();b.verts.layers.deform.new('d')
            bmesh.ops.create_uvsphere(b,u_segments=28,v_segments=20,radius=r*1.0)
            for v in b.verts: # poles along z (iris)
                x,y,z=v.co;v.co=V((x+c[0],y+c[1],z+c[2]))
            s.rigid(b,'eye'+S);m=s.out('eye'+S,b,np.array([1,1,1]));m['centre']=[float(x) for x in c];m['radius']=float(r)
    def cloth(s,name,faces,keep,cuts,off,sm,colour,flare=None,rim=.007,push=None):
        ids,P,F=s.take(faces);W=W0[ids];k=keep(P,W);F=[f for f in F if min(k[i] for i in f)>0]
        used=sorted({i for f in F for i in f});m={v:q for q,v in enumerate(used)}
        b=s.bm(ids[used],P[used],[[m[i] for i in f] for f in F])
        for pco,pno,sel in cuts:            # keep the side the normal points away from
            fs=[f for f in b.faces if sel(f.calc_center_median())];vs={v for f in fs for v in f.verts};es={e for f in fs for e in f.edges}
            r=bmesh.ops.bisect_plane(b,geom=list(vs)+list(es)+fs,plane_co=V(pco),plane_no=V(pno),clear_outer=True,dist=1e-5)
        bmesh.ops.delete(b,geom=[v for v in b.verts if not v.link_faces],context='VERTS');b.normal_update()
        # biggest island only
        bmesh.ops.triangulate(b,faces=[f for f in b.faces if len(f.verts)>4])
        def smooth(n):
            for _ in range(n):
                nv={}
                for v in b.verts:
                    ed=[e for e in v.link_edges if e.is_boundary] if v.is_boundary else v.link_edges
                    if ed: nv[v]=v.co.lerp(sum((e.other_vert(v).co for e in ed),V())/len(ed),.5)
                for v,c in nv.items(): v.co=c
        nor={v:v.normal.copy() for v in b.verts}
        for v in b.verts:
            o=off(v.co) if callable(off) else off;v.co+=nor[v]*o
        smooth(sm)
        if flare:
            for v in b.verts: v.co=V(flare(v.co))
        bmesh.ops.subdivide_edges(b,edges=b.edges[:],cuts=1,use_grid_fill=True,smooth=.6);b.normal_update();smooth(1);b.normal_update()
        if push:
            for v in b.verts: v.co+=v.normal*push(v.co)
            b.normal_update()
        be=[e for e in b.edges if e.is_boundary];dl=b.verts.layers.deform.active
        n={v:v.normal.copy() for e in be for v in e.verts}
        ex=bmesh.ops.extrude_edge_only(b,edges=be);nv=[x for x in ex['geom'] if isinstance(x,bmesh.types.BMVert)]
        for v in nv:
            o=next((e.other_vert(v) for e in v.link_edges if e.other_vert(v) in n and (e.other_vert(v).co-v.co).length<1e-7),None)
            if o is not None:
                for k,w in o[dl].items(): v[dl][k]=w
                v.co-=n[o]*rim
        return s.out(name,b,colour)
    def hair(s,n=330,L=.055,colour='1d1310',fringe=1.0,seed=3,fade=0):
        r=random.Random(seed);ids,P,F=s.take(groups['body']);bv=BVHTree.FromPolygons([V(p) for p in P],F)
        hv=P[:,1]>s.J['head'][1];top=P[:,1].max();hp=P[(P[:,1]>s.J['eyeL'][1]-.01)];c=V((0,(s.J['eyeL'][1]*.62+top*.38),(hp[:,2].min()+hp[:,2].max())/2));k=s.hscale*(.86+.14*s.age)
        ey=s.J['eyeL'][1];R=(top-c.y)
        def scalp(d):
            h=bv.ray_cast(c+d*R*3,-d);return h
        def inside(d):
            az=math.atan2(d.x,d.z);el=math.asin(max(-1,min(1,d.y)));a=abs(az)
            lo=(.40+.05*math.cos(az*5)) if a<.70 else ((.42-(a-.70)*.62) if a<1.15 else (.14 if a<1.72 else -.46 if a>2.0 else .14-(a-1.72)*2.14))
            return el-lo
        b=bmesh.new();dl=b.verts.layers.deform.new('d');col=[]
        # under-cap so no scalp shows between locks
        cap=bmesh.new();cap.verts.layers.deform.new('d');bmesh.ops.create_icosphere(cap,subdivisions=5,radius=1)
        bmesh.ops.delete(cap,geom=[v for v in cap.verts if inside(v.co.normalized())<-.02],context='VERTS')
        for v in cap.verts:
            d=v.co.normalized();h=scalp(d);e=inside(d);v.co=(h[0] if h[0] else c+d*R)+(h[1] or d)*(.004+.010*min(1,max(0,e*4))*(1-fade*.8*(1-float(ss(.1,.6,np.array(d.y))))))*k
        cap.normal_update();s.rigid(cap,'head');s.out('haircap',cap,srgb(colour)*.8)
        pts=[];ga=math.pi*(3-5**.5);M=int(n*4.4)
        for i in range(M):
            y=1-2*(i+.5)/M;q=math.sqrt(1-y*y);a=i*ga;d=V((q*math.cos(a),y,q*math.sin(a)));e=inside(d)
            if e>0: pts.append((d,e))
        crown=V((.12,.93,-.34)).normalized()
        for d,e in pts:
            h=scalp(d)
            if not h[0]: continue
            p,nr=h[0],(h[1]+d*1.5).normalized()
            fl=(d-crown*d.dot(crown));fl=fl.normalized() if fl.length>.05 else V((r.uniform(-1,1),0,1)).normalized()
            front=max(0,d.z)*(1 if d.y<.93 else .6)
            fl=(fl+V((.85*front*fringe,-.10,.45*front))+V((r.uniform(-.24,.24),r.uniform(-.15,.15),r.uniform(-.24,.24)))).normalized()
            fl=(fl-nr*fl.dot(nr)*.8).normalized();side=nr.cross(fl).normalized()
            ln=L*k*r.uniform(.75,1.25)*(1.18 if d.y>.6 else .72 if e<.35 and d.z<.35 else 1.0)*(1-fade*.55*(1-float(ss(.15,.55,np.array(d.y)))));wd=.0092*k*r.uniform(.75,1.35)
            lift=1.0 if d.y>.6 else .35+.6*max(0,d.y)
            if front>.6 and e<.35: lift=1.35
            rings=[];S=6;dd=d.copy()
            for j in range(S+1):
                t=j/S;dd=(d+fl*(ln/R)*t*1.15).normalized();hh=scalp(dd);base=hh[0] if hh[0] else c+dd*R;nn=((hh[1] if hh[0] else dd)+dd*2).normalized()
                q=base+nn*k*(.004+(1-fade*.7*(1-float(ss(.1,.6,np.array(dd.y)))))*lift*.016*math.sin(min(1,t*1.15)*math.pi*.86)+(.006 if j else 0))
                tv=(fl-nn*fl.dot(nn)).normalized();sd=nn.cross(tv).normalized()
                w=wd*(math.sin(math.pi*min(1,(t*.80+.20)))**.6) if j<S else .0005
                tc=[]
                for m in range(6):
                    an=m*math.pi/3;v=b.verts.new(q+sd*math.cos(an)*w+nn*math.sin(an)*w*.45);v[dl][BI['head']]=1;tc.append(v)
                rings.append(tc)
            sh=r.uniform(.75,1.45)
            for j in range(S):
                for m in range(6): b.faces.new((rings[j][m],rings[j][(m+1)%6],rings[j+1][(m+1)%6],rings[j+1][m]))
            col+= [sh*(.72+.55*(j/S)) for j in range(S+1) for _ in range(6)]
        b.normal_update();b.verts.index_update();cc=np.array(col)[:,None]*srgb(colour)
        s.out('hair',b,lambda P,N:cc)
    def brows(s,colour='1d1310'):
        ids,P,F=s.take(groups['body']);bv=BVHTree.FromPolygons([V(p) for p in P],F);b=bmesh.new();dl=b.verts.layers.deform.new('d')
        n0=[];
        for S,sg in(('L',1),('R',-1)):
            e,rad=s.eye[S];prev=None;K=12
            for j in range(K+1):
                t=j/K;x=e[0]+sg*rad*(-.95+2.05*t);y=e[1]+rad*(1.42+.30*math.sin(math.pi*min(1,t*1.05+.1))-.20*t)
                h=bv.ray_cast(V((x,y,.6)),V((0,0,-1)));p=h[0]+h[1]*.0012;w=rad*(.20*math.sin(math.pi*(t*.80+.17))+.02);tk=rad*.10
                tan=V((sg,.15*(1-2*t),0)).normalized();up=h[1].cross(tan)*sg;up=up if up.y>0 else -up
                ring=[]
                for m in range(6):
                    a=m*math.pi/3;v=b.verts.new(p+up*math.cos(a)*w+h[1]*math.sin(a)*tk);v[dl][BI['head']]=1;ring.append(v);n0.append(h[0])
                if prev:
                    for m in range(6): b.faces.new((prev[m],prev[(m+1)%6],ring[(m+1)%6],ring[m]))
                else: b.faces.new(ring)
                prev=ring
            b.faces.new(prev[::-1])
        bmesh.ops.recalc_face_normals(b,faces=b.faces[:])
        near=[int(np.argmin(((P-np.array(p))**2).sum(1))) for p in n0]
        M={k:s.morph[k][ids][near] for k in('browup','sad','browdown')}
        s.out('brow',b,srgb(colour),morphs=M)
    def box(s,name,c,size,bone,colour,bev=.02,seg=3,rot=None,shape=None):
        b=bmesh.new();b.verts.layers.deform.new('d');bmesh.ops.create_cube(b,size=1)
        for v in b.verts: v.co=V([v.co[i]*size[i] for i in range(3)])
        bmesh.ops.bevel(b,geom=b.edges[:]+b.verts[:],offset=bev,segments=seg,profile=.5,affect='EDGES')
        for v in b.verts:
            if shape:v.co=V(shape(v.co))
            if rot: v.co=rot@v.co
            v.co+=V(c)
        b.normal_update();s.rigid(b,bone);return s.out(name,b,colour)
    def tube(s,name,pts,rad,bone,colour,flat=1.0,seg=8,closed=False):
        b=bmesh.new();b.verts.layers.deform.new('d');pts=[V(p) for p in pts];n=len(pts);prev=None;first=None;up=V((0,0,1))
        for i,p in enumerate(pts):
            t=((pts[(i+1)%n] if closed or i<n-1 else p)-(pts[i-1] if closed or i>0 else p)).normalized();side=t.cross(up);side=side.normalized() if side.length>1e-3 else V((1,0,0));u=side.cross(t)
            ring=[b.verts.new(p+side*math.cos(a)*rad+u*math.sin(a)*rad*flat) for a in [k*2*math.pi/seg for k in range(seg)]]
            if prev:
                for k in range(seg): b.faces.new((prev[k],prev[(k+1)%seg],ring[(k+1)%seg],ring[k]))
            first=first or ring;prev=ring
        if closed:
            for k in range(seg): b.faces.new((prev[k],prev[(k+1)%seg],first[(k+1)%seg],first[k]))
        bmesh.ops.recalc_face_normals(b,faces=b.faces[:]);s.rigid(b,bone);return s.out(name,b,colour)
    def shoes(s,up='e9e4da',sole='f6f3ec',accent='c8452f',lace='d8d2c6'):
        U,So,A=srgb(up),srgb(sole),srgb(accent)
        for S,sg in(('L',1),('R',-1)):
            ak,te=s.J['foot'+S],s.J['toe'+S];ids=[i for f in groups['body'] for i in f];Q=s.P[ids];Q=Q[(Q[:,0]*sg>0)&(Q[:,1]<.05)]
            z0,z1=Q[:,2].min()-.012,Q[:,2].max()+.016;Ln=z1-z0;ax=(ak[0]+te[0])/2;tw=(te[0]-ak[0])/(te[2]-ak[2])*.8;hw=(Q[:,0].max()-Q[:,0].min())/2*.80
            for part in('shoe','sole'):
                b=bmesh.new();dl=b.verts.layers.deform.new('d');rings=[];NZ=26;NK=22
                for i in range(NZ+1):
                    t=i/NZ;cap=math.sqrt(max(0,1-abs(2*t-1)**5));z=z0+Ln*t
                    w=hw*(.74+.30*float(ss(.35,.72,np.array(t)))-.10*float(ss(.80,1,np.array(t))))*max(.10,cap)
                    ht=(ak[1]+.030 if t<.38 else (ak[1]+.030)*(1-float(ss(.38,.80,np.array(t))))+.050*float(ss(.38,.80,np.array(t))))*(max(.25,cap)**.8);cx=ak[0]+(z-ak[2])*tw+sg*.004*math.sin(t*math.pi)
                    ring=[]
                    for k in range(NK):
                        a=2*math.pi*k/NK;ca,sa=math.cos(a),math.sin(a)
                        if part=='shoe': x=w*math.copysign(abs(ca)**.72,ca)*(1-.32*max(0,sa)**1.5);y=.016+max(0,sa)**.85*(ht-.016) if sa>0 else .012
                        else: x=(w+.0055)*math.copysign(abs(ca)**.6,ca);y=.0125+math.copysign(abs(sa)**.35,sa)*.0125+.010*float(ss(.80,1,np.array(t)))
                        zz=z+(.0055*(2*t-1) if part=='sole' else 0);v=b.verts.new((cx+x,y,zz));tt=float(ss(te[2]-.012,te[2]+.012,np.array(zz)));v[dl][BI['foot'+S]]=1-tt;v[dl][BI['toe'+S]]=tt;ring.append(v)
                    if rings:
                        for k in range(NK): b.faces.new((rings[-1][k],rings[-1][(k+1)%NK],ring[(k+1)%NK],ring[k]))
                    rings.append(ring)
                b.faces.new(rings[0]);b.faces.new(rings[-1]);bmesh.ops.recalc_face_normals(b,faces=b.faces[:])
                def col(PP,NN,z0=z0,Ln=Ln,part=part):
                    if part=='sole': return np.tile(So,(len(PP),1))
                    c=np.tile(U,(len(PP),1));t=(PP[:,2]-z0)/Ln;c[t<.13]=A;c[t>.80]=U*.9;return c
                s.out(part+S,b,col)
            for q in range(4):
                t=.46+q*.075;z=z0+Ln*t;h=(ak[1]+.030)*(1-float(ss(.38,.80,np.array(t))))+.050*float(ss(.38,.80,np.array(t)));cx=ak[0]+(z-ak[2])*tw
                s.tube('lace',[(cx-.019,h-.006,z),(cx-.008,h+.0015,z+.002),(cx+.008,h+.0015,z+.002),(cx+.019,h-.006,z)],.0032,'foot'+S,srgb(lace),seg=6)
    def ao(s,n=40,dist=.35):
        allP=[];allF=[];o=0
        for m in s.meshes:
            if m['name'].startswith(('eye','lens','glass','print')): continue
            allP+= [V(p) for p in m['P']];allF+=[[int(i)+o for i in f] for f in m['F']];o+=len(m['P'])
        bv=BVHTree.FromPolygons(allP,allF);r=random.Random(1);dirs=[]
        ga=math.pi*(3-5**.5)
        for i in range(n):
            z=1-(i+.5)/n;q=math.sqrt(1-z*z);dirs.append((q*math.cos(i*ga),q*math.sin(i*ga),z))
        for m in s.meshes:
            A=np.ones(len(m['P']))
            if not m['name'].startswith(('eye','lens','glass','print')):
                for i,(p,nr) in enumerate(zip(m['P'],m['N'])):
                    nr=V(nr);
                    if nr.length<.5: continue
                    t=nr.orthogonal().normalized();b2=nr.cross(t);p0=V(p)+nr*.0025;hit=0;tot=0
                    for x,y,z in dirs:
                        h=bv.ray_cast(p0,t*x+b2*y+nr*z,dist);tot+=z
                        if h[0] is not None: hit+=z*(1-.6*h[3]/dist)
                    A[i]=1-hit/tot
            m['A']=A
    def save(s,path,meta=None):
        head=dict(bones=[[b,p and BI[p],[round(float(x),5) for x in s.J[b]]] for b,p in BONES],height=float(s.H),meshes=[],**(meta or {}));buf=bytearray()
        def put(a):
            while len(buf)%4: buf.append(0)
            o=len(buf);buf.extend(a.tobytes());return [o,a.size]
        for m in s.meshes:
            P=m['P'];lo,hi=P.min(0),P.max(0);q=np.round((P-lo)/np.maximum(hi-lo,1e-9)*65535).astype('<u2')
            idx=np.argsort(-m['W'],1)[:,:4];w=np.take_along_axis(m['W'],idx,1);w/=np.maximum(w.sum(1,keepdims=True),1e-9);wq=np.round(w*255).astype(int);wq[:,0]+=255-wq.sum(1)
            C=np.concatenate([m['C'],m['A'][:,None]],1)
            d=dict(name=m['name'],n=len(P),lo=lo.round(5).tolist(),hi=hi.round(5).tolist(),p=put(q),i=put(m['F'].astype('<u2').ravel()) if len(P)<65536 else put(m['F'].astype('<u4').ravel()),c=put(np.round(C*255).astype('u1')),si=put(idx.astype('u1')),sw=put(wq.astype('u1')),m={})
            for k,dv in m['M'].items():
                nz=np.nonzero(np.abs(dv).max(1)>2e-5)[0];mx=float(np.abs(dv).max()) or 1
                d['m'][k]=dict(s=mx,i=put(nz.astype('<u2')),d=put(np.round(dv[nz]/mx*32767).astype('<i2')))
            for k in('centre','radius'):
                if k in m:d[k]=m[k]
            head['meshes'].append(d)
        h=json.dumps(head,separators=(',',':')).encode();h+=b' '*((4-len(h)%4)%4)
        open(path,'wb').write(struct.pack('<I',len(h))+h+bytes(buf));print(path,os.path.getsize(path)//1024,'KB',{m['name']:len(m['P']) for m in s.meshes})
