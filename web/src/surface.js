/* Procedural surfaces. Every material is computed on the graphics card once, at load, as a seamless tile:
   R,G = slope of the relief, B = light and dark (0.5 = neutral), A = roughness (0.5 = neutral).
   Baking gives real mip levels, so fine grain stays sharp up close and never shimmers far away. */
import * as THREE from 'three';

const LIB = `precision highp float;varying vec2 vUv;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*1.7+p.y*3.1);}
vec2 h2(vec2 p){return vec2(h1(p+3.7),h1(p.yx+91.3));}
float vn(vec2 u,vec2 per){vec2 p=u*per,i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  vec2 a=mod(i,per),b=mod(i+1.,per);return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y);}
float fb(vec2 u,vec2 per){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(u,per);per*=2.;a*=.52;}return s;}
float rid(vec2 u,vec2 per){float s=0.,a=.55;for(int i=0;i<5;i++){float n=1.-abs(vn(u,per)*2.-1.);s+=a*n*n;per*=2.;a*=.48;}return s;}
/* nearest cell: x distance, y distance to the border, z random id */
vec3 wo(vec2 u,vec2 per,float jit){vec2 p=u*per,i=floor(p),f=fract(p);float a=9.,b=9.,d=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,per),r=g+.5+(h2(c)-.5)*jit-f;float k=length(r);if(k<a){b=a;a=k;d=h1(c+7.);}else if(k<b)b=k;}return vec3(a,b-a,d);}
#define S smoothstep
`;
/* each returns vec3(height, light, roughness) */
const KIND = {
  soil: [1.0, `float b=fb(u,vec2(5.));vec3 c=wo(u+.02*vec2(vn(u,vec2(9.)),vn(u+.4,vec2(9.))),vec2(17.),.9),d=wo(u,vec2(46.),1.),g=wo(u,vec2(96.),1.);float P=S(.44,.12,c.x)*step(.62,c.z),Q=S(.42,.1,d.x)*step(.45,d.z),q=S(.45,.1,g.x);
    float cr=S(.05,.0,wo(u+.05*fb(u,vec2(6.)),vec2(6.),1.).y)*S(.45,.6,vn(u,vec2(4.)));float gr=fb(u,vec2(70.));H=b*.42+P*.15+Q*.06+q*.018+gr*.016-cr*.04;L=.24+b*.26+gr*.26+P*(c.z-.74)*.7+Q*(d.z-.72)*.6+(q-.5)*.10-cr*.16;R=.62-P*.16;`],
  turf: [1.0, `float b=fb(u,vec2(7.)),f=0.;for(int i=0;i<3;i++){vec2 k=i==0?vec2(26.,110.):i==1?vec2(120.,30.):vec2(70.,64.);f=max(f,rid(u+.03*vec2(vn(u+.1*float(i),vec2(11.)),vn(u-.1*float(i),vec2(13.))),k));}vec3 c=wo(u,vec2(30.),1.);float lf=S(.36,.1,c.x)*step(.7,c.z);H=b*.4+f*.12+lf*.03;L=.12+b*.42+f*.34+lf*(c.z-.8)*1.2;R=.5;`],
  canopy: [1.0, `vec2 w=u+.03*vec2(fb(u,vec2(8.)),fb(u+.5,vec2(8.)));vec3 c=wo(w,vec2(13.),.95),d=wo(w,vec2(34.),1.),e=wo(u,vec2(90.),1.);float A=sqrt(max(0.,1.-c.x*c.x*1.5)),D=sqrt(max(0.,1.-d.x*d.x*1.5)),E=1.-e.x;H=A*.5*(.6+c.z*.7)+D*.16+E*.05;L=.02+A*.26+D*.2+E*.12+(c.z-.5)*.22+(d.z-.5)*.1;R=.55;`],
  stone: [1.0, `float b=fb(u,vec2(5.)),g=fb(u,vec2(48.));vec2 w=u+.035*vec2(fb(u,vec2(9.)),fb(u+.37,vec2(9.)));vec3 c=wo(w,vec2(19.),1.),d=wo(w,vec2(47.),1.);float p=S(.36,.08,c.x)*step(.45,c.z)*S(.34,.62,vn(u,vec2(6.))+.12),q=S(.4,.1,d.x)*step(.5,d.z);
    float v=S(.55,.95,rid(w,vec2(4.)));H=b*.42+g*.07-p*.13-q*.035;L=.23+b*.42+g*.24-p*.34-q*.13+v*.07;R=.30+b*.22+p*.35+q*.15;`],
  plaster: [1.0, `float b=fb(u,vec2(4.)),t=fb(u+.03*vn(u,vec2(5.)),vec2(9.,34.)),g=fb(u,vec2(90.));vec3 k=wo(u+.07*vec2(fb(u,vec2(7.)),fb(u+.3,vec2(7.))),vec2(4.),1.);float cr=S(.018,.0,k.y)*S(.42,.62,vn(u+.2,vec2(3.)));float pl=S(.60,.68,fb(u+.61,vec2(6.)));H=b*.18+t*.12+g*.05-cr*.06-pl*.05;L=.36+b*.16+t*.10+g*.06-cr*.26-pl*.07;R=.55+pl*.1;`],
  concrete: [1.0, `float b=fb(u,vec2(5.)),g=fb(u,vec2(70.));vec3 c=wo(u,vec2(38.),1.);float p=S(.26,.06,c.x)*step(.72,c.z);float bd=abs(fract(u.y*6.)-.5)*2.,jn=S(.965,.995,bd),bt=h1(vec2(floor(u.y*6.),4.));float gr=fb(u+bt,vec2(3.,96.));H=b*.12+g*.05-p*.04-jn*.05+gr*.05;L=.24+b*.3+g*.12-p*.10-jn*.18+(bt-.5)*.09+gr*.1;R=.55;`],
  brick: [1.0, `vec2 n=vec2(6.,14.),p=u*n;p.x+=.5*mod(floor(p.y),2.);vec2 i=mod(floor(p),n),f=fract(p);vec2 e=min(f,1.-f)*vec2(1.,.43)*2.;float wv=(fb(u,vec2(24.))-.5)*.05,m=S(.035,.095,min(e.x,e.y)+wv);float id=h1(i+2.),g=fb(u,vec2(40.)),b=fb(u,vec2(6.));H=m*.10+g*.05*m+(id-.5)*.02*m;L=mix(.66+g*.1,.22+id*.26+g*.24+b*.12,m);R=mix(.65,.52,m);`],
  paver: [1.0, `vec2 n=vec2(4.),p=u*n;p.x+=.5*mod(floor(p.y),2.);vec2 i=mod(floor(p),n),f=fract(p);vec2 e=min(f,1.-f);float ed=min(e.x,e.y)+(fb(u,vec2(40.))-.5)*.018,m=S(.012,.040,ed);float id=h1(i+5.),g=fb(u,vec2(50.)),b=fb(u,vec2(5.));vec3 c=wo(u,vec2(60.),1.);H=m*.055+g*.04+(id-.5)*.012*m-S(.3,.1,c.x)*step(.8,c.z)*.03;L=mix(.16,.27+id*.13+g*.16+b*.2,m);R=mix(.65,.42+g*.15,m);`],
  wood: [1.0, `vec2 w=u+vec2(0.,.045*fb(u,vec2(2.,5.)));float pl=floor(u.y*4.),jn=S(.965,.99,abs(fract(u.y*4.)-.5)*2.);w.x=fract(w.x+h1(vec2(pl,8.)));float rg=vn(w,vec2(2.,30.))*.6+vn(w,vec2(3.,64.))*.4,fi=fb(w,vec2(5.,150.));vec3 k=wo(w,vec2(3.,8.),.8);float kn=S(.17,.03,k.x)*step(.84,k.z);float po=S(.62,.8,vn(w,vec2(22.,230.)));H=rg*.08+fi*.05-po*.03-kn*.04-jn*.05;L=.22+rg*.30+fi*.26-po*.16-kn*.30-jn*.26+(h1(vec2(pl,3.))-.5)*.14;R=.48+po*.2;`],
  clay: [1.0, `float b=fb(u,vec2(4.)),g=fb(u,vec2(56.));vec3 c=wo(u+.03*fb(u,vec2(10.)),vec2(15.),1.);float li=S(.52,.66,fb(u+.23,vec2(5.)))*S(.6,.1,c.x);vec3 d=wo(u,vec2(64.),1.);float p=S(.3,.1,d.x)*step(.75,d.z);H=b*.12+g*.09+li*.04-p*.05;L=.20+b*.40+g*.18-p*.18-li*.22;R=.5+li*.15;`],
  bark: [1.0, `vec2 w=u+vec2(.03*fb(u,vec2(6.)),.02*fb(u+.4,vec2(6.)));float f=rid(w,vec2(22.,5.)),g=fb(w,vec2(60.,20.)),rg=S(.35,.95,abs(fract(u.y*5.+.05*vn(u,vec2(7.)))-.5)*2.);float li=S(.56,.7,fb(u+.7,vec2(4.)));H=f*.16+g*.07-rg*.10;L=.16+f*.28+g*.26-rg*.22+li*.24;R=.6;`],
  weave: [1.0, `vec2 p=u*48.,i=floor(p),f=fract(p)-.5;float o=mod(i.x+i.y,2.);float a=cos(f.x*3.1416)*(.72+.28*cos(f.y*3.1416)),b=cos(f.y*3.1416)*(.72+.28*cos(f.x*3.1416));float h=mix(a*.8+b*.1,b*.8+a*.1,o);float fz=fb(u,o>.5?vec2(40.,190.):vec2(190.,40.)),sl=vn(u,vec2(3.,48.))*.5+vn(u,vec2(48.,3.))*.5;H=h*.022+fz*.008;L=.20+h*.30+fz*.16+(sl-.5)*.24;R=.6;`],
  knit: [1.0, `vec2 p=u*vec2(26.,34.);float sx=fract(p.x)-.5;p.y+=abs(sx)*1.15;float r=fract(p.y)-.5;float leg=S(.52,.12,abs(abs(sx)-.25)*2.1),row=cos(r*3.1416);float h=leg*(.45+.55*row);float fz=fb(u,vec2(120.)),b=fb(u,vec2(6.));H=h*.045+fz*.012;L=.18+h*.36+fz*.16+(b-.5)*.18;R=.62;`],
  folds: [1.0, `vec2 w=u+.16*vec2(fb(u,vec2(2.)),fb(u+.41,vec2(2.)));float a=1.-abs(vn(w,vec2(3.,5.))*2.-1.),b=1.-abs(vn(w+.3,vec2(7.,5.))*2.-1.);H=a*a*.20+b*b*.07;L=.38+a*a*.17+b*.05;R=.5;`],
  skin: [1.0, `vec3 a=wo(u,vec2(44.),1.),b=wo(u+.01*vn(u,vec2(20.)),vec2(28.),1.);float p=S(.34,.05,a.x),l=S(.09,.0,b.y),m=fb(u,vec2(5.));H=-p*.012-l*.006+m*.02;L=.45-p*.07-l*.03+m*.12;R=.36+m*.24+p*.12;`],
  strand: [1.0, `vec2 w=u+vec2(.05*fb(u,vec2(4.,2.)),0.);float a=vn(w,vec2(90.,3.)),b=vn(w,vec2(190.,5.)),c=vn(w,vec2(26.,2.));H=a*.035+b*.015+c*.06;L=.12+a*.38+b*.22+c*.22;R=.30+a*.35;`],
  metal: [1.0, `float b=fb(u,vec2(4.)),o=fb(u,vec2(44.)),s=S(.70,.86,vn(u+.02*vn(u,vec2(3.)),vec2(3.,210.)))*S(.5,.7,vn(u,vec2(5.,16.)));vec3 c=wo(u,vec2(22.),1.);float ch=S(.2,.05,c.x+.12*o)*step(.9,c.z);H=o*.018-s*.006-ch*.02;L=.44+b*.12+s*.10-ch*.3;R=.34+b*.28+s*.25+ch*.3;`],
  stain: [1.0, `float a=fb(u+.02*vn(u,vec2(20.)),vec2(28.,2.)),b=fb(u,vec2(3.)),c=fb(u,vec2(70.,5.));H=b*.05;L=.12+a*.34+b*.34+c*.10;R=.40+b*.2;`],
  terrazzo: [1.0, `vec3 a=wo(u,vec2(26.),1.),b=wo(u+.3,vec2(64.),1.);float k=S(.10,.2,a.y)*step(.35,a.z),q=S(.12,.24,b.y)*step(.6,b.z);vec2 t=abs(fract(u*2.)-.5)*2.;float jn=S(.985,.995,max(t.x,t.y));H=-jn*.03;L=.42+k*(a.z-.62)*.65+q*(b.z-.8)*.5-jn*.25;R=.42+fb(u,vec2(6.))*.2+jn*.3;`],
  ripple: [1.0, `vec2 w=u+.05*vec2(fb(u,vec2(3.)),fb(u+.5,vec2(3.)));float a=0.,k=.5;vec2 p=vec2(5.,7.);for(int i=0;i<5;i++){float n=1.-abs(vn(w,p)*2.-1.);a+=k*n*n*n;p=p.yx*2.;k*=.46;w+=.17;}H=a*.16;L=a*.7;R=.5;`],
};
const BIG = /soil|turf|stone|paver|canopy|wood|brick|plaster/, T = {}; let R;
export function bakeSurfaces(renderer, small) {
  R = renderer; const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; sc.add(q); const old = R.getRenderTarget(), aniso = Math.min(small ? 4 : 8, R.capabilities.getMaxAnisotropy());
  for (const k in KIND) {
    const size = small ? 512 : BIG.test(k) ? 1024 : 512, rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso });
    q.material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { e: { value: 1.2 / size } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `${LIB}uniform float e;vec3 f(vec2 u){float H=0.,L=.5,R=.5;${KIND[k][1]}return vec3(H,L,R);}void main(){vec3 c=f(vUv);vec2 g=vec2(f(vUv+vec2(e,0.)).x-c.x,f(vUv+vec2(0.,e)).x-c.x)/e;g=g/(4.+abs(g))*.5+.5;gl_FragColor=vec4(g,clamp(c.yz,0.,1.));}` });
    R.setRenderTarget(rt); R.render(sc, cam); q.material.dispose(); T[k] = rt.texture; KIND[k][0] = rt;
  } R.setRenderTarget(old); q.geometry.dispose();
}
export const tile = k => T[k];

/* The slope is given in the surface's own space and turned into a view-space normal from screen derivatives, so it
   works on fixed, instanced and skinned meshes without texture coordinates. */
export const BUMP = `vec3 sfBump(vec3 N,vec3 G,vec3 p,float face){vec3 dx=dFdx(p),dy=dFdy(p),vx=dFdx(-vViewPosition),vy=dFdy(-vViewPosition);float k=sqrt((dot(vx,vx)+dot(vy,vy))/max(1e-14,dot(dx,dx)+dot(dy,dy)));vec2 h=vec2(dot(G,dx),dot(G,dy))*k;vec3 a=cross(vy,N),b=cross(N,vx);float d=dot(vx,a)*face;return normalize(abs(d)*N-sign(d)*(h.x*a+h.y*b)+N*1e-12);}
vec2 sfG(vec4 t){vec2 g=(t.xy-.5)*2.;return g*4./(1.02-abs(g))*.25;}
vec3 sfTone(float b,float k){float v=max(.02,mix(1.,b*2.,k));return v*(1.+(1.-v)*vec3(.09,0.,-.10));}`;
const TRI = `${BUMP}
void sfTri(sampler2D m,vec3 p,vec3 w,float s,out vec3 G,out vec2 c){vec3 q=p*s;
#ifdef SF_FLAT
  vec4 T=texture2D(m,w.x>.5?q.zy:w.y>.5?q.xz+.37:q.xy+.71);vec2 g=sfG(T);G=w.x>.5?vec3(0.,g.y,g.x):w.y>.5?vec3(g.x,0.,g.y):vec3(g.x,g.y,0.);c=T.ba;
#else
  vec4 X=texture2D(m,q.zy),Y=texture2D(m,q.xz+.37),Z=texture2D(m,q.xy+.71);vec2 x=sfG(X),y=sfG(Y),z=sfG(Z);G=w.x*vec3(0.,x.y,x.x)+w.y*vec3(y.x,0.,y.y)+w.z*vec3(z.x,z.y,0.);c=w.x*X.ba+w.y*Y.ba+w.z*Z.ba;
#endif
}`;
const chain = (mat, key, fn) => { const old = mat.onBeforeCompile, ok = mat.customProgramCacheKey; const k0 = Object.hasOwn(mat, 'customProgramCacheKey') ? ok.call(mat) : ''; mat.onBeforeCompile = (s, r) => { old && old.call(mat, s, r); fn(s); }; mat.customProgramCacheKey = () => k0 + '|' + key; return mat; };
export { chain };
const SWAP = { x: new THREE.Matrix3(), y: new THREE.Matrix3().set(0, 1, 0, 1, 0, 0, 0, 0, 1), z: new THREE.Matrix3().set(0, 0, 1, 0, 1, 0, 1, 0, 0) };

/* Dress a material. scale = tiles per metre, bump, tone (contrast), rough; second layer the same with a 2.
   space: 'object' (moves with the mesh), 'patch' (offset per piece), 'world' (runs on across meshes) or 'each' (every instance has its own patch).
   flat: the mesh is a box or a slab, so one direction is enough. */
export function surface(mat, kind, { scale = 1, bump = 1, tone = .8, rough = .5, kind2 = 'stain', scale2 = .2, bump2 = .5, tone2 = .4, along = 'x', space = 'object', seed = 0, flat = false } = {}) {
  return chain(mat, 'sf' + space + flat, s => {
    Object.assign(s.uniforms, { sfA: { value: T[kind] }, sfB: { value: T[kind2] }, sfP: { value: new THREE.Vector4(scale, bump, tone, rough) }, sfQ: { value: new THREE.Vector4(scale2, bump2, tone2, 0) }, sfM: { value: SWAP[along] }, sfO: { value: new THREE.Vector3(seed * 1.7 % 5, seed * 2.9 % 7, seed * .77 % 3) } });
    const place = space === 'object' ? 'sfp=position;sfn=normal;' : space === 'patch' ? 'sfp=position+patchAt;sfn=normal;' : `mat4 sfw=modelMatrix;\n#ifdef USE_INSTANCING\nsfw=modelMatrix*instanceMatrix;\n#endif\nsfn=normalize(mat3(sfw)*normal);${space === 'world' ? 'sfp=(sfw*vec4(position,1.)).xyz;' : 'vec3 sfk=vec3(length(sfw[0].xyz),length(sfw[1].xyz),length(sfw[2].xyz));sfp=position*sfk+fract(sfw[3].xyz*vec3(3.17,5.3,2.71))*4.;sfn=normal;'}`;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 sfp;varying vec3 sfn;${space === 'patch' ? 'attribute vec3 patchAt;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n{${place}}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 sfp;varying vec3 sfn;uniform sampler2D sfA,sfB;uniform vec4 sfP,sfQ;uniform mat3 sfM;uniform vec3 sfO;\n${flat ? '#define SF_FLAT\n' : ''}${TRI}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 sfq=sfM*sfp+sfO,sfw=pow(abs(sfM*sfn)+1e-4,vec3(5.));sfw/=sfw.x+sfw.y+sfw.z;vec3 sw2=sfM*sfw;vec3 sg1,sg2;vec2 sc1,sc2;sfTri(sfA,sfq,sfw,sfP.x,sg1,sc1);sfTri(sfB,sfp+sfO,sw2,sfQ.x,sg2,sc2);diffuseColor.rgb*=sfTone(sc1.x,sfP.z)*sfTone(sc2.x,sfQ.z);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(sc1.y-.5)*sfP.w,.04,1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=sfBump(normal,(sfM*sg1)*sfP.y+sg2*sfQ.y,sfp,faceDirection);');
  });
}

/* Open ground: bare earth and green cover, chosen by the colour underneath, meeting along the relief instead of a soft blur. */
export function ground(mat, { bare = 'soil', green = 'turf', scale = .5, scaleG = scale, bump = 1, tone = .85, lift = 1, always = 0, edge } = {}) {
  return chain(mat, 'gr', s => {
    Object.assign(s.uniforms, { gA: { value: T[bare] }, gB: { value: T[green] }, gP: { value: new THREE.Vector4(scale, scaleG, bump, tone) }, gL: { value: new THREE.Vector2(lift, always) }, gE: { value: new THREE.Vector2(edge ? edge[0] / 2 : 1e6, edge ? edge[1] / 2 : 1e6) }, gU: { value: new THREE.Color(edge ? edge[2] : '#000') } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 gp;').replace('#include <begin_vertex>', '#include <begin_vertex>\ngp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 gp;uniform sampler2D gA,gB;uniform vec4 gP;uniform vec2 gL,gE;uniform vec3 gU;\n${BUMP}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nmat2 gr=mat2(.809,.588,-.588,.809);vec2 gu=gp.xz;vec4 a1=texture2D(gA,gu*gP.x),a2=texture2D(gA,gr*gu*gP.x*.21+.3),b1=texture2D(gB,gu*gP.y),b2=texture2D(gB,gr*gu*gP.y*.23+.6);
        float sea=smoothstep(1.02,1.25,diffuseColor.b/max(.004,max(diffuseColor.g,diffuseColor.r)));vec2 ge=1.-abs(gu)/gE;float gx=1.-smoothstep(0.,.20,min(ge.x,ge.y)+(a2.b-.5)*.05);float gk=diffuseColor.g/max(.004,max(diffuseColor.r,diffuseColor.b));gk=max(gL.y,smoothstep(.86,1.22,gk+(b1.b-a1.b)*.5+(b2.b-.5)*.5));vec2 ga=sfG(a1)+(sfG(a2)*gr)*.35,gb=sfG(b1)+(sfG(b2)*gr)*.35;vec2 gg=mix(ga,gb,gk);float gt=gP.w*(1.-.6*smoothstep(.22,.55,diffuseColor.r));gg*=mix(gt/gP.w,1.,gk);
        diffuseColor.rgb*=mix(mix(sfTone(a1.b,gt)*sfTone(a2.b,gP.w*.38),sfTone(b1.b,gP.w)*sfTone(b2.b,gP.w*.5),gk)*gL.x,vec3(1.),sea*.85);gg*=1.-sea*.8;diffuseColor.rgb=mix(diffuseColor.rgb,gU,gx);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(mix(a1.a,b1.a,gk)-.6)*.6,.2,1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=sfBump(normal,vec3(gg.x,0.,gg.y)*gP.z,gp,1.);');
  });
}

/* Buildings that are only a box: floors, windows with reveals, stained walls, roofs with a parapet. Sizes in scene units. */
export function facade(mat, { floor = .6, bay = .32, lit = 0 } = {}) {
  return chain(mat, 'fc', s => {
    Object.assign(s.uniforms, { fcT: { value: T.plaster }, fcS: { value: T.stain }, fcP: { value: new THREE.Vector3(floor, bay, lit) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 fp,fn,fs;varying float fi;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfs=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));fp=position*fs;fn=normal;fi=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*43758.5);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 fp,fn,fs;varying float fi;uniform sampler2D fcT,fcS;uniform vec3 fcP;float fcH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float fcB(float d,float w){return clamp(.5-d/max(w,1e-5),0.,1.);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat fwin=0.,flit=0.;vec3 fa=abs(fn);float fk=fcP.x;{vec4 pl=texture2D(fcT,(fa.y>.5?fp.xz:vec2(fa.x>.5?fp.z:fp.x,fp.y))/fk*.45+fi*7.),st=texture2D(fcS,vec2(fa.x>.5?fp.z:fp.x,fp.y)/fk*.22+fi*3.);diffuseColor.rgb*=sfToneF(pl.b)*mix(vec3(1.),vec3(sfToneF(st.b)),fa.y>.5?.4:.8);
        if(fa.y<.5){float W=fa.x>.5?fs.z:fs.x,x=(fa.x>.5?fp.z:fp.x)+W*.5,n=max(1.,floor(W/fcP.y+.3)),b=W/n;float fl=max(1.,floor(fs.y/fk+.35)),q=fs.y/fl;vec2 c=vec2(x/b,fp.y/q),i=floor(c),f=(fract(c)-.5)*vec2(b,q);vec2 half_=vec2(b*.27,q*.24);f.y-=q*.04;vec2 d=abs(f)-half_;float w=fwidth(x)+fwidth(fp.y),wn=fcB(max(d.x,d.y),w),sh=fcB(max(abs(f.x)-half_.x*1.12,abs(f.y-half_.y*1.22)-q*.035),w);float has=step(.16,fcH(i+fi*31.));fwin=wn*has;float bar=fcB(abs(f.x)-b*.018,w)*fwin;
          float band=fcB(abs(fract(c.y+.5)-.5)*q-q*.035,w);diffuseColor.rgb*=1.+band*.16-.22*fcB(abs(fract(c.y+.5)-.5)*q-q*.075,w)*(1.-band);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.055,.075)+.10*fcH(i+9.)*vec3(.7,.85,1.),fwin*.93);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55),bar*.6);diffuseColor.rgb*=1.+sh*has*.35;diffuseColor.rgb*=mix(.62,1.,smoothstep(0.,fk*.5,fp.y));flit=fwin*step(1.-fcP.z,fcH(i+fi*17.+3.));}
        else{vec2 e=fs.xz*.5-abs(fp.xz);float m=min(e.x,e.y),w=fwidth(m),pr=fcB(m-fk*.07,w);diffuseColor.rgb*=mix(.72,1.18,pr)*(1.-.35*fcB(abs(m-fk*.12)-fk*.05,w));vec2 tk=fp.xz-(vec2(fi,fract(fi*7.3))-.5)*fs.xz*.5;diffuseColor.rgb=mix(diffuseColor.rgb,fi>.6?vec3(.09):vec3(.5,.52,.55),fcB(length(tk)-min(fk*.2,min(fs.x,fs.z)*.11),fwidth(tk.x)+fwidth(tk.y))*step(.35,fract(fi*5.7)));}}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.85,.14,fwin);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.58,.24)*flit*1.5;')
      .replace('uniform sampler2D fcT,fcS;', 'uniform sampler2D fcT,fcS;vec3 sfToneF(float b){return pow(vec3(mix(1.,b*2.,.8)),vec3(.92,1.,1.08));}');
  });
}
/* Window glass on a box: frame bars every bay, and a dim room or curtain behind. */
export function panes(mat, bay = .55) {
  return chain(mat, 'pn', s => {
    s.uniforms.pnB = { value: bay }; s.uniforms.pnS = { value: T.stain };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 pp;varying float pi_;').replace('#include <begin_vertex>', '#include <begin_vertex>\npp=position;pi_=fract(sin(dot(modelMatrix[3].xyz,vec3(12.98,78.23,37.7)))*43758.5);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 pp;varying float pi_;uniform float pnB;uniform sampler2D pnS;float pnL(float d,float w){return clamp(.5-d/max(w,1e-5),0.,1.);}')
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat bx=abs(fract(pp.x/pnB+.5)-.5)*pnB,w0=fwidth(pp.x)+fwidth(pp.y),by=min(abs(pp.y-.28),abs(fract((pp.y-.28)/1.45+.5)-.5)*1.45);float br=max(pnL(bx-.028,w0),pnL(by-.024,w0));vec4 cu=texture2D(pnS,vec2(pp.x*1.6+pi_*9.,.3));float cur=step(.45,pi_)*smoothstep(-.1,.0,abs(pp.x)-mix(.12,.42,fract(pi_*13.)))*.8;vec3 in_=mix(diffuseColor.rgb*(.35+.5*fract(pi_*7.)),vec3(.62,.55,.44)*cu.b*1.7,cur);in_*=.75+.5*smoothstep(-.7,.7,pp.y);diffuseColor.rgb=mix(in_,vec3(.80,.77,.70),br);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(.06,.25,cur),.6,br);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=(1.-br)*(1.-cur*.8);');
  });
}
