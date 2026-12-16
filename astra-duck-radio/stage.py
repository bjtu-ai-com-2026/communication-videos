import os, sys, math, time, subprocess
from pathlib import Path
os.chdir(Path(__file__).parent)
sys.path.insert(0,'lib')
import moderngl as gl, numpy as np
from math import sin, cos, pi, tan, sqrt
from PIL import Image,ImageFont,ImageDraw
from functools import lru_cache
import cv2
ctx=gl.create_standalone_context()
print(ctx.info['GL_RENDERER'],flush=True)
def M(x=0,y=0,z=0,a=0,b=0,c=0,s=1):
 A,B,C=cos(a),cos(b),cos(c);D,E,F=sin(a),sin(b),sin(c)
 return np.array([[B*C+E*D*F,E*D*C-B*F,E*A,x],[A*F,A*C,-D,y],[B*D*F-E*C,E*F+B*D*C,A*B,z],[0,0,0,1]],'f')*np.array([s,s,s,1],'f')
def view(eye,at):
 z=np.subtract(eye,at);z=z/np.linalg.norm(z);x=np.cross([0,1,0],z);x/=np.linalg.norm(x)
 V=np.eye(4);V[:3,:3]=[x,np.cross(z,x),z]; V[:3,3]=-V[:3,:3]@eye
 return V
def matwrite(p,k,v):p[k].write(np.array(v.T,dtype='f').tobytes())
vert="""#version 330
in vec3 v,n;in vec2 uv;
in mat4 model;in vec4 pigment;in vec4 attr;
uniform mat4 vp;
out vec3 P,N;out vec4 C,K;out vec2 U;
void main(){
 P=(model*vec4(v,1)).xyz;
 N=transpose(inverse(mat3(model)))*n;C=pigment;K=attr; U=uv;
 gl_Position=vp*vec4(P,1);
}"""
vs="""#version 330
in vec3 v;in mat4 model;uniform mat4 vp;
void main(){gl_Position=vp*model*vec4(v,1);}"""
shadow=ctx.program(vertex_shader=vs,fragment_shader='#version 330\nvoid main(){}')
prog=ctx.program(vertex_shader=vert,fragment_shader="""#version 330
in vec3 P,N;in vec4 C,K;in vec2 U;
uniform mat4 lightVP;uniform vec3 eye,aim;uniform sampler2D atlas;uniform sampler2DShadow shade;
uniform float grid,dim;
out vec4 color;
float sq(float x){return x*x;}
float vis(vec3 norm){
 vec3 d=(lightVP*vec4(P+norm*.016,1)).xyz*.5+.5;
 if(max(abs(d.x-.5),abs(d.y-.5))>.499) return 1.;
 float x=0.;
 for(int i=0;i<8;i++){float a=float(i)*2.4;vec2 offset=vec2(cos(a),sin(a))*.00075*sqrt(float(i));x+=texture(shade,d+vec3(offset,-.00048));}
 return x*.125;
}
void main(){
 vec3 base=C.rgb;
 vec3 V=normalize(eye-P),n=normalize(N);
 if(dot(n,V)<0.)n=-n;
 float shiny=K.x,em=K.y;
 if(K.z>0.5){
  float t=K.z-1.;
  vec2 coord=vec2(mod(t,4.),floor(t/4.));
  float mark=texture(atlas,(coord+vec2(U.x,1.-U.y))/4.).r;
  base=mix(base,vec3(.032,.033,.045),mark);em*=1.-mark;
 }
 vec3 L=normalize(vec3(-5,8,4));
 float nl=dot(n,L),soft=vis(n);
 vec3 diffuse=(vec3(.40,.29,.26)+n.y*vec3(.19,.22,.24)+n.x*vec3(-.02,.05,.1));
 diffuse+=vec3(.93,.82,.67)*max(nl,0.)*(.17+.83*soft);
 diffuse+=vec3(.3,.19,.05)*max(-n.y,0.);
 vec3 R=reflect(-V,n);float edge=pow(1.-max(0.,dot(V,n)),3.);
 float rim=pow(max(0.,dot(n,normalize(vec3(3,3,-5)))),3.);
 float gleam=pow(max(dot(R,L),0.),24.+shiny*100.)*soft;
 vec3 light=base*diffuse+rim*(base+vec3(.40,.23,.092))*.95;
 light+=vec3(1.,.54,.2)*edge*rim*.78;light+=vec3(1,.95,.8)*gleam*(.1+.47*shiny)+vec3(.31,.63,.7)*edge*(.08+.42*shiny)*(.5+.5*n.y);
 light+=vec3(.9,.7,.48)*shiny*.45*smoothstep(.92,.99,dot(R,normalize(vec3(1.,.5,-.65))));
 float power=C.w;
 if(K.w<-.5){
  float row=step(1.,P.y);vec2 B=vec2(mod(P.x,2.49)-1.245,P.z+row*2.07);
  float r=length(B);
  float shadow=smoothstep(.16,1.12,r);
  if(K.w< -1.5) shadow=smoothstep(.89,1.63,length(vec2(B.x,P.z+(P.y>0.?2.07:0.))));
  light=base*(.22+.80*max(0.,nl))*(.48+.52*soft)*(.15+.85*shadow)+vec3(.014,.029,.047)*shadow;
 }
 if(K.w>0.5) {
  float r=length(P.xy-vec2(0.,2.0));
  float an=atan(P.y-2.,P.x);
  light=base*(1.2+.20*cos(32.*an))*(.22+1.1*exp(-r*r*.029));
 }
 light=light*power+base*em*power;
 light=mix(light, vec3(.002,.012,.027)+vec3(.044,.12,.18)*max(dot(light,vec3(.4,.5,.1)),0.),clamp((.53-power)*1.85,0.,.91));
 float fog=smoothstep(2.,12.,-P.z);
 color=vec4(mix(light,vec3(.006,.036,.049),.32*fog),1.);
}""")
post=ctx.program(vertex_shader="""#version 330
out vec2 uv;
void main(){vec2 v=vec2((gl_VertexID<<1)&2, gl_VertexID&2);uv=v;gl_Position=vec4(v*2.-1.,0,1);}""",fragment_shader="""#version 330
in vec2 uv;out vec4 color;
uniform sampler2D scene,depth;
uniform float focus,aperture,frame,flash,F;uniform vec2 pixel;
float dist(vec2 uv){return .2/(1.-texture(depth,uv).r*(1.-.2/100.));}
float hash(vec2 uv){vec3 p=fract(vec3(uv.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
void main(){
 vec2 u=vec2(uv.x,1.-uv.y);
 float z=dist(u);
 float coc=clamp(abs(z-focus)/z*aperture,.46,18.)*pixel.y;
 vec3 col=texture(scene,u).rgb;
 float ao=0.,w=1.;
 float h=hash(gl_FragCoord.xy);
 vec2 d=vec2(cos(h*6.28),sin(h*6.28))*vec2(.5625,1.);
 mat2 rot=mat2(-.7374,1.201,-.38,-.7374);
 for(int i=0;i<24;i++){
  d=rot*d;float r=(float(i)+.5)/24.;
  float delta=z-dist(u+d*(r*.26*F/z));
  ao+=smoothstep(.006,.017+r*.12,delta)*(1.-smoothstep(.045,.38,delta));
  vec2 q=u+d*sqrt(r)*coc;
  float wt=1.-.95*smoothstep(.08,.42,z-dist(q));
  col+=texture(scene,q).rgb*wt;w+=wt;
 }
 col/=w;col*=1.-ao*.029;
 vec3 bloom=textureLod(scene,u,3.4).rgb*.066+textureLod(scene,u,5.3).rgb*.051;
 col+=max(vec3(0),bloom-.04);
 col*=1.06-.87*dot(uv-.5,uv-.5);
 col=col*vec3(1.07,1.0,.99);
 col=col*(1.65*col+.26)/(col*(1.54*col+.66)+.145);
 col=pow(max(col,vec3(0)),vec3(.51));
 col+=.023*(hash(gl_FragCoord.xy+frame)-.5);
 color=vec4(mix(col,vec3(1.,.92,.68),flash),1);
}""")
quad=ctx.vertex_array(post,[])
atlas=Image.new('L',(1024,1024))
draw=ImageDraw.Draw(atlas)
for i in range(1,9):
 font=ImageFont.truetype('C:/Windows/Fonts/seguilbi.ttf' if False else 'C:/Windows/Fonts/seguibl.ttf',213)
 draw.text(((i-1)%4*256+128,(i-1)//4*256+113),str(i),fill=255,font=font,anchor='mm')
at=ctx.texture(atlas.size,1,atlas.tobytes());at.build_mipmaps()
sd=ctx.depth_texture((2048,2048));sd.repeat_x=sd.repeat_y=False
sf=ctx.framebuffer(depth_attachment=sd)
LV=np.diag([.099,.099,-.034,1])@view([-5,10,4],[0,2,0]);LV[2,3]-=.34
matwrite(shadow,'vp',LV);matwrite(prog,'lightVP',LV)
prog['atlas']=0;prog['shade']=1;post['scene']=2;post['depth']=3
def setup(w,h,aa):
 global output,raw,tex,depth,W,H,AA
 W,H,AA=w,h,aa
 tex=ctx.texture((w*aa,h*aa),4,dtype='f2');depth=ctx.depth_texture(tex.size);depth.compare_func=''
 for tx in [tex,depth]:tx.repeat_x=tx.repeat_y=False
 raw=ctx.framebuffer([tex],depth)
 output=ctx.simple_framebuffer((w,h),components=3)
 post['pixel']=(1/w,1/h)
geos={}
def mesh(k,p,n=None,uv=None):
 h,w,_=p.shape
 if n is None:
  n=np.cross(np.gradient(p,axis=1),np.gradient(p,axis=0))
  n/=np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-12)
 if uv is None:uv=np.zeros((h,w,2))
 idx=np.arange(w*h).reshape(h,w)[:-1,:-1].reshape(-1,1)+[0,1,w,w,1,w+1]
 buf=ctx.buffer(np.concatenate([p,n,uv],axis=-1).astype('f').tobytes())
 ib=ctx.buffer(idx.astype('i').tobytes());inst=ctx.buffer(reserve=96*2048,dynamic=True)
 vao=ctx.vertex_array(prog,[(buf,'3f 3f 2f','v','n','uv'),(inst,'16f 4f 4f /i','model','pigment','attr')],ib)
 sva=ctx.vertex_array(shadow,[(buf,'3f 20x','v'),(inst,'16f 32x /i','model')],ib)
 geos[k]=[vao,sva,inst,[]]
def xyz(x,y,z):return np.stack(np.broadcast_arrays(x,y,z),axis=-1)
def rev(key,profile,count=48):
 t,r=np.meshgrid(np.linspace(0,2*pi,count+1),np.array(profile)[:,0]);y=np.array(profile)[:,1,None]
 mesh(key,xyz(r*np.sin(t),y,r*np.cos(t)))
for name,a,b in [('ball',48,30),('small',24,14),('dot',12,8)]:
 t,u=np.meshgrid(np.linspace(0,2*pi,a+1),np.linspace(-pi/2,pi/2,b+1))
 p=xyz(np.cos(u)*np.sin(t),np.sin(u),np.cos(u)*np.cos(t));mesh(name,p,p)
rev('can',[(0,-1),(.89,-1),(.95,-1),(.985,-.97),(1,-.88),(1,-.64),(1,.64),(1,.88),(.985,.97),(.95,1),(.89,1),(0,1)],64)
rev('cone',[(0,-1),(.95,-1),(1,-.96),(.04,1),(0,1)])
for k,rr in [('rim',.07),('wire',.027),('band',.14)]:
 rev(k,[(1+rr*cos(a),rr*sin(a)) for a in np.linspace(0,2*pi,13)],56)
u,v=np.meshgrid(np.array([-1.,1]),np.array([-1.,1]))
mesh('card',xyz(u,v,0),uv=np.stack([u*.5+.5,v*.5+.5],axis=-1))
u,v=np.meshgrid(np.linspace(0,1,240),np.linspace(0,1,12))
mesh('cloth',xyz(u*5,12*v-4,.26*np.sin(40*u)+.06*np.cos(80*u)))
for k,low in [('lip',False),('jaw',True)]:
 t,v=np.meshgrid(np.linspace(0,2*pi,55),np.linspace(-1.57,1.57,22))
 x=np.sin(t)*np.cos(v);z=np.cos(t)*np.cos(v);y=np.sin(v)
 y=np.where(y>0,y*(.31 if low else 1),y*(1 if low else .24))+.49*x*x-.14*z
 mesh(k,xyz(x*(1+.12*z),y,z))
@lru_cache(None)
def rgb(s):return tuple((int(s[i:i+2],16)/255)**2.2 for i in (0,2,4))
I=M();power=1
def obj(k,m,col,x=0,y=0,z=0,r=1,h=None,d=None,a=0,b=0,c=0,sh=.25,em=0,num=0,bg=0):
 h=r if h is None else h;d=r if d is None else d
 g=m@M(x,y,z,a,b,c);g[:3,:3]*=(r,h,d)
 geos[k][3].append((*g.T.ravel(),*rgb(col),power,sh,em,num,bg))
def ball(*args,**kw):obj('ball',*args,**kw)
def sm(*args,**kw):obj('small',*args,**kw)
def dot(*args,**kw):obj('dot',*args,**kw)
def can(*args,**kw):obj('can',*args,**kw)
def rim(*args,**kw):obj('rim',*args,**kw)
Y='ffb413';Y2='ffca27';O='f25410';B='201326';G='eb9134';R='e82334';T='007975';WHT='fff1c3';P='ee5080'
def draw_scene(cam,frame):
 eye,target,width,ap,flash=cam
 V=view(eye,target);f=np.linalg.norm(np.subtract(eye,target));F=2*f/width
 vp=np.array([[F,0,0,0],[0,F*W/H,0,0],[0,0,-100.2/99.8,-40/99.8],[0,0,-1,0]])@V
 matwrite(prog,'vp',vp);prog['eye']=eye
 batches=[]
 for vao,sva,buf,data in geos.values():
  if data:
   buf.write(np.array(data,dtype='f').tobytes());batches.append((vao,sva,len(data)));data.clear()
 ctx.enable(gl.DEPTH_TEST);sf.use();sf.clear(depth=1)
 for va,sv,count in batches:sv.render(instances=count)
 raw.use();raw.clear(.014,.07,.076);at.use(0);sd.use(1)
 for va,sv,count in batches:va.render(instances=count)
 ctx.disable(gl.DEPTH_TEST);output.use();tex.build_mipmaps(0,6);tex.use(2);depth.use(3)
 post['frame']=frame;post['focus']=f;post['aperture']=ap*H/720;post['flash']=flash;post['F']=F*.89
 quad.render(vertices=3)
 return np.frombuffer(output.read(components=3,alignment=1),np.uint8).reshape(H,W,3).copy()

