from cast import *
from cue import *
def vcam(x,y,z,w,dx=0,dy=1.5,dz=12,ap=9,fl=0):
 return ((x+dx,y+dy,z+dz),(x,y,z),w,ap,fl)
def front(t,w=12.67):
 return vcam(0,1.485,-.56,w+.66+.12*sin(2*t),.12*sin(t*2),2.45,18,5)
def hero(t,w,dx=0,y=.85,ap=25,off=0):
 return vcam(-1.245+off,y,.59,w,dx,1.,7.3,ap)
def camera(t):
 if t<1.22:
  a=S(t,.02,1.2)
  return vcam(-1.245,1.025+.108*a,1.045,.85+.34*a,.25-.47*a,.25,5,32)
 if t<4.05:return front(t,14.-1.46*S(t,1.22,.48)-.10*(t-1.7))
 if t<5.92:
  u=S(t,3.90,2.44)
  return vcam(-3.26+6.84*u,.97,0,4.33+.91*u,2.68-2*u,.59,6.3,24)
 if t<11.48:return front(t,13-.5*S(t,5.92,2))
 if t<14.82:
  return vcam(-2.49+.11*sin(t*3),.80,.18,6.84-.71*S(t,11.5,2.8),-.99+1.84*S(t,11.55,3.13),1.16,8,21)
 if t<18.20:return front(t)
 if t<21.86:
  a=S(t,18.20,.63)
  return vcam(-.64*a,1.485-.97*a,-.56+.72*a,13.36-1.13*a,0,2.45-.95*a,18-4*a,6)
 if t<24.39:
  return vcam(-2.49-.29*bell(t,22.71,.47),.565,.17,6.84-.4*S(t,21.86,1.5),1.-.62*(t-21.86),1.3,9.,14)
 if t<27.30:
  a=S(t,24.80,.83);b=S(t,26.01,.29)
  return vcam(-2.49+1.245*a,.59+.022*a+.53*b,.25+.51*b,6.83-.02*a-3.66*b,1.42*sin((t-25.61)*1.48),1.02-.63*b,7,19, .37*bell(t,25.63,.061))
 if t<33.98:return front(t,12.8)
 if t<38.35:
  return vcam(-1.43,.95,.25,6.92-.2*(t-34.1),.65*cos(1.22*t),.71,8,18)
 if t<39.86:
  return hero(t,3.1+.4*(t-38.52),-2.15+.88*(t-38.5),1.062,19)
 if t<42.82:return front(t,12.79)
 if t<46.5:
  u=t-43
  return hero(t,4.96-.45*u-.28*S(t,44.1,.1)-.24*S(t,45.48,.09),1.25-.67*u,1.05+.07*u,28)
 if t<49.75:
  return vcam(-1.245,.75,.22,6.83+.3*(t-46.52),-.65,1.,9.8,18)
 if t<56.46:return vcam(-1.32,.93,.25,6.65-.08*(t-49.9),.9*cos(t),.86,8,20)
 if t<57.35:
  w=bell(t,56.78,.08)
  return hero(t,2.96-.33*w,.18,1.24-.045*w,14)
 return front(t,12.68+.5*S(t,57.36,.3))
def chance(t,k):
 if t<1.22:return 1
 if 5.92<=t<9.04:
  q=(t-5.92);s=int(11*q-.94*q*q)
  return .44+.56*max(S(t,8.55,.49),1. if [1,2,3,4,8,7,6,5][s%8]==k else 0)
 if t<15:return 1.
 if t<27.30:
  if k<=4:return 1-S(t,17.16+.045*(k-1),.23)
  if k>=7:return 1-S(t,20.94+.051*(k-7),.20)
  if k==5:return 1-S(t,23.61,.23)
  return 1.
 if t<33.98:
  if k<=4:return 1-S(t,30.73,.20)
  if k>=7:return 1-S(t,31.46,.20)
  if k==5:return 1-S(t,33.02,.20)
  return 1.
 if 38.36<=t<41.2:return 1-S(t,40.79,.41) if k!=6 else 1
 if t>57.32:return 1.
 return float(k==6)
def confetti(t,burst):
 rng=np.random.default_rng(315)
 for j,(dx,dy,dz,v,wait) in enumerate(rng.random((115,5))):
  r=t-burst-wait*.25
  if r<0:continue
  x=-1.245+(dx-.5)*r*8+math.copysign(.56,dx-.5); y=1.+(3.6+dy*4)*r-5.4*r*r
  z=dz*3-1.25
  if y<-.75:continue
  obj('card',I,[R,'ffdf46','03e4c2','fffbce','f85f9e'][j%5],x,y,z,.032,.083,1,a=v+6*r,b=v*29+3*r,c=r*7+v*9,em=.32)
def world(t):
 solo=33.98<=t<38.35 or 49.75<=t<56.46
 stage.power=(.42 if solo else 1.) if t<43 or t>=46.5 else .36
 if not solo:setpiece(t)
 if solo:
  can(I,'063e51',0,-.814,0,20,.314,13,bg=-2)
  obj("card",I,"073c51",0,1,-2.5,10,7,1,bg=1)
  for j in range(51):
   a=1.77*j;r=1.73+2.8*(.5+.5*sin(j*246.8))
   x=r*cos(a)-.12;y=r*sin(a)+1.12
   if -4.6<x< -1.48 and -.3<y<2.7:continue
   s=.028+.055*(.5+.5*sin(t*4+j))**3
   for l in (0,1):dot(I,"ffcf75",x,y,-2.28,s*(.26 if l else 1),s*(1.56 if l else .26),.033,em=2)
 for k in range(1,9):
  if solo and k!=6:continue
  x=((k-1)%4-1.5)*2.49;y=(1-(k-1)//4)*2.76;z=(1-(k-1)//4)*-2.07
  active=chance(t,k)
  stage.power=.095+.905*active
  if 24.4<t<27.3 and k!=6:stage.power=.076
  pos=M(x,y,z) if not solo else M(.065,.31,.12)
  base(pos,k,active,t)
  # Staggered anticipation, hops, eye movements and held reactions.
  blink=max(.067,1-1.12*bell((t+.673*k)%3.25,1.5,.081))
  tilt=.064*sin(3.2*t+k*2.91)+.026*sin(1.74*t+2*k)
  turn=-x*.071+.08*sin(2.55*t+3*k)
  lift=0;arms=.062+.044*sin(5*t+k);gape=0
  st=1+.019*sin(4.8*t+k*3)
  if t<1.22:turn=0;tilt=.04;st=1;blink=1
  if 1.22<=t<4.05:
   tilt+=(-1)**k*.23*S(t,1.68+k*.063,.41)*(1-S(t,3.48,.37))
   turn+=.29*sin(2.94*t+k*1.63)
   arms+=.25*bell(t,2.9+k*.08,.29)
  if 4.05<=t<5.92: turn=.31*sin(3.74*t+1.1*k);arms+=.49*bell(t,4.36+.43*(k-5),.26)
  if 5.92<=t<9.04:arms+=.3*(active-.44)
  if 11.48<=t<14.81 and k in [5,6]:
   j=1 if k==5 else -1
   turn=j*.72*(S(t,11.85+.12*(k-5),.33)-S(t,13.16,.39))
   tilt+=j*.19*bell(t,13.98,.48)
   arms+=.38*bell(t,14.03,.45)
  if k>=5:lift+=.14*bounce(t,15.58+.11*(k-5),.55)
  if k in [5,6]:lift+=.16*bounce(t,19.12+.17*(k-5),.51)
  if 21.86<=t<24.48:
   if k==5:
    tilt+=.32*bell(t,22.6,.46);arms+=.7*bell(t,22.68,.38)
    turn+=.39*sin(22*t)*bell(t,23.78,.236)
   if k==6:turn-=.78*bell(t,22.94,.8)
  if not active:blink=.079
  if k==6:
   for a in [.21,26.35]:
    gape+=S(t,a,.093)*(1-S(t,a+.443,.19))
    tilt+=.13*bell(t,a+.18,.22)
    arms+=.49*bell(t,a+.28,.23)
   for a in [25.57,36.59,41.06]:
    lift+=.363*bounce(t,a,.53)
    st+=-.105*bell(t,a-.061,.053)+.065*bell(t,a+.11,.092)-.057*bell(t,a+.54,.066)
    arms+=.74*bell(t,a+.236,.181)
   if solo:
    turn=-.24+.14*sin(3*t);tilt-=.119
    arms+=.46*bell(t,35.04,.42)+.43*bell(t,51.6,.29)
    tilt+=.23*bell(t,37.38,.32)+.27*bell(t,52.72,.39)
    turn-=.53*bell(t,34.73,.54)+.58*bell(t,50.92,.54)
    turn+=.42*bell(t,37.5,.32)
   if 38.35<=t<39.86:tilt+=.31*bell(t,39.19,.29);turn=-.28
   if 42.8<t<46.5:
    turn=.1*sin(3*t);arms+=.4*S(t,43.17,3);tilt+=.12*sin(8*t)*S(t,44,2);blink=1
   if 46.5<=t<49.75:tilt-=.27*S(t,46.68,.34);blink=.13 if 46.67<t<47.42 else blink;arms+=.36*bell(t,48.52,.34)
   if 54<t<56.46:blink=max(.09,1-.96*bell(t,55.41,.30));tilt+=.23*bell(t,55.45,.43)
   if 56.46<=t<57.35:
    turn=0;gape=bell(t,56.81,.117);blink=1;tilt=-.07;arms+=.81*gape;st+=.073*gape
   if t>=57.35:turn=-.29;tilt=-.18
  elif t>=57.35:
   q=t-57.35-abs(k-6)*.023
   lift=.226*bounce(q,0,.42)
   turn=math.copysign(.76,-1.245-x)*S(q,.07,.34)
   arms+=.64*bell(q,.20,.16)
   gape=.76*S(q,.06,.19)
   tilt=.21*math.copysign(1,x+1.245)
   blink=1
  duck(k,pos,t,blink,0,gape,tilt,turn,lift,arms,st)
 stage.power=1
 if 25.57<t<27.30:confetti(t,25.57)

