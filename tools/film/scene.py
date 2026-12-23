import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from hero import *
import numpy as np
S=os.getcwd()+'/'
FOG=(.030,.034,.060)
def fogmix(m,dens=1/400):
    """aerial haze: blend any material into the haze colour with distance (no noisy volume needed)"""
    n=m.node_tree.nodes;l=m.node_tree.links;out=next(x for x in n if x.type=='OUTPUT_MATERIAL');src=out.inputs[0].links[0].from_socket
    cd=n.new('ShaderNodeCameraData');g=n.new('ShaderNodeNewGeometry');sp=n.new('ShaderNodeSeparateXYZ');l.new(g.outputs['Position'],sp.inputs[0])
    k=n.new('ShaderNodeMath');k.operation='MULTIPLY';k.inputs[1].default_value=-dens;l.new(cd.outputs['View Distance'],k.inputs[0])
    e=n.new('ShaderNodeMath');e.operation='EXPONENT';l.new(k.outputs[0],e.inputs[0])
    iv=n.new('ShaderNodeMath');iv.operation='SUBTRACT';iv.inputs[0].default_value=1;l.new(e.outputs[0],iv.inputs[1])
    hz=n.new('ShaderNodeMapRange');hz.inputs['From Min'].default_value=-230;hz.inputs['From Max'].default_value=60;l.new(sp.outputs['Z'],hz.inputs[0])
    c=n.new('ShaderNodeMix');c.data_type='RGBA';l.new(hz.outputs[0],c.inputs[0]);c.inputs[6].default_value=(.34,.12,.035,1);c.inputs[7].default_value=(*FOG,1)
    em=n.new('ShaderNodeEmission');l.new(c.outputs[2],em.inputs[0]);mx=n.new('ShaderNodeMixShader');l.new(iv.outputs[0],mx.inputs[0]);l.new(src,mx.inputs[1]);l.new(em.outputs[0],mx.inputs[2]);l.new(mx.outputs[0],out.inputs[0])
def citymat():
    m=bpy.data.materials.new('city');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=next(x for x in n if x.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=(.02,.022,.03,1);b.inputs['Roughness'].default_value=.35
    uv=n.new('ShaderNodeUVMap');uv.uv_map='UVMap'
    fl=n.new('ShaderNodeVectorMath');fl.operation='FLOOR';l.new(uv.outputs[0],fl.inputs[0]);fr=n.new('ShaderNodeVectorMath');fr.operation='FRACTION';l.new(uv.outputs[0],fr.inputs[0])
    wn=n.new('ShaderNodeTexWhiteNoise');wn.noise_dimensions='2D';l.new(fl.outputs[0],wn.inputs['Vector'])
    # floors light up together: low-frequency noise raises the chance
    ns=n.new('ShaderNodeTexNoise');ns.inputs['Scale'].default_value=.22;l.new(fl.outputs[0],ns.inputs['Vector'])
    sx=n.new('ShaderNodeSeparateXYZ');l.new(fr.outputs[0],sx.inputs[0])
    def M(op,a,b=None):
        x=n.new('ShaderNodeMath');x.operation=op
        for i,q in enumerate((a,b)):
            if q is None: continue
            if isinstance(q,(int,float)):x.inputs[i].default_value=q
            else:l.new(q,x.inputs[i])
        return x.outputs[0]
    win=M('MULTIPLY',M('MULTIPLY',M('GREATER_THAN',sx.outputs[0],.12),M('LESS_THAN',sx.outputs[0],.88)),M('MULTIPLY',M('GREATER_THAN',sx.outputs[1],.28),M('LESS_THAN',sx.outputs[1],.80)))
    on=M('GREATER_THAN',M('ADD',wn.outputs['Value'],M('MULTIPLY',ns.outputs[0],1.25)),1.36)
    sc=n.new('ShaderNodeSeparateColor');l.new(wn.outputs['Color'],sc.inputs[0])
    cr=n.new('ShaderNodeValToRGB');l.new(sc.outputs[1],cr.inputs[0]);e=cr.color_ramp.elements;e[0].color=(1,.42,.12,1);e[1].color=(.55,.78,1,1);e[1].position=1;q=e.new(.72);q.color=(1,.68,.36,1)
    l.new(cr.outputs[0],b.inputs['Emission Color']);l.new(M('MULTIPLY',M('MULTIPLY',win,on),M('ADD',.5,M('MULTIPLY',sc.outputs[2],2.6))),b.inputs['Emission Strength'])
    fogmix(m);m.cycles.emission_sampling='NONE';return m
def city():
    random.seed(11);vs=[];fs=[];uv=[]
    def box(x,y,z0,z1,w,d,a):
        c,s=math.cos(a),math.sin(a);p=[(x+c*u-s*v,y+s*u+c*v) for u,v in((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2))];i=len(vs)
        vs.extend([(a,b,z0) for a,b in p]+[(a,b,z1) for a,b in p]);o=random.randint(0,900)
        for k in range(4):
            j=(k+1)%4;fs.append((i+k,i+j,i+4+j,i+4+k));L=round((w if k%2==0 else d)/1.45);H=round((z1-z0)/3.1);uv.extend([(o,o),(o+L,o),(o+L,o+H),(o,o+H)]);o+=60
        fs.append((i+4,i+5,i+6,i+7));uv.extend([(.02,.02)]*4)
    G=-235
    for gx in range(-26,27):
        for gy in range(-26,27):
            x=gx*46+random.uniform(-4,4);y=gy*46+random.uniform(-4,4);r=math.hypot(x,y)
            if r<62: continue
            w=random.uniform(22,36);d=random.uniform(22,36);core=math.exp(-((x+120)**2+(y-380)**2)/90000)+.7*math.exp(-((x-420)**2+(y+260)**2)/60000)+.6*math.exp(-((x+350)**2+(y+330)**2)/70000)
            h=random.uniform(45,120)+random.random()**3*110+core*random.uniform(60,250)
            if r<140:h=min(h,random.uniform(95,150))
            box(x,y,G,G+h,w,d,0)
            if h>130: box(x,y,G+h,G+h*1.13,w*.66,d*.66,0)
            if h>210: box(x,y,G+h*1.13,G+h*1.22,w*.35,d*.35,0);box(x,y,G+h*1.22,G+h*1.42,1.2,1.2,0)
    me=bpy.data.meshes.new('city');me.from_pydata(vs,[],fs);u=me.uv_layers.new(name='UVMap');u.data.foreach_set('uv',[c for t in uv for c in t]);o=bpy.data.objects.new('city',me);bpy.context.collection.objects.link(o);me.materials.append(citymat())
    # street level: rivers of traffic
    m=bpy.data.materials.new('st');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=next(x for x in n if x.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(.01,.01,.012,1);b.inputs['Emission Color'].default_value=(1,.36,.08,1);b.inputs['Emission Strength'].default_value=2.4
    m.cycles.emission_sampling='NONE';bpy.ops.mesh.primitive_plane_add(size=2600,location=(0,0,G));bpy.context.object.data.materials.append(m);fogmix(m)
def roof():
    m=bpy.data.materials.new('wet');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=next(x for x in n if x.type=='BSDF_PRINCIPLED');tc=n.new('ShaderNodeTexCoord')
    a=n.new('ShaderNodeTexNoise');a.inputs['Scale'].default_value=.55;a.inputs['Detail'].default_value=6;l.new(tc.outputs['Object'],a.inputs['Vector'])
    r=n.new('ShaderNodeMapRange');r.inputs['From Min'].default_value=.46;r.inputs['From Max'].default_value=.56;r.inputs['To Min'].default_value=.03;r.inputs['To Max'].default_value=.55;l.new(a.outputs[0],r.inputs[0]);l.new(r.outputs[0],b.inputs['Roughness'])
    f=n.new('ShaderNodeTexNoise');f.inputs['Scale'].default_value=14;f.inputs['Detail'].default_value=12;l.new(tc.outputs['Object'],f.inputs['Vector'])
    c=n.new('ShaderNodeMapRange');c.inputs['To Min'].default_value=.012;c.inputs['To Max'].default_value=.075;l.new(f.outputs[0],c.inputs[0]);l.new(c.outputs[0],b.inputs['Base Color'])
    bp=n.new('ShaderNodeBump');bp.inputs['Distance'].default_value=.02;l.new(f.outputs[0],bp.inputs['Height']);st=n.new('ShaderNodeMath');st.operation='MULTIPLY';l.new(r.outputs[0],st.inputs[0]);st.inputs[1].default_value=.7;l.new(st.outputs[0],bp.inputs['Strength']);l.new(bp.outputs[0],b.inputs['Normal'])
    def bx(c,s,mm=m,bv=.03):
        bpy.ops.mesh.primitive_cube_add(size=1,location=c);o=bpy.context.object;o.scale=s;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(mm);x=o.modifiers.new('b','BEVEL');x.width=bv;x.segments=3;return o
    bx((0,-7.4,-.75),(18,16,.5));bx((0,.35,-.30),(18,1.0,.6));bx((0,.42,-.62),(18.3,1.25,.16))      # deck, parapet he stands on, cornice
    mt=mat('duct',(.10,.10,.105),.42,.9)
    for x,y,w,d,h in((-5.6,-6.2,2.2,1.6,1.5),(5.9,-8.5,2.6,2.2,2.1),(6.6,-3.4,1.1,1.1,.9)): bx((x,y,-.5+h/2),(w,d,h),mt,.04)
    for x,y,h in((-6.4,-4.4,6.5),(7.1,-4.8,4.6)): bx((x,y,-.5+h/2),(.06,.06,h),mt,.01);bx((x,y,h*.72),(1.0,.03,.03),mt,.005);bx((x,y,h*.6),(.7,.03,.03),mt,.005)
    red=mat('beac',(1,.05,.02),.3,0,emit=(1,.05,.02),es=30)
    for x,y,h in((-6.4,-4.4,6.0),(7.1,-4.8,4.1)):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.05,location=(x,y,h));bpy.context.object.data.materials.append(red)
def sky():
    w=bpy.data.worlds.new('sky');bpy.context.scene.world=w;w.use_nodes=True;n=w.node_tree.nodes;l=w.node_tree.links;bg=next(x for x in n if x.type=='BACKGROUND')
    tc=n.new('ShaderNodeTexCoord');sp=n.new('ShaderNodeSeparateXYZ');l.new(tc.outputs['Generated'],sp.inputs[0])
    r=n.new('ShaderNodeValToRGB');l.new(sp.outputs[2],r.inputs[0]);e=r.color_ramp.elements;e[0].position=0;e[0].color=(.17,.075,.045,1);e[1].position=.65;e[1].color=(.004,.006,.016,1)
    q=e.new(.07);q.color=(.075,.050,.066,1);q=e.new(.24);q.color=(.018,.022,.046,1)
    mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1,1,3.2);l.new(tc.outputs['Generated'],mp.inputs[0])
    c=n.new('ShaderNodeTexNoise');c.inputs['Scale'].default_value=2.1;c.inputs['Detail'].default_value=9;c.inputs['Roughness'].default_value=.6;c.inputs['Distortion'].default_value=.35;l.new(mp.outputs[0],c.inputs['Vector'])
    mr=n.new('ShaderNodeMapRange');mr.inputs['From Min'].default_value=.36;mr.inputs['From Max'].default_value=.68;mr.inputs['To Min'].default_value=.35;mr.inputs['To Max'].default_value=2.6;l.new(c.outputs[0],mr.inputs[0])
    mx=n.new('ShaderNodeVectorMath');mx.operation='SCALE';l.new(r.outputs[0],mx.inputs[0]);l.new(mr.outputs[0],mx.inputs['Scale']);l.new(mx.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=1.0
def cape(rig,ob,frames=150):
    """real cloth, pinned at the shoulders, blown by wind; returns the object with its simulation"""
    NX,NZ=46,64;vs=[];fs=[]
    for j in range(NZ+1):
        t=j/NZ
        for i in range(NX+1):
            u=i/NX*2-1;hw=.225+.33*t**.8
            z=1.685-.045*abs(u)**2-1.50*t;y=.135-.075*abs(u)**2.2+.10*min(1,t*4)+.05*t+.012*math.cos(u*22)*min(1,t*3)
            vs.append((u*hw,y,z))
    for j in range(NZ):
        for i in range(NX):a=j*(NX+1)+i;fs.append((a,a+1,a+NX+2,a+NX+1))
    me=bpy.data.meshes.new('cape');me.from_pydata(vs,[],fs);o=bpy.data.objects.new('cape',me);bpy.context.collection.objects.link(o);smooth(o)
    g=o.vertex_groups.new(name='pin');g.add(range(NX+1),1,'REPLACE');g.add(range(NX+1,2*(NX+1)),.6,'REPLACE')
    m=mat('cape',(.30,.045,.010),.68,0,0,bump=.35,scale=260,sheen=.5);me.materials.append(m)
    c=o.modifiers.new('cloth','CLOTH');s=c.settings;s.quality=7;s.mass=.2;s.tension_stiffness=s.compression_stiffness=8;s.shear_stiffness=3;s.bending_stiffness=.05;s.air_damping=1.2;s.vertex_group_mass='pin'
    c.collision_settings.collision_quality=3;c.collision_settings.distance_min=.012;c.point_cache.frame_start=1;c.point_cache.frame_end=frames
    k=ob.modifiers.new('col','COLLISION');ob.collision.thickness_outer=.035
    so=o.modifiers.new('sol','SOLIDIFY');so.thickness=.004;sb=o.modifiers.new('sub','SUBSURF');sb.levels=1;sb.render_levels=1
    bpy.ops.object.effector_add(type='WIND',location=(0,4,1));w=bpy.context.object;w.rotation_euler=V((-.42,-1,.34)).to_track_quat('Z','Y').to_euler();w.field.strength=8200;w.field.noise=3;w.field.flow=.6
    bpy.ops.object.effector_add(type='TURBULENCE',location=(0,1,.8));t=bpy.context.object;t.field.strength=1100;t.field.size=.9;t.field.noise=1
    sc=bpy.context.scene;sc.frame_start=1;sc.frame_end=frames;return o
def lights():
    # moon-cold rim from high behind the city, warm bounce up from the streets, faint fill
    area((-4.5,4.5,5.5),(0,.2,1.2),2.2,900,(.55,.72,1));area((4.5,3.2,-.6),(0,.2,1.1),2.4,520,(1,.42,.13));area((-3.5,-5,3),(0,.2,1.2),3,70,(.55,.7,1));area((3.5,-3.2,2.2),(0,.2,1.4),1.2,95,(1,.62,.35))
def make():
    reset();ob,rig=build();pose(rig)
    rot(rig,'root',V((0,0,1)),180)     # he faces the city (+y); camera starts behind him
    rig.location=(0,.105,0)
    # bake the pose into the meshes, so cloth collides with the real shape
    city();roof();sky();lights();return ob,rig
if __name__=='__main__':
    import time;t=time.time()
    ob,rig=make();N=60;W=50;K=72;TOT=W+N+K+4
    c=cape(rig,ob,TOT);c.rotation_euler[2]=math.pi;c.location=(0,.32,0)
    sc=bpy.context.scene;out=[]
    for m in list(c.modifiers):
        if m.type!='CLOTH': c.modifiers.remove(m)
    for f in range(1,TOT+1):
        sc.frame_set(f);e=c.evaluated_get(bpy.context.evaluated_depsgraph_get());m=e.to_mesh();a=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',a);out.append(a)
    a=np.array(out);L=a[W:W+N].copy();B=20
    for i in range(B):                      # loop: ease the tail into what came before the first frame, on the geometry itself
        k=(i+1)/(B+1);k=k*k*(3-2*k);L[N-B+i]=a[W+N-B+i]*(1-k)+a[W-B+i]*k
    S2=a[W:W+K]
    np.savez(S+'cape.npz',loop=L,scrub=S2)
    c.modifiers.remove(c.modifiers['cloth']);ob.modifiers.remove(ob.modifiers['col'])
    for o in list(bpy.data.objects):
        if o.field and o.field.type!='NONE': bpy.data.objects.remove(o)
    so=c.modifiers.new('sol','SOLIDIFY');so.thickness=.004;sb=c.modifiers.new('sub','SUBSURF');sb.levels=1;sb.render_levels=1
    bpy.ops.wm.save_as_mainfile(filepath=S+'scene.blend');print('DONE',time.time()-t,a.reshape(len(a),-1,3)[W:].min((0,1)),a.reshape(len(a),-1,3)[W:].max((0,1)))
