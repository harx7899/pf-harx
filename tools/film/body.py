import bpy, bmesh, json, math
from mathutils import Vector, Matrix
M='mh/'
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def load():
    co=[];faces=[];grp=''
    for l in open(M+'base.obj'):
        if l[:2]=='v ': co.append([float(x) for x in l.split()[1:4]])
        elif l[:2]=='g ': grp=l.split()[1]
        elif l[:2]=='f ' and grp=='body': faces.append([int(t.split('/')[0])-1 for t in l.split()[1:]])
    for f,w in [('caucasian-male-young',1),('universal-male-young-maxmuscle-averageweight',.8),('male-young-maxmuscle-averageweight-idealproportions',1),('male-young-maxmuscle-averageweight-maxheight',.35)]:
        for l in open(M+f+'.target'):
            if l[0]=='#' or not l.strip(): continue
            i,x,y,z=l.split();i=int(i);co[i][0]+=w*float(x);co[i][1]+=w*float(y);co[i][2]+=w*float(z)
    P=[Vector((x*.1,-z*.1,y*.1)) for x,y,z in co]
    s=json.load(open(M+'default.mhskel'));J={k:sum((P[i] for i in v),Vector())/len(v) for k,v in s['joints'].items()}
    used=sorted({i for f in faces for i in f});ix={v:k for k,v in enumerate(used)}
    zmin=min(P[i].z for i in used);off=Vector((0,0,-zmin))
    me=bpy.data.meshes.new('body');me.from_pydata([P[i]+off for i in used],[],[[ix[i] for i in f] for f in faces]);me.update()
    ob=bpy.data.objects.new('body',me);bpy.context.collection.objects.link(ob)
    w=json.load(open(M+'default_weights.mhw'))['weights']
    for b,l in w.items():
        g=ob.vertex_groups.new(name=b)
        for i,v in l:
            if i in ix: g.add([ix[i]],v,'REPLACE')
    arm=bpy.data.armatures.new('rig');rig=bpy.data.objects.new('rig',arm);bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig;bpy.ops.object.mode_set(mode='EDIT')
    for n,b in s['bones'].items():
        e=arm.edit_bones.new(n);e.head=J[b['head']]+off;e.tail=J[b['tail']]+off
        if (e.tail-e.head).length<1e-4:e.tail=e.head+Vector((0,0,.01))
    for n,b in s['bones'].items():
        if b['parent']: arm.edit_bones[n].parent=arm.edit_bones[b['parent']]
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob,rig
def rot(rig,bone,axis,deg):
    """rotate a pose bone about a world axis through its head"""
    bpy.context.view_layer.update()
    p=rig.pose.bones[bone];h=p.matrix.translation.copy()
    p.matrix=Matrix.Translation(h)@Matrix.Rotation(math.radians(deg),4,axis)@Matrix.Translation(-h)@p.matrix
    bpy.context.view_layer.update()
def smooth(ob):
    for p in ob.data.polygons:p.use_smooth=True
def setup(w,h,spp,cam,look,lens=50):
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=spp;sc.cycles.use_denoising=True;sc.cycles.denoiser='OPENIMAGEDENOISE'
    sc.render.resolution_x=w;sc.render.resolution_y=h;sc.render.resolution_percentage=100
    c=bpy.data.cameras.new('c');co=bpy.data.objects.new('cam',c);bpy.context.collection.objects.link(co);co.location=cam;c.lens=lens
    co.rotation_euler=(Vector(look)-Vector(cam)).to_track_quat('-Z','Y').to_euler();sc.camera=co;return co
def area(loc,look,size,e,col):
    l=bpy.data.lights.new('a','AREA');l.size=size;l.energy=e;l.color=col;o=bpy.data.objects.new('a',l);bpy.context.collection.objects.link(o);o.location=loc
    o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
def shot(path):
    sc=bpy.context.scene;sc.render.filepath=path;sc.render.image_settings.file_format='PNG';bpy.ops.render.render(write_still=True)
