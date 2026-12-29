from char import *
import time
def fold(P,k=1):   # soft fabric folds
    return .0035*k*(math.sin(P[1]*46+P[0]*31+math.sin(P[2]*38)*1.6)*.6+math.sin(P[0]*70-P[1]*24+P[2]*30)*.4)
def arm_cut(s,S,t):
    a,b=s.J['larm'+S],s.J['hand'+S];u=s.J['uarm'+S]
    p,n=(u+(a-u)*t,(a-u)) if t<=1 else (a+(b-a)*(t-1),(b-a))
    n=n/np.linalg.norm(n);sg=1 if S=='L' else -1;lim=abs(s.J['uarm'+S][0])*.98
    return (p,n,lambda c,sg=sg,lim=lim:c.x*sg>lim)
def crotch(s):
    ids=sorted({i for f in groups['helper-tights'] for i in f});P=s.P[ids];k=(abs(P[:,0])<.012)&(P[:,1]<s.J['hips'][1]);return P[k,1].min()
def shirt(s,sleeve,hem,off,colour,name='shirt',loose=.0,neckup=0.0,puff=0):
    J=s.J;hy=crotch(s)+hem;ny=J['neck'][1]+.012+neckup
    keep=lambda P,W:(P[:,1]>hy-.06)
    cuts=[((0,hy,0),(0,-1,0),lambda c:abs(c.x)<abs(J['uarmL'][0])*1.25),((0,ny,J['neck'][2]),(0,.92,.38),lambda c:abs(c.x)<abs(J['uarmL'][0])*.7)]+[arm_cut(s,S,sleeve) for S in 'LR']
    top=J['chest'][1]
    def o(c):
        w=np.clip((top-c.y)/(top-hy),0,1) if abs(c.x)<abs(J['uarmL'][0])*1.15 else .35+puff*np.clip((abs(c.x)-abs(J['uarmL'][0]))/.1,0,1);return off+loose*w
    return s.cloth(name,groups['helper-tights'],keep,cuts,o,7,colour,push=lambda c:fold(c,1.2))
def trousers(s,leg,off,loose,colour,name='pants',waist=.075):
    J=s.J;wy=J['hips'][1]+waist
    keep=lambda P,W:(P[:,1]<wy+.05)&(W[:,[BI['uarmL'],BI['uarmR'],BI['larmL'],BI['larmR'],BI['handL'],BI['handR']]].sum(1)<.05)&(np.abs(P[:,0])<abs(J['uarmL'][0])*1.3)
    ky,ay=J['llegL'][1],J['footL'][1];hy=(ky+(J['ulegL'][1]-ky)*(1-leg)) if leg<=1 else ky-(ky-ay)*(leg-1)
    top=J['ulegL'][1]
    o=lambda c:off+loose*float(np.clip((top-c.y)/(top-hy+1e-6),0,1))
    return s.cloth(name,groups['helper-tights'],keep,[((0,wy,0),(0,1,0),lambda c:1),((0,hy,0),(0,-1,0),lambda c:1)],o,6,colour,push=lambda c:fold(c,1.0))
def cover(s,sleeve,leg,shoe=True):
    J=s.J
    def f(P,W):
        h=W[:,[BI[b] for b in('hips','spine1','spine2')]].sum(1)+W[:,BI['chest']]*(P[:,1]<J['neck'][1]-.02)
        for S in 'LR':
            sg=1 if S=='L' else -1
            t=np.clip(((P-J['uarm'+S])@(J['larm'+S]-J['uarm'+S]))/((J['larm'+S]-J['uarm'+S])@(J['larm'+S]-J['uarm'+S])),-1,1)
            if sleeve<=1: h+=(W[:,BI['uarm'+S]]+W[:,BI['clav'+S]])*(t<sleeve-.12)*(P[:,1]<J['neck'][1]+.0)
            else:
                u=((P-J['larm'+S])@(J['hand'+S]-J['larm'+S]))/((J['hand'+S]-J['larm'+S])@(J['hand'+S]-J['larm'+S]))
                h+=(W[:,BI['uarm'+S]]+W[:,BI['clav'+S]])*(P[:,1]<J['neck'][1])+W[:,BI['larm'+S]]*(u<sleeve-1-.1)
            ky,ay,ty=J['lleg'+S][1],J['foot'+S][1],J['uleg'+S][1];hy=(ky+(ty-ky)*(1-leg)) if leg<=1 else ky-(ky-ay)*(leg-1)
            h+=(W[:,BI['uleg'+S]]+W[:,BI['lleg'+S]])*(P[:,1]>hy+.03)
            if shoe: h+=(W[:,BI['foot'+S]]+W[:,BI['toe'+S]]*1)*1.0
        return np.clip(h,0,1)
    return f
def bag(s,colour='c0432c'):
    J=s.J;ch=J['chest'];y=(J['spine2'][1]+ch[1])/2;P=s.P[sorted({i for f in groups['body'] for i in f})];back=P[(abs(P[:,1]-y)<.03)&(abs(P[:,0])<.05),2].min();k=s.H/1.25
    C=srgb(colour);s.box('bag',(0,y-.005,back-.066*k),(.23*k,.30*k,.115*k),'spine2',C,bev=.036*k,seg=4)
    s.box('bagpocket',(0,y-.065*k,back-.132*k),(.17*k,.13*k,.04*k),'spine2',C*.82,bev=.017*k,seg=3)
    ids,PP,F=s.take([f for f in groups['helper-tights'] if W0[f][:,[BI[x+S] for x in('uarm','larm','hand','f1a','f2a','f3a','f4a','f5a') for S in 'LR']].sum(1).max()<.6]);bv=BVHTree.FromPolygons([V(p) for p in PP],F)
    for sg in(1,-1):
        pts=[];x=sg*abs(J['uarmL'][0])*.62;zc=J['spine2'][2];ys=J['uarmL'][1]
        for a in np.linspace(1.0*math.pi,0.12*math.pi,16):
            o=V((x,ys-.02*k,zc));d=V((0,math.sin(a),math.cos(a)));h=bv.ray_cast(o+d*.5,-d)
            if h[0]: pts.append(h[0]+d*.021)
        lo=y-.075*k;y1=pts[-1].y
        for q in np.linspace(.15,1,7):
            h=bv.ray_cast(V((x*(1+.18*q),y1+(lo-y1)*q,.6)),V((0,0,-1)))
            if h[0]: pts.append(h[0]+V((0,0,.021)))
        for a in np.linspace(.25,.92,8)*math.pi:
            d=V((sg*math.sin(a),0,math.cos(a)));h=bv.ray_cast(V((0,lo-.02*k*a/math.pi,zc))+d*.5,-d)
            if h[0]: pts.append(h[0]+d*.020)
        for _ in range(4): pts=[pts[0]]+[(pts[i-1]+pts[i]*2+pts[i+1])/4 for i in range(1,len(pts)-1)]+[pts[-1]]
        s.tube('strap',pts,.015*k,'spine2',srgb('3a2a26'),flat=.35)
def slides(s,strap,sole,v=False):
    ids,PP,F=s.take(groups['body']);bv=BVHTree.FromPolygons([V(p) for p in PP],F)
    for S,sg in(('L',1),('R',-1)):
        f=s.J['foot'+S];tt=s.J['toe'+S];Q=PP[(PP[:,0]*sg>0)&(PP[:,1]<.04)];z0,z1=Q[:,2].min(),Q[:,2].max();c=((f[0]+tt[0])/2+sg*.004,-.004,(z0+z1)/2);tw=math.atan2(tt[0]-f[0],tt[2]-f[2])*.8;wd=(Q[:,0].max()-Q[:,0].min())*.92
        s.box('sole'+S,c,(wd,.024,z1-z0+.022),'foot'+S,srgb(sole),bev=.011,seg=3,rot=__import__('mathutils').Matrix.Rotation(tw,3,'Y'),shape=lambda q:(q[0]*(1-.26*max(0,-q[2]/(z1-z0)*2)),q[1],q[2]))
        def over(z,x0,x1,rad,flat,n=13):
            line=[]
            for u in np.linspace(x0,x1,n):
                a=u*math.pi*.5;cx=f[0]+(z(u)-f[2])*math.tan(tw);o=V((cx,.022,z(u)));d=V((math.sin(a),math.cos(a),0));h=bv.ray_cast(o+d*.12,-d)
                if h[0]: line.append(h[0]+d*rad*.45)
            for _ in range(2): line=[line[0]]+[(line[i-1]+line[i]*2+line[i+1])/4 for i in range(1,len(line)-1)]+[line[-1]]
            s.tube('strapf',line,rad,'foot'+S,srgb(strap),flat=flat)
        if v:
            over(lambda u:tt[2]+.012-.055*max(0,u),0,1.05,.0065,.6);over(lambda u:tt[2]+.012-.055*max(0,-u),-1.05,0,.0065,.6)
        else:
            for q in range(5): over(lambda u,q=q:tt[2]-.052+q*.013,-1.08,1.08,.0088,.55)
def check_shirt(PP,NN): return np.tile(srgb('f3efe4'),(len(PP),1))
which=sys.argv[1:] or['kid','grad','dev'];OUT=os.path.dirname(os.path.abspath(__file__))+'/out/';os.makedirs(OUT,exist_ok=True)
for w in which:
    t=time.time()
    if w=='kid':
        s=Boy(0,1.30);s.skin(cover(s,.62,.86,False));s.eyes();s.brows();s.hair(L=.058)
        shirt(s,.66,.012,.013,check_shirt,loose=.012,puff=.02);trousers(s,.88,.010,.020,srgb('2f4a6b'));bag(s)
        slides(s,'8a2f22','3b2a20',v=True);s.teeth()
    elif w=='grad':
        s=Boy(.55,1.2);s.skin(cover(s,1.9,1.95));s.eyes();s.brows();s.hair(L=.050,seed=5)
        trousers(s,1.96,.008,.006,srgb('23262d'));shoes=s.shoes('1b1a1c','101012','1b1a1c','2b2b30')
        shirt(s,.5,.05,.006,srgb('f4f1ea'),neckup=.02)
        J=s.J;gc=srgb('15182a')
        # gown: wide body to the shin, wide sleeves, open neck with a coloured hood
        hy=J['llegL'][1]*.62
        s.teeth();s.glasses();shirt(s,1.86,.05,.020,gc,name='gowntop',loose=.02,puff=.035)
        b=bmesh.new();dl=b.verts.layers.deform.new('d');wy=J['chest'][1]-.055;ids,PP,F=s.take([f for f in groups['helper-tights'] if W0[f][:,[BI[x+S] for x in('uarm','larm','hand','f1a','f2a','f3a','f4a','f5a') for S in 'LR']].sum(1).max()<.5]);bv=BVHTree.FromPolygons([V(p) for p in PP],F);R=26;K=72;rings=[]
        TQ=np.array(PP);TW=W0[ids][:,[BI[x+S] for x in('clav','uarm') for S in 'LR']].sum(1)
        def ext(y):
            q=TQ[(abs(TQ[:,1]-y)<.03)&(TW<.25)];return np.abs(q[:,0]).max(),q[:,2].max()-J['hips'][2],J['hips'][2]-q[:,2].min()
        for i in range(R+1):
            t=i/R;y=wy+(hy-wy)*t;ring=[]
            for k in range(K):
                a=k/K*2*math.pi;d=V((math.sin(a),0,math.cos(a)));yy=max(y,J['hips'][1]-.06);ex=ext(yy);rz=ex[1] if d.z>0 else ex[2];base=1/math.sqrt((d.x/ex[0])**2+(d.z/rz)**2)
                rad=base+.040+.075*t**1.1+.016*t*math.sin(a*11+math.sin(a*3)*1.2);v=b.verts.new(V((0,y,J['hips'][2]))+d*rad*(1.0))
                lw=float(ss(.30,1.0,np.array(t)))*.62;l=float(ss(-.5,.5,np.array(d.x)));v[dl][BI['ulegL']]=lw*l*.6;v[dl][BI['llegL']]=lw*l*.4*t;v[dl][BI['ulegR']]=lw*(1-l)*.6;v[dl][BI['llegR']]=lw*(1-l)*.4*t
                tot=sum(v[dl].values());v[dl][BI['hips']]=(1-tot)*min(1,t*4);v[dl][BI['spine2']]=(1-tot)*(1-min(1,t*4));ring.append(v)
            rings.append(ring)
        for i in range(R):
            for k in range(K): b.faces.new((rings[i][k],rings[i+1][k],rings[i+1][(k+1)%K],rings[i][(k+1)%K]))
        b.normal_update();s.out('gown',b,gc)
        # hood: V over the chest
        pts=[]
        for u in np.linspace(-1,1,33):
            au=abs(u);x=u*.115 if au<.6 else math.copysign(.069+(au-.6)*-.16,u);y=J['neck'][1]-.0-(.0 if au<.0 else 0)
            pts.append((x,au))
        for off,cc,rr in((0,'d9a63a',.013),(.020,'b8432f',.010)):
            line=[]
            for u in np.linspace(-1,1,41):
                au=abs(u);ang=au*2.6
                # from the back of the neck, over the shoulders, to a point on the chest
                if au<.5: a=math.pi-au/.5*math.pi*.62;d=V((math.sin(a)*(1 if u>=0 else -1),0,math.cos(a)));o=V((0,J['neck'][1]-.012-off,J['neck'][2]))
                else:
                    q=(au-.5)/.5;x0=math.sin(math.pi*.38)*.085*(1-q)*(1+off*8);y=J['neck'][1]-.012-off-q*(.17);o=V((x0*(1 if u>=0 else -1),y,J['neck'][2]));d=V((0,0,1))
                h=bv.ray_cast(o+d*.5,-d)
                if h[0]: line.append(h[0]+d*(.034 if au<.5 else .044))
            for _ in range(3): line=[line[0]]+[(line[i-1]+line[i]*2+line[i+1])/4 for i in range(1,len(line)-1)]+[line[-1]]
            s.tube('hood',line,rr*1.15,'chest',srgb(cc),flat=.6)
        # mortarboard
        top=s.H;hc=s.J['head'];zc=(s.eye['L'][0][2]-.075*s.hscale)
        s.box('board',(0,top+.030,zc),(.245,.012,.245),'head',gc*1.15,bev=.004,seg=2,rot=__import__('mathutils').Matrix.Rotation(math.radians(45),3,'Y'))
        b=bmesh.new();b.verts.layers.deform.new('d');bmesh.ops.create_cone(b,cap_ends=False,segments=40,radius1=.108*s.hscale,radius2=.094*s.hscale,depth=.085)
        for v in b.verts:v.co=V((v.co.x*.88,v.co.z+top-.008,v.co.y*1.05+zc))
        bmesh.ops.recalc_face_normals(b,faces=b.faces[:]);s.rigid(b,'head');s.out('boardband',b,gc)
        s.tube('tassel',[(0,top+.040,zc),(.06,top+.041,zc+.06),(.118,top+.036,zc+.115),(.124,top-.0,zc+.121),(.125,top-.065,zc+.122)],.0035,'head',srgb('e2b04a'));s.box('tasselend',(.125,top-.088,zc+.122),(.018,.055,.018),'head',srgb('e2b04a'),bev=.005)
    else:
        s=Boy(.9,1.17);s.skin(cover(s,1.86,.93,False),sock=s.J['llegL'][1]*.52);s.eyes();s.brows();s.teeth();s.hair(L=.056,seed=9,fade=1,colour='15100f');s.beard();s.glasses();slides(s,'26282c','3a3b3e')
        J=s.J;trousers(s,.96,.012,.034,srgb('141519'))
        ids,PP,F=s.take(groups['helper-tights']);bv=BVHTree.FromPolygons([V(p) for p in PP],F);ht=J['ulegL'][1];hb=J['llegL'][1]+(ht-J['llegL'][1])*.04
        for sg in(1,-1):
            for off in(0,.30):
                line=[]
                for q in np.linspace(0 if not off else .55,1,16):
                    y=ht+.02-(ht+.02-hb-.012)*q;cx=J['ulegL'][0]*sg+(J['llegL'][0]-J['ulegL'][0])*sg*np.clip((ht-y)/(ht-J['llegL'][1]),0,1);cz=J['ulegL'][2]+(J['llegL'][2]-J['ulegL'][2])*np.clip((ht-y)/(ht-J['llegL'][1]),0,1);a=math.pi*(.5-(off*max(0,(q-.55)/.45)+.08*max(0,q-.6)));d=V((sg*math.sin(a),0,math.cos(a)));h=bv.ray_cast(V((cx,y,cz))+d*.4,-d)
                    if h[0]: line.append(h[0]+d*(.0135+.034*np.clip((ht-y)/(ht-hb),0,1)))
                s.tube('stripe',line,.011,'uleg'+('L' if sg>0 else 'R'),srgb('f1f0ec'),flat=.28)
        hd=srgb('62789f');J=s.J
        shirt(s,1.88,.018,.017,hd,name='hoodie',loose=.014,neckup=.012,puff=.012)
        ids,PP,F=s.take(groups['helper-tights']);bv=BVHTree.FromPolygons([V(p) for p in PP],F)
        for q,(rr,ex) in enumerate(((.026,.030),(.022,.010))):    # hood roll resting round the neck
            line=[]
            for a in np.linspace(0,2*math.pi,40,endpoint=False):
                d=V((math.sin(a),0,math.cos(a)));bk=(1-math.cos(a))/2;y=J['neck'][1]+.016-.052*(1-bk)+q*.016;o=V((0,y,J['neck'][2]));r0=.062+.030*bk+ex*.7+abs(math.sin(a))*.012;line.append(o+d*r0+V((0,.012*bk,0)))
            s.tube('hood',line,rr,'chest',hd*(.96-.1*q),flat=1.1,closed=True,seg=10)
        m_=__import__('mathutils').Matrix.Rotation(math.radians(-18),3,'X');s.box('hoodsack',(0,J['neck'][1]-.055,J['neck'][2]-.105),(.20,.17,.085),'chest',hd*.93,bev=.04,seg=5,rot=m_)
        for sg in(1,-1):
            z=[]
            for t in np.linspace(0,1,8):
                o=V((sg*(.030+.004*t),J['neck'][1]-.038-.11*t,J['neck'][2]));h=bv.ray_cast(o+V((0,0,.5)),V((0,0,-1)));z.append(h[0]+V((0,0,.031)))
            s.tube('cord',z,.0032,'chest',srgb('9fb0cc'))
        # front pocket, a mint swirl print (our own drawing), neck chain and watch
        def patch(name,x0,x1,y0,y1,off,colour,nx=18,ny=12,shape=None):
            b=bmesh.new();b.verts.layers.deform.new('d');G=[]
            for j in range(ny+1):
                row=[]
                for i in range(nx+1):
                    y=y0+(y1-y0)*j/ny;k=shape(j/ny) if shape else 1;x=(x0+(x1-x0)*i/nx)*k;h=bv.ray_cast(V((x,y,.6)),V((0,0,-1)));edge=min(i,nx-i,j,ny-j)==0;row.append(b.verts.new((x,y,h[0].z+off*(.62 if edge else 1))))
                G.append(row)
            for _ in range(3):
                for j in range(1,ny):
                    for i in range(1,nx): G[j][i].co.z=(G[j-1][i].co.z+G[j+1][i].co.z+G[j][i-1].co.z+G[j][i+1].co.z)/4
            for j in range(ny):
                for i in range(nx): b.faces.new((G[j][i],G[j][i+1],G[j+1][i+1],G[j+1][i]))
            b.normal_update();dl=b.verts.layers.deform.active
            for v in b.verts:
                t_=float(ss(J['spine1'][1],J['chest'][1],np.array(v.co.y)));v[dl][BI['spine1']]=(1-t_);v[dl][BI['spine2']]=t_
            return s.out(name,b,colour)
        yb=crotch(s)+.045;patch('pocket',-.115,.115,yb,yb+.115,.052,hd*.93,shape=lambda q:1-.38*max(0,q-.35)/.65)
        yp=J['spine2'][1]+.105;m=patch('print',-.060,.060,yp-.060,yp+.060,.0445,srgb('ffffff'));m['centre']=[0,float(yp),0];m['radius']=.060
        hn=s.J['handL'];hv=(s.J['handL']-s.J['larmL']);hv/=np.linalg.norm(hv)
    print('built',round(time.time()-t,1));s.ao();print('ao',round(time.time()-t,1));s.save(OUT+w+'.bin',dict(kind=w))
