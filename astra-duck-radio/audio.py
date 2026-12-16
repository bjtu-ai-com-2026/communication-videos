import numpy as np
import soundfile as sf
from scipy import signal as sig
from cue import *
from math import pi
sr=48000
rng=np.random.default_rng(863)
t=np.arange(round(length*sr))/sr
shape=(len(t),2)
music=np.zeros(shape);fx=music.copy();vox=fx.copy()
def put(bus,at,a,vol,pan=0):
 n=round(at*sr);d=min(len(a),len(bus)-n)
 if d<1:return
 bus[n:n+d]+=np.array([np.sqrt(1-pan),np.sqrt(1+pan)])*(a[:d]*vol)[:,None]
def clock(d):return np.arange(int(sr*d))/sr
def unit(y):return y/(np.max(abs(y))+1e-9)
def filt(y,lo,hi):return sig.sosfilt(sig.butter(2,[lo,hi],fs=sr,btype='band',output='sos'),y)
def osc(f):return np.sin(2*pi*np.cumsum(f)/sr)
def cat():
 a=clock(.705)
 f=np.interp(a,[0,.06,.109,.18,.28,.40,.53,.625,.705],[515,531,633,762,744,623,456,394,345])+np.sin(56*a)*6
 p=np.cumsum(f)*2*pi/sr
 amp=np.interp(a,[0,.025,.093,.157,.277,.49,.63,.705],[0,.32,.41,1,.86,.64,.22,0])
 y=0
 for k in range(1,13):
  fr=f*k
  f1=np.interp(a,[0,.088,.184,.48,.61],[570,590,1020,870,512])
  f2=np.interp(a,[0,.085,.167,.27,.47,.62],[1700,2400,2370,1690,1280,770])
  env=.16/k+.68*np.exp(-((fr-f1)/447)**2)+.49*np.exp(-((fr-f2)/373)**2)+.11*np.exp(-((fr-3350)/450)**2)
  y+=env*np.sin(k*p+np.sin(k*87))
 y+=filt(rng.normal(size=len(a)),800,5200)*.055
 return unit(np.tanh(y*.85)*amp)
def dog():
 a=clock(.29);f=np.interp(a,[0,.023,.078,.13,.22,.29],[161,389,315,203,114,96])
 p=np.cumsum(f*(1+.11*rng.normal(size=len(a))))*2*pi/sr
 n=rng.normal(size=len(a))
 y=sum(np.sin(k*p+np.sin(k*27))/(k**.66) for k in range(1,19))+.22*n
 y=filt(y,380,2000)+.37*filt(y,710,980)+.18*filt(n,2400,4000)
 return unit(np.tanh(1.5*y)*np.interp(a,[0,.015,.05,.1,.158,.245,.29],[0,1,.94,.82,.29,.035,0]))
if __name__=='__main__':
 sf.write('check/animals.wav',np.concatenate([cat(),clock(.6)*0,dog()]),sr)
