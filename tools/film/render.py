"""render.py mode start step count w h spp"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from hero import *
import numpy as np,time,os
S=os.getcwd()+'/'
mode,fr,w,h,spp,out=sys.argv[1],[int(x) for x in sys.argv[2].split(',')],*map(int,sys.argv[3:6]),sys.argv[6]
bpy.ops.wm.open_mainfile(filepath=S+'scene.blend');sc=bpy.context.scene
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
if mode=='loop' and fr!=[0]:
    r=sc.render;r.use_border=True;r.use_crop_to_border=False;r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=.50,.80,.06,.74
Z=np.load(S+'cape.npz');cape=bpy.data.objects['cape']
c=setup(w,h,spp,(0,0,0),(0,1,0),35);c.data.clip_end=4000;c.data.dof.use_dof=True;c.data.dof.aperture_blades=7
sc.render.use_persistent_data=True;sc.cycles.max_bounces=5;sc.cycles.glossy_bounces=3;sc.cycles.diffuse_bounces=2;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.03;sc.render.threads_mode='FIXED';sc.render.threads=int(os.environ.get('TH','4'))
#      t   azimuth  dist  camZ  aimZ lens shift f
KEY=[(0,  -70, 5.0, 1.75,1.32, 32, -.20,1.6),(.30,-22,4.1,1.05,1.20,32,-.10,1.6),(.62, 48,3.7, .75,1.22,36, -.21,1.8),(1, 74,1.95,1.72,1.66,50,-.15,2.2)]
def ev(t):
    k=np.array(KEY);x=k[:,0];i=min(max(np.searchsorted(x,t,'right')-1,0),len(x)-2);d=x[i+1]-x[i];u=(t-x[i])/d
    m=lambda j:np.zeros(7) if j in(0,len(x)-1) else (k[j+1,1:]-k[j-1,1:])/(x[j+1]-x[j-1])
    return (2*u**3-3*u*u+1)*k[i,1:]+(u**3-2*u*u+u)*d*m(i)+(-2*u**3+3*u*u)*k[i+1,1:]+(u**3-u*u)*d*m(i+1)
C=V((0,.36,0))
def cam(t):
    az,d,z,az2,ln,sh,fs=ev(t);r=math.radians(az);p=C+V((d*math.cos(r),d*math.sin(r),z));l=C+V((0,0,az2))
    c.location=p;c.rotation_euler=(l-p).to_track_quat('-Z','Y').to_euler();c.data.lens=ln;c.data.shift_x=sh;c.data.dof.focus_distance=(l-p).length-.12;c.data.dof.aperture_fstop=fs
for f in fr:
    if os.path.exists(f'{S}{out}/{mode}_{f:03d}.png'): continue
    t=time.time()
    cape.data.vertices.foreach_set('co',Z['loop' if mode=='loop' else 'scrub'][f]);cape.data.update()
    cam(0 if mode=='loop' else f/71)
    sc.cycles.seed=7 if mode=='loop' else f;shot(f'{S}{out}/{mode}_{f:03d}.png');print('T',f,round(time.time()-t,1),flush=True)
