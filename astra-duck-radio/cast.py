from stage import *
import stage
def clamp(x):return min(1,max(0,x))
def ease(x):
 x=clamp(x);return x*x*(3-2*x)
def S(t,t0,d=.35):return ease((t-t0)/d)
def bell(t,a,d):return math.exp(-((t-a)/d)**2) if abs(t-a)<d*4 else 0
def bounce(t,a,d=.5):
 x=clamp((t-a)/d);return 4*x*(1-x)
def headwear(m,i):
 if i==1:
  can(m,'163869',0,.603,0,.46,.096,.46)
  ball(m,WHT,0,.728,0,.48,.174,.48)
  sm(m,R,0,.918,0,.092)
  sm(m,G,0,.651,.46,.09,.09,.03)
 if i==2:
  for j in [-1,1]:
   rim(m,B,j*.286,.044,.67,.25,a=pi/2,b=j*.26,sh=.6)
  sm(m,B,0,.037,.733,.095,.02,.026)
 if i==3:
  m=m@M(.34,.59,.22,b=.35,c=-.36)
  for j in [-1,1]:
   sm(m,P,j*.206,0,0,.199,.17,.1,c=j*.33)
   sm(m,'c8154a',j*.134,0,.074,.086,.042,.025)
  sm(m,'ff88a6',0,0,.03,.108,.12,.11)
 if i==4:
  sm(m,'638617',0,.72,.02,.028,.245,.03,c=.12)
  for j in [-1,1]:sm(m,'7ad71f' if j>0 else '339a41',j*.144-.025,.918,0,.208,.082,.103,c=.58*j)
 if i==5:
  obj('band',m,'152947',0,.07,0,.748,.73,.69,a=pi/2)
  for j in [-1,1]:
   can(m,B,j*.722,0,0,.298,.115,.298,c=pi/2)
   can(m,'268ddb',j*.89,0,0,.256,.10,.256,c=pi/2)
   can(m,G,j*.994,0,0,.165,.021,.165,c=pi/2,sh=.88)
 if i==7:
  m=m@M(-.18,.637,.045,c=.29,s=.81)
  can(m,G,0,0,0,.323,.12,.323,sh=.9);rim(m,'ffdd56',0,.12,0,.323,sh=.95)
  for j in range(5):
   x,z=.26*sin(j*pi*.4),.26*cos(j*pi*.4)
   obj('cone',m,'ffc32b',x,.201,z,.116,.153,.116,sh=.8)
   sm(m,R,x,.365,z,.059)
 if i==8:
  m=m@M(.135,.642,-.03,c=-.25)
  can(m,'602041',0,-.04,0,.425,.066,.425)
  ball(m,'d32437',0,.06,0,.53,.181,.51)
  sm(m,'70203d',0,.241,0,.043,.081,.043,c=-.31)
def duck(i,m,t,blink=1,look=0,gape=0,tilt=0,turn=0,up=0,arms=0,stretch=1):
 m=m@M(0,up,0,c=tilt*.3)
 m[:3,:3]*=(1/sqrt(stretch),stretch,1/sqrt(stretch))
 ball(m,Y,0,.474,-.055,.806,.567,.847,sh=.17)
 sm(m,Y,0,.71,-.808,.338,.223,.484,a=.52)
 for j in [-1,1]:
  wing=m@M(.645*j,.63,-.025,a=-.3,b=j*.08,c=(.33+arms*1.79)*j)
  sm(wing,'ffaf0a',j*.125,-.18,-.02,.213,.37,.445)
  for k in range(3):
   sm(wing,Y2,j*.154,-.276,-.235+.193*k,.146,.234-.016*k,.183,a=.32)
 if i==6 and t>=1.22:
  w=m@M(0,.564,.789,a=-.1,c=.07)
  for j in [-1,1]:
   sm(w,'ed1230',j*.182,0,0,.178,.135,.080,c=j*.23)
   sm(w,'a6102c',j*.118,0,.065,.079,.028,.02)
  sm(w,R,0,0,.058,.095,.103,.079)
 h=m@M(0,1.162,.105,a=.008+.033*sin(t*3+i)-gape*.15,b=turn,c=tilt)
 ball(h,Y2,0,0,0,.731,.691,.673,sh=.17)
 if i in [2,5,6]:
  for j in [0,1]:
   sm(h,Y2,.037-j*.092,.641+j*.023,-.045,.122,.193+j*.045,.104,a=-.51,c=-.64+j*.39)
 for j in [-1,1]:
  e=h@M(.289*j,.022,.609,b=j*.39)
  sm(e,'251628',0,0,0,.087,.112*blink,.052,sh=.7)
  if blink>.32:
   dot(e,'fff8dc',-.021+look*.015,.036*blink,.045,.023,.022*blink,.011,em=.14)
   dot(e,'fff8dc',.028,-.019*blink,.049,.009)
  sm(h,'ff7733',j*.441,-.13,.507,.118,.056,.022,b=j*.67,sh=.08)
  if i in [1,4,6,8]:sm(h,'803913',j*.289,.227+gape*.056,.584,.072,.018,.02,b=j*.41,c=j*(-.22+.29*sin(t*3)))
 mouth=h@M(0,-.15,.672)
 obj('jaw',mouth,'e5440b',0,-.050-.107*gape,.084,.304,.105,.234,a=.49*gape,sh=.32)
 if gape>.016:
  sm(mouth,'600e1b',0,-.023-.065*gape,.066,.254,.143*gape,.185)
  sm(mouth,'ff6a61',0,-.044-.123*gape,.174,.151,.052*gape,.103,a=.43*gape)
 obj('lip',mouth,'ff6511',0,.007+.019*gape,.082,.321,.124,.254,a=-gape*.21,sh=.31)
 for j in [-1,1]:dot(mouth,'97310e',j*.078,.119+.032*gape,.159,.021,.011,.033)
 headwear(h,i)
def base(m,i,hot,t):
 can(m,'051e2c',0,-.51,0,1.13,.273,1.113,sh=.32)
 can(m,'ed8a2b',0,-.652,0,1.135,.041,1.135,sh=.82)
 can(m,'025268',0,-.35,0,1.132,.21,1.132,sh=.4)
 can(m,'fbaf40',0,-.117,0,1.134,.054,1.134,sh=.93)
 can(m,'096e77',0,-.064,0,1.075,.064,1.075,sh=.35,bg=-1)
 rim(m,'ffca65',0,-.148,0,1.1,.43,1.1,em=hot*.86)
 for j in [-1,1]:
  for k in range(4):
   a=j*(.442+k*.214)
   dot(m,'ffda80',1.135*sin(a),-.376,1.135*cos(a),.045,em=hot*3+.15)
 n=m@M(0,-.337,1.13,a=-.129)
 can(n,'643318',0,0,0,.382,.061,.382,a=pi/2)
 can(n,G,0,0,.054,.365,.052,.365,a=pi/2,sh=.86)
 can(n,'ffdd85',0,0,.093,.309,.025,.309,a=pi/2,em=.2)
 obj('card',n,'ffdd85',0,0,.121,.211,.211,1,em=.2,num=i)
def setpiece(t):
 obj('card',I,'0c5562',0,2,-7,23,14,1,bg=1)
 can(I,'063e51',0,-1.06,0,20,.314,13,bg=-2)
 can(I,'012635',0,.505,-4,9,1.49,3.48,bg=-2)
 for j in [-1,1]:
  obj('cloth',I,'9b1028',j*5.53,0,-4.,5*j,1,1)
  for k in range(2):
   x=j*(5.51+.18*k)
   can(I,G if k==0 else '732637',x,2,-2.42,.09,7,.09,sh=.88)
  for k in range(18):
   sm(I,'ffbf57',j*5.495,k*.465-1,-2.32,.102,em=4+sin(k+t*5))
 for k in range(3):
  rim(I,['e98b27','005161','e54121'][k],0,1.42,-5.6-k*.22,5.1+k*.67,a=pi/2,sh=.68)
 for k in range(48):
  v=k*pi/24
  sm(I,'ffcf72',5.13*cos(v),1.42+5.13*sin(v),-5.17,.135,em=4+sin(v*8+t*6))
 for k in range(44):
  x=5.8*sin(11.57*k);y=2+3.52*cos(87.12*k)
  s=.06+.06*cos(18.93*k+t*3)**4
  for j in [0,1]:dot(I,'ffda86',x,y,-4.86,s*(.23 if j else 1),s*(1.6 if j else .23),.042,em=1)
def group(t):
 setpiece(t)
 for k in range(8):
  x=(k%4-1.5)*2.49;y=(1-k//4)*2.76;z=(1-k//4)*-2.07
  m=M(x,y,z);base(m,k+1,1,t)
  duck(k+1,m,t,tilt=.09*sin(t*3+k*2),turn=-x*.053,gape=float(k==5),arms=.18)
def wide(w=12.4):
 return ((0,4.35,18),(0,1.76,-.48),w,6,0)
def close(w=4.1):
 return ((.7,2,6.4),(-1.245,1.03,.46),w,20,0)
if __name__=='__main__':
 setup(960,540,1)
 for i in range(12):
  if i==2:start=time.time()
  group(1+i*.05);im=draw_scene(wide() if i%2==0 else close(),i)
  if i<=1:Image.fromarray(im).save('check/test%d.png'%i)
 print((time.time()-start)/10)

