from audio import *
from bark import bark
def note(bus,at,midi,kind='key',vol=.08,pan=0,d=.32):
 f=440*2**((midi-69)/12);x=clock(d+.23)
 p=2*pi*f*x
 if kind=='bass':
  v=np.tanh(.94*np.sin(p)+.46*np.sin(2*p)+.20*np.sin(3*p)+.11*np.sin(4*p))*np.exp(-5*x)
 elif kind=='bell':
  v=(np.sin(p)+.34*np.sin(2.014*p)*np.exp(-4*x)+.20*np.sin(p*3.97)*np.exp(-9*x))*np.exp(-3.2*x)
 elif kind=='reed':
  p+=.082*np.sin(33*x)
  v=(np.sin(p)+.38*np.sin(p*3)+.15*np.sin(5*p)+.08*np.sin(7*p))*np.exp(-2*x)
 elif kind=='pluck':
  v=(np.sin(p)+.55*np.sin(2.006*p)+.22*np.sin(3*p)+.11*np.sin(p*5.01))*np.exp(-13*x)
 else:
  v=(np.sin(p+.87*np.exp(-19*x)*np.sin(2*p))+.22*np.sin(4.012*p)*np.exp(-15*x))*np.exp(-7*x)
 v*=np.minimum(x/.005,1)*np.clip(1-(x-d)/.09,0,1)
 put(bus,at,v,vol,pan)
def hit(at,typ,vol,pan=0):
 x=clock(.49);n=rng.normal(size=len(x))
 if typ=='brush':y=filt(n,6500,11500)*np.exp(-42*x)
 elif typ=='rim':y=filt(n,870,5500)*np.exp(-33*x)+np.sin(2*pi*x*636)*np.exp(-51*x)*.55
 elif typ=='roll':y=filt(n,1400,8300)*np.exp(-27*x)+np.sin(2*pi*x*206)*np.exp(-45*x)*.57
 elif typ=='kick':y=osc(59+138*np.exp(-49*x))*np.exp(-14*x)
 elif typ=='tick':y=(np.sin(x*6300)+np.sin(x*9719))*np.exp(-94*x)
 put(music if typ in ('kick','brush','rim') else fx,at,unit(y),vol,pan)
def slide(at,f1,f2,d=.18,v=.13,pan=0):
 a=clock(d)
 y=osc(f1*(f2/f1)**(1-np.exp(-a/d*4)))*np.sin(pi*a/d)**.81
 put(fx,at,y,v,pan)
def air(at,v,d=.34,pan=0):
 a=clock(d);n=rng.normal(size=len(a))
 y=filt(n,250,2900)*np.sin(pi*a/d)**2
 put(fx,at,unit(y),v,pan)
def talk():
 for i,on in enumerate(starts):
  y,rate=sf.read('voice/%02d.wav'%i)
  a=np.flatnonzero(abs(y)>.012)
  j=max(0,a[0]-int(.08*rate));y=y[j:]
  y=filt(y,70,10700)
  speed=1.125 if i in (5,7,9) else 1
  y=sig.resample_poly(y,2000,int(1000*speed))
  y[:147]*=np.linspace(0,1,147);y[-378:]*=np.linspace(1,0,378)
  z=np.maximum(.01,np.convolve((y[:len(y)//1200*1200].reshape(-1,1200)**2).mean(1),np.ones(4)/4,'same'))**.5
  level=np.interp(np.arange(len(y))/1200,np.arange(len(z)),z)
  y=y*(.18/level)**.45
  active=np.sqrt(np.mean(y[y**2>.001]**2))
  put(vox,on-(a[0]-j)/(rate*speed),np.tanh(y*(.18/active)),1,.12 if speed>1 else 0)
def tune():
 # Swing in F, with rests at both punch lines.
 chords=[[41,57,60,62,65],[38,57,60,65,69],[43,58,62,65,69],[36,58,62,64,67],[41,57,60,64,67],[45,55,61,64,69],[43,58,62,65,69],[36,58,62,64,69]]
 for start,bars,beat,offset in [(1.22,7,.48,0),(14.82,5,.48,2),(27.33,8,.474,0),(47.88,4,.47,4)]:
  for j in range(bars):
   c=chords[(j+offset)%8];bar=start+j*beat*4
   for k in range(4):
    a=bar+beat*k
    q=.73 if start==14.82 or start==47.88 else 1
    if k in (0,2):
     note(music,a,c[0]+(7 if k==2 else 0),'bass',.098*q,-.065,.31)
     hit(a,'kick',.066*q)
    if k in (1,3):
     hit(a,'rim',.034*q,-.18)
     for ii,n in enumerate(c[1:]):note(music,a+.009*ii,n,'pluck',.037*q,.36,.15)
    if k==0 or k==3:
     hit(a+beat*.635,'brush',.043*q,.4)
    hit(a,'brush',.036*q,.3)
   if j%2==0:
    for i,k in enumerate((0,.64,1.01,2.62,3.02)):
     note(music,bar+beat*k,c[[2,3,4,2,1][i]]+12,'key',.034*q,-.36,.20)
   elif start!=14.82:
    for i,k in enumerate((1.63,2.04,3.02)):
     note(music,bar+beat*k,c[4-i]+(0 if j==5 else 12),'reed',.019*q,-.29,.172)
 for i,m in enumerate([65,69,72,74,77]):
  note(music,1.225+[0,.14,.27,.53,.94][i],m,'pluck',.09,-.15,.26)
 for i,m in enumerate([41,53,57,60,65,69,72]):
  note(music,57.46+i*.082,m,'key' if i else 'bass',.12,.06*i-.2,.66)
 for i,m in enumerate([41,53,57,60,62,65]):
  note(music,58.47+i*.015,m,'bell' if i else 'bass',.062,.22,.62)
def foley():
 for at in (.21,26.35):put(fx,at,cat(),.37)
 put(fx,56.709,bark(3),.34)
 for a in [1.22,4.05,5.92,11.48,14.82,18.2,21.86,27.3,33.98,38.35,39.86,42.82,49.75,57.35]:air(a-.147,.074,.25)
 for i in range(1,24):
  v=121-4*.94*i
  if v<=0:break
  a=5.92+(11-np.sqrt(v))/1.88
  if a>8.64:break
  hit(a,'tick',.096,.47*np.sin(i*.78))
 for i,a in enumerate([1.58,1.95,11.68,11.99,12.3]):slide(a,310+i*36,650+i*60,.135,.076,(-1)**i*.32)
 for i,a in enumerate([17.16,20.94,23.61,30.74,31.46,33.02]):
  j=i%3
  note(fx,a,[72,76,79][j],'bell',.12,.24,.45)
  for k in range([4,2,1][j]):hit(a+.049*k,'tick',.089,-.41+.22*k)
 for i in range(3):
  hit([16.55,20.20,22.97][i],'tick',.105)
 for a in [15.59,19.11,22.42,25.52,36.58,41.03,57.37]:slide(a,175,541,.14,.081)
 for a in [25.57,36.6]:
  air(a-.052,.15,.32)
  for i,n in enumerate([65,69,72,77]):note(fx,a+.071*i,n,'bell',.094,.16*i-.24,.58)
 for i in range(42):
  a=43.03+.099*i-.00053*i*i
  hit(a,'roll',.041+.109*(i/42)**2,.18*(-1)**i)
 for a in [46.69,46.91,47.13]:note(fx,a,71,'pluck',.063,.25,.13)
 slide(55.08,467,151,.48,.097)
 note(fx,55.26,53,'key',.053,-.26,.61)
 slide(57.49,184,880,.245,.108)
def mix():
 talk();tune();foley()
 for bus,r in [(vox,.037),(music,.117),(fx,.077)]:
  for i,delay in enumerate([.056,.089,.142,.193,.256]):
   off=int(sr*delay)
   bus[off:,i%2]+=r*.72**i*bus[:-off,1-i%2]
 from pathlib import Path
 Path('check').mkdir(exist_ok=True)
 name='check/mix.wav'
 mix=vox+.89*music+fx
 mix[-14400:]*=np.linspace(1,0,14400)[:,None]
 sf.write(name,np.tanh(1.20*mix),sr,subtype='PCM_24')
 print('peak',np.max(abs(mix)))
if __name__=='__main__':mix()

