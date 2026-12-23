from body import *
import random
def mat(name,col,rough,metal,coat=0,wear=None,bump=0,scale=60,emit=None,es=0,sheen=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links
    b=next(x for x in n if x.type=='BSDF_PRINCIPLED');I=b.inputs
    I['Base Color'].default_value=(*col,1);I['Roughness'].default_value=rough;I['Metallic'].default_value=metal;I['Coat Weight'].default_value=coat;I['Coat Roughness'].default_value=.12
    if sheen:I['Sheen Weight'].default_value=sheen
    if emit:I['Emission Color'].default_value=(*emit,1);I['Emission Strength'].default_value=es;return m
    tc=n.new('ShaderNodeTexCoord')
    ns=n.new('ShaderNodeTexNoise');ns.inputs['Scale'].default_value=7;ns.inputs['Detail'].default_value=9;ns.inputs['Roughness'].default_value=.65;l.new(tc.outputs['Object'],ns.inputs['Vector'])
    mr=n.new('ShaderNodeMapRange');mr.inputs['From Min'].default_value=.3;mr.inputs['From Max'].default_value=.7;mr.inputs['To Min'].default_value=max(.04,rough-.13);mr.inputs['To Max'].default_value=min(1,rough+.2)
    l.new(ns.outputs[0],mr.inputs[0]);l.new(mr.outputs[0],I['Roughness'])
    if wear:
        bv=n.new('ShaderNodeBevel');bv.inputs['Radius'].default_value=.007;bv.samples=4
        g=n.new('ShaderNodeNewGeometry');d=n.new('ShaderNodeVectorMath');d.operation='DOT_PRODUCT';l.new(bv.outputs[0],d.inputs[0]);l.new(g.outputs['Normal'],d.inputs[1])
        n2=n.new('ShaderNodeTexNoise');n2.inputs['Scale'].default_value=38;n2.inputs['Detail'].default_value=8;l.new(tc.outputs['Object'],n2.inputs['Vector'])
        ad=n.new('ShaderNodeMath');ad.operation='MULTIPLY_ADD';l.new(n2.outputs[0],ad.inputs[0]);ad.inputs[1].default_value=.16;l.new(d.outputs['Value'],ad.inputs[2])
        r=n.new('ShaderNodeMapRange');r.inputs['From Min'].default_value=1.045;r.inputs['From Max'].default_value=1.0;l.new(ad.outputs[0],r.inputs[0])
        mx=n.new('ShaderNodeMix');mx.data_type='RGBA';l.new(r.outputs[0],mx.inputs[0]);mx.inputs[6].default_value=(*col,1);mx.inputs[7].default_value=(*wear,1);l.new(mx.outputs[2],I['Base Color'])
        l.new(r.outputs[0],I['Metallic'])if metal<.5 else None
    if bump:
        v=n.new('ShaderNodeTexVoronoi');v.feature='DISTANCE_TO_EDGE';v.inputs['Scale'].default_value=scale;v.inputs['Randomness'].default_value=.0 if scale>90 else .25;l.new(tc.outputs['Object'],v.inputs['Vector'])
        rr=n.new('ShaderNodeMapRange');rr.inputs['From Max'].default_value=.09;l.new(v.outputs['Distance'],rr.inputs[0])
        bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.002;l.new(rr.outputs[0],bp.inputs['Height']);l.new(bp.outputs[0],I['Normal'])
    return m
V=Vector
def mirror(planes): return [(V((-p[0],p[1],p[2])),V((-n[0],n[1],n[2]))) for p,n in planes]
def plate(src,name,bones,planes,off,thick,m,sm=6,bevel=.004,lv=1):
    """cut a shell out of the body with planes, puff it out, relax it, give it thickness"""
    me=src.data.copy();ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob)
    for g in src.vertex_groups: ob.vertex_groups.new(name=g.name)
    ids={g.index for g in src.vertex_groups if any(g.name.startswith(b) for b in bones)}
    bm=bmesh.new();bm.from_mesh(me);dl=bm.verts.layers.deform.active
    kill=[f for f in bm.faces if sum(sum(v[dl].get(i,0) for i in ids) for v in f.verts)/len(f.verts)<.3]
    bmesh.ops.delete(bm,geom=kill,context='FACES')
    for p,n in planes: bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=V(p),plane_no=-V(n),clear_outer=True,dist=1e-5)
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
    # keep the largest island
    seen=set();best=[]
    for v in bm.verts:
        if v in seen: continue
        st=[v];isl=[];seen.add(v)
        while st:
            a=st.pop();isl.append(a)
            for e in a.link_edges:
                b=e.other_vert(a)
                if b not in seen: seen.add(b);st.append(b)
        if len(isl)>len(best):best=isl
    keep=set(best);bmesh.ops.delete(bm,geom=[v for v in bm.verts if v not in keep],context='VERTS')
    bm.normal_update()
    for v in bm.verts: v.co+=v.normal*off
    for _ in range(sm): bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if not v.is_boundary],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    for _ in range(10):   # iron the cut edges
        mv={}
        for v in bm.verts:
            if v.is_boundary:
                e=[x.other_vert(v).co for x in v.link_edges if x.is_boundary]
                if len(e)==2 and (e[0]-v.co).normalized().dot((e[1]-v.co).normalized())<-.45: mv[v]=v.co*.5+(e[0]+e[1])*.25
        for v,c in mv.items(): v.co=c
    bm.to_mesh(me);bm.free();me.materials.clear();me.materials.append(m);smooth(ob)
    fin(ob,thick,bevel,lv);return ob
def fin(ob,thick,bevel,lv=1):
    a=ob.modifiers.new('rig','ARMATURE');a.object=bpy.data.objects['rig']
    if thick:
        s=ob.modifiers.new('sol','SOLIDIFY');s.thickness=thick;s.offset=1;s.use_even_offset=False
    if bevel:
        b=ob.modifiers.new('bev','BEVEL');b.width=bevel;b.segments=2;b.limit_method='ANGLE';b.angle_limit=math.radians(50)
    if lv: s=ob.modifiers.new('sub','SUBSURF');s.levels=lv;s.render_levels=lv
def rigid(ob,bone):
    g=ob.vertex_groups.new(name=bone);g.add(range(len(ob.data.vertices)),1,'REPLACE')
def shell(name,loc,scale,rotv,cuts,m,bone,thick=.012,bevel=.004):
    bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=40,v_segments=24,radius=1)
    for p,n in cuts: bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=V(p),plane_no=-V(n),clear_outer=True)
    T=Matrix.Translation(loc)@Matrix.Rotation(rotv[2],4,'Z')@Matrix.Rotation(rotv[1],4,'Y')@Matrix.Rotation(rotv[0],4,'X')@Matrix.Diagonal((*scale,1));bm.transform(T)
    if T.determinant()<0: bmesh.ops.reverse_faces(bm,faces=bm.faces[:])
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);me.materials.append(m);smooth(ob);rigid(ob,bone);fin(ob,thick,bevel);return ob
def extr(name,pts,depth,T,m,bone=None,bevel=.002):
    bm=bmesh.new();f=bm.faces.new([bm.verts.new((x,0,z)) for x,z in pts]);r=bmesh.ops.extrude_face_region(bm,geom=[f]);bmesh.ops.translate(bm,verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,-depth,0));bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.transform(T)
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);me.materials.append(m)
    if bone: rigid(ob,bone);fin(ob,0,bevel,0)
    return ob
def head_shape(d):
    """helmet surface: direction -> radius vector; tapered jaw, brow ridge, swept crown"""
    x,y,z=d;p=2.35
    a,b,c=.104,.132,.150
    if z<0: a*=1-.34*(-z)**1.3;b*=1-.06*(-z);c=.150
    k=(abs(x/a)**p+abs(y/b)**p+abs(z/c)**p)**(-1/p);v=V((x,y,z))*k
    if y<0:
        v.y-=.014*max(0,1-abs(v.z+.085)/.05)*max(0,1-abs(v.x)/.05)      # chin
        v.y-=.010*max(0,1-abs(v.z-.045)/.03)*max(0,1-abs(v.x)/.09)      # brow
    v.z+=.012*max(0,1-abs(v.x)/.03)*max(0,z)                            # low crest
    return v
def helmet(ceram,graph,glow,c=V((0,-.058,1.868))):
    def surf(name,test,off,m,thick,res=150):
        bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=res,v_segments=res*2//3,radius=1)
        for v in bm.verts: v.co=head_shape(v.co.normalized())
        bm.normal_update();bmesh.ops.delete(bm,geom=[f for f in bm.faces if not test(f.calc_center_median())],context='FACES')
        for _ in range(4): 
            for v in [v for v in bm.verts if v.is_boundary]:
                e=[e.other_vert(v).co for e in v.link_edges if e.is_boundary]
                if len(e)==2: v.co=v.co*.4+(e[0]+e[1])*.3
        for v in bm.verts: v.co+=v.normal*off+c
        bm.verts.ensure_lookup_table();me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);me.materials.append(m);smooth(ob);rigid(ob,'head');fin(ob,thick,.0016,0);return ob
    # chevron visor: a V-shaped band sweeping up to the temples
    vis=lambda p:p.y<.0 and abs(p.z-(.004+.34*abs(p.x)))<.0125+.05*abs(p.x) and abs(p.x)<.094
    gap=lambda p,g:p.y<.01 and abs(p.z-(.004+.34*abs(p.x)))<.0125+.05*abs(p.x)+g and abs(p.x)<.094+g
    seam=lambda p:abs(abs(p.x)-(.040+.10*max(0,p.z)))<.0022 and p.z>.03 or abs(p.y-.018-.25*p.z)<.0024 or (p.y<0 and p.z<-.02 and abs(abs(p.x)-(.030-.12*(p.z+.02)))<.002)
    jaw=lambda p:p.z<-.045 and p.y<.018+.25*p.z and abs(p.x)<(.030-.12*(p.z+.02))
    surf('hInner',lambda p:not gap(p,-.001),-.006,graph,0)
    surf('visor',lambda p:gap(p,.004),-.009,glow,0)
    surf('hShell',lambda p:not gap(p,.003) and not seam(p) and not jaw(p) and p.z>-.115,0,ceram,.006)
    surf('hJaw',lambda p:not gap(p,.003) and not seam(p) and jaw(p),-.002,graph,.007)
    for s in (-1,1):   # ear hubs
        for r,d,m in((.030,.012,graph),(.021,.018,ceram),(.010,.0205,glow)):
            pts=[(r*math.cos(i*math.pi/3+math.pi/6),r*math.sin(i*math.pi/3+math.pi/6)) for i in range(6)]
            extr('ear',pts,d,Matrix.Translation(c+V((s*.097,.022,.004)))@Matrix.Rotation(math.radians(90*s),4,'Z'),m,'head',.0015)
def boot(src,s,m,m2):
    for nm,test,off,mm,lv in(('sole',lambda c:c.z<.075,.016,m,2),('ankle',lambda c:c.z<.17 and c.y>-.055,.014,m,2),('cap',lambda c:c.z<.07 and c.y<-.10,.021,m2,2)):
        bm=bmesh.new()
        for v in src.data.vertices:
            if v.co.x*s>.02 and test(v.co): bm.verts.new(v.co)
        r=bmesh.ops.convex_hull(bm,input=bm.verts[:]);bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
        me=bpy.data.meshes.new(nm);bm.to_mesh(me);bm.free();ob=bpy.data.objects.new(nm,me);bpy.context.collection.objects.link(ob);me.materials.append(mm);smooth(ob);rigid(ob,'foot'+('.L' if s==1 else '.R'))
        ar=ob.modifiers.new('rig','ARMATURE');ar.object=bpy.data.objects['rig']
        rm=ob.modifiers.new('rm','REMESH');rm.mode='VOXEL';rm.voxel_size=.006;rm.use_smooth_shade=True
        sm=ob.modifiers.new('sm','SMOOTH');sm.iterations=8;sm.factor=.5
        d=ob.modifiers.new('d','DISPLACE');d.strength=off;d.mid_level=0
def build():
    ob,rig=load();smooth(ob)
    ceram=mat('lacquer',(.012,.085,.11),.30,.55,.8,wear=(.50,.47,.42))
    graph=mat('titanium',(.20,.195,.19),.36,1,0,wear=(.55,.53,.5))
    suit=mat('suit',(.012,.013,.017),.55,.1,0,bump=.7,scale=120)
    glow=mat('glow',(1,.4,.05),.3,0,emit=(1,.26,.02),es=6)
    brass=mat('brass',(.55,.27,.07),.28,1,.1,wear=(.8,.55,.3))
    ob.data.materials.append(suit)
    am=ob.modifiers.new('rig','ARMATURE');am.object=rig;ss=ob.modifiers.new('sub','SUBSURF');ss.levels=1;ss.render_levels=1
    P=lambda *a:plate(ob,*a[:-1],**a[-1]) if isinstance(a[-1],dict) else plate(ob,*a)
    T=['spine','breast','clavicle','shoulder','neck','root','pelvis','upperarm']
    for s,mm in((1,lambda q:[(V(p),V(n)) for p,n in q]),(-1,mirror)):
        S='.L' if s==1 else '.R'
        P('pec',T,mm([((.010,0,0),(1,0,.0)),((0,0,1.445),(-.28,0,1)),((0,0,1.665),(-.35,-.1,-1)),((0,-.035,0),(-.25,-1,0)),((.205,0,1.55),(-1,0,-.25))]),.016,.012,ceram,{'sm':14,'bevel':.005})
        P('rib',T,mm([((.045,0,0),(1,0,.15)),((0,0,1.425),(.25,0,-1)),((0,0,1.27),(-.5,0,1)),((0,.055,0),(0,-1,0))]),.010,.009,graph,{'sm':10})
        P('scap',T,mm([((.022,0,0),(1,0,0)),((0,0,1.42),(-.45,0,1)),((0,0,1.68),(-.35,0,-1)),((0,.035,0),(-.1,1,0)),((.2,0,1.5),(-1,0,-.15))]),.014,.012,ceram,{'sm':12})
        P('lat',T,mm([((.030,0,0),(1,0,0)),((0,0,1.405),(.45,0,-1)),((0,0,1.22),(-.25,0,1)),((0,.03,0),(0,1,0))]),.010,.009,graph,{'sm':10})
        P('hip',['spine05','root','pelvis','upperleg01'],mm([((.085,0,0),(1,0,-.2)),((0,0,1.135),(0,0,-1)),((0,0,.975),(.55,0,1))]),.018,.010,ceram,{'sm':14})
        arm=['upperarm','shoulder'];a0=V((.227,-.023,1.621));a1=V((.432,-.026,1.393));w0=V((.581,-.239,1.25));d=(a1-a0).normalized();f=(w0-a1).normalized()
        P('bicep',arm,mm([((.12,0,0),(1,0,0)),(a0+d*.135,d),(a1-d*.062,-d)]),.010,.010,ceram,{'sm':8})
        P('elbow',['upperarm02','lowerarm01'],mm([((.12,0,0),(1,0,0)),(a1-d*.035,d),(a1+f*.035,-f),(a1,(-.0,1,.0))]),.012,.010,graph,{'sm':6})
        P('fore1',['lowerarm'],mm([((.12,0,0),(1,0,0)),(a1+f*.055,f),(a1+f*.175,-f)]),.013,.010,ceram,{'sm':8})
        P('fore2',['lowerarm','wrist'],mm([((.12,0,0),(1,0,0)),(a1+f*.187,f),(w0-f*.012,-f)]),.014,.011,graph,{'sm':8})
        P('hand',['wrist','metacarpal'],mm([((.12,0,0),(1,0,0)),(w0+f*.022,f),(w0+f*.085,-f),(w0,(.55,.1,1))]),.006,.006,ceram,{'sm':4,'bevel':.002})
        k=V((.162,-.034,.597))
        P('thighF',['upperleg','pelvis','root','spine05'],mm([((.022,0,0),(1,0,0)),((0,0,.955),(.5,0,-1)),((0,0,.70),(0,0,1)),((0,.03,0),(.25,-1,0))]),.013,.011,ceram,{'sm':12})
        P('thighB',['upperleg','pelvis','root','spine05'],mm([((.022,0,0),(1,0,0)),((0,0,.90),(.3,0,-1)),((0,0,.71),(0,0,1)),((0,.045,0),(-.25,1,0))]),.010,.009,graph,{'sm':10})
        P('knee',['upperleg','lowerleg'],mm([((.022,0,0),(1,0,0)),((0,0,.675),(0,0,-1)),((0,0,.545),(0,0,1)),((0,-.03,0),(0,-1,0))]),.022,.012,graph,{'sm':8})
        P('shin',['lowerleg'],mm([((.022,0,0),(1,0,0)),((0,0,.525),(0,0,-1)),((0,0,.155),(0,.25,1)),((0,-.005,0),(0,-1,0))]),.015,.012,ceram,{'sm':12})
        P('calf',['lowerleg'],mm([((.022,0,0),(1,0,0)),((0,0,.50),(0,0,-1)),((0,0,.20),(0,0,1)),((0,.012,0),(0,1,0))]),.012,.010,graph,{'sm':10})
        boot(ob,s,graph,ceram)
        # layered pauldrons
        R=math.radians
        for i,(dz,sc,mm2) in enumerate(((0,1.0,ceram),(-.045,.95,graph),(-.085,.90,ceram))):
            c=a0+V((.018+.022*i,-.002,.012+dz*.75));shell('paul',V((s*c.x,c.y,c.z)),(.105*sc,.108*sc,.098*sc),(0,s*R(38+7*i),0),[((0,0,.18 if i==0 else -.02),(0,0,1))] if i==0 else [((0,0,-.02),(0,0,1)),((0,0,.52),(0,0,-1))],mm2,'upperarm01'+S if i else 'shoulder01'+S,.010,.004)
        c=a0+V((.03,0,.07));hexp=[(.026*math.cos(i*math.pi/3+math.pi/6),.026*math.sin(i*math.pi/3+math.pi/6)) for i in range(6)]
    for i,(z0,z1) in enumerate(((1.362,1.425),(1.292,1.352),(1.222,1.282),(1.15,1.212))):
        w=.052-.004*i;P('abs',T,[((w,0,0),(-1,0,0)),((-w,0,0),(1,0,0)),((0,0,z0),(0,0,1)),((0,0,z1),(0,0,-1)),((0,-.03,0),(0,-1,0))],.016,.010,graph if i%2 else ceram,{'sm':8,'bevel':.003})
    for i in range(7):
        z=1.17+i*.072;P('spn',T,[((.016,0,0),(-1,0,0)),((-.016,0,0),(1,0,0)),((0,0,z),(0,0,1)),((0,0,z+.058),(0,0,-1)),((0,.02,0),(0,1,0))],.016,.012,brass if i%3==0 else graph,{'sm':3,'bevel':.003,'lv':0})
    P('belt',['spine05','spine04','root','pelvis','upperleg01'],[((0,0,1.098),(0,.1,1)),((0,0,1.142),(0,-.1,-1))],.020,.012,graph,{'sm':10})
    P('collar',['neck','spine01','clavicle','shoulder'],[((0,0,1.685),(0,.35,1)),((0,0,1.755),(0,-.4,-1))],.020,.012,graph,{'sm':10})
    helmet(ceram,graph,glow)
    # emblem on the chest: hexagon ring with a tick
    hx=lambda r:[(r*math.cos(i*math.pi/3+math.pi/6),r*math.sin(i*math.pi/3+math.pi/6)) for i in range(6)]
    E=Matrix.Translation((0,-.205,1.535))@Matrix.Rotation(math.radians(-14),4,'X')
    extr('emb0',hx(.056),.022,E,graph,'spine02',.003);extr('emb1',hx(.047),.0245,E,glow,'spine02',.001);extr('emb2',hx(.039),.0265,E,graph,'spine02',.001)
    extr('tick',[(-.022,.003),(-.013,.012),(-.004,.002),(.018,.024),(.026,.015),(-.004,-.016)],.029,E,glow,'spine02',.0006)
    return ob,rig
def pose(rig):
    X,Y,Z=(1,0,0),(0,1,0),(0,0,1)
    X=V(X);Y=V(Y);Z=V(Z)
    for s,S in((1,'.L'),(-1,'.R')):
        rot(rig,'upperarm01'+S,Y,s*20);rot(rig,'upperarm01'+S,X,-6 if s==1 else 4)
        rot(rig,'lowerarm01'+S,Y,s*12);rot(rig,'lowerarm01'+S,X,16 if s==1 else 24)
        rot(rig,'upperleg01'+S,Y,-s*3)
        for f in range(1,6):
            for j in range(1,4):
                b=f'finger{f}-{j}{S}'
                if b in rig.pose.bones: rig.pose.bones[b].rotation_mode='XYZ';rot(rig,b,Y,s*(22 if f>1 else 8))
    rot(rig,'upperleg01.R',X,-9);rot(rig,'lowerleg01.R',X,10);rot(rig,'spine03',Z,-5);rot(rig,'neck01',Z,10);rot(rig,'head',Z,9);rot(rig,'head',X,5)
