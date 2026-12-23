import sys,os
sys.argv=[sys.argv[0],'none','0','960','720','20','out']+sys.argv[1:]
src=open('render.py').read();i=src.index('for f in fr:');exec(src[:i])
cape.data.vertices.foreach_set('co',Z['scrub'][50]);cape.data.update()
J=[('st_mask',(.62,1.55,1.80),(.02,.35,1.86),70,2.0,0,0),('st_crest',(-.42,1.35,1.62),(.0,.45,1.50),70,2.4,0,0),('st_glove',(1.45,1.15,1.05),(.33,.42,1.12),62,2.2,0,0),('st_back',(-1.25,-2.1,2.15),(-.02,.28,1.52),55,2.4,0,0),
   ('st_wide',(4.6,5.6,.35),(0,.3,1.45),34,3.2,-.22,0)]
for n,p,l,ln,fs,sx,sy in J:
    if n=='st_wide': sc.render.resolution_x=1600;sc.render.resolution_y=800
    p=V(p);l=V(l);c.location=p;c.rotation_euler=(l-p).to_track_quat('-Z','Y').to_euler();c.data.lens=ln;c.data.shift_x=sx;c.data.dof.focus_distance=(l-p).length-.1;c.data.dof.aperture_fstop=fs;shot(f'{S}out/{n}.png');print('T',n,flush=True)
