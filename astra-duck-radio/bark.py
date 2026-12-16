from audio import *
def bark(variant):
 a=clock(.40)
 f=np.interp(a,[0,.03,.077,.122,.157,.23,.32,.4],[205,388,509,437,365,310,266,208])*[1,.77,.57,1.13][variant]
 p=np.cumsum(f*(1+.037*rng.standard_normal(len(a))))*2*pi/sr
 n=rng.standard_normal(len(a))
 am=np.interp(a,[0,.018,.049,.093,.18,.26,.32,.4],[0,.17,.98,1,.55,.23,.039,0])
 f1=np.interp(a,[0,.03,.09,.13,.175,.25,.4],[400,670,1024,1055,780,589,340])
 f2=np.interp(a,[0,.056,.096,.19,.274,.4],[1250,1362,1461,1151,919,912])
 y=0
 for k in range(1,21):
  fr=f*k
  env=.24/k+.86*np.exp(-((fr-f1)/263)**2)+.58*np.exp(-((fr-f2)/409)**2)+.24*np.exp(-((fr-2660)/416)**2)
  y+=env*np.sin(k*p+.6*np.sin(.5*p)+np.sin(k*98))
 y+=filt(n,776,3744)*.54
 return unit(np.tanh(y*.83)*am)
if __name__=='__main__':sf.write('check/bark.wav',np.concatenate([np.r_[bark(i),clock(.58)*0] for i in range(4)]),sr)
