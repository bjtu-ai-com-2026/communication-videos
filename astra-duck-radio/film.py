from action import *
from PIL import ImageFilter
from voice import lines
sub=[
(1.52,3.95,'刚才，是哪只鸭子在学猫叫？'),
(4.15,5.91,'这儿有八只鸭子'),
(5.95,8.90,'每轮抽签，抽中谁，谁就学猫叫'),
(9.04,11.44,'每只被抽中的机会都一样大'),
(11.62,12.95,'只许问三个问题'),
(13.01,14.78,'你能找出它吗？'),
(15,16.98,'第一问，在下排吗？'),(17.16,17.99,'在！'),
(18.35,20.76,'那，在左边这两只里吗？'),(20.94,21.78,'在！'),
(22.12,23.4,'是五号吗？'),(23.59,24.39,'不是！'),
(24.65,25.54,'那就是……'),(25.58,26.25,'六号！'),
(27.5,28.47,'八种可能'),(28.5,30.59,'每问一次，排除一半'),
(30.77,31.43,'四种'),(31.47,32.17,'两种'),(32.22,33.91,'最后只剩一种'),
(34.1,36.12,'每次减半，得到一比特'),(36.19,38.22,'三次，就是三比特'),
(38.52,39.81,'咱们改个规矩'),(39.89,40.97,'以后不用抽签了'),(41.03,42.77,'每次都让六号来'),
(43.04,44.06,'我隆重宣布'),(44.1,46.43,'本轮当选的是……'),
(46.52,47.5,'六号！'),(47.88,49.55,'你早就知道了，对吧？'),
(49.9,51.15,'同样一句“六号”'),(51.2,54.04,'这回没消除任何不确定性'),
(54.24,54.95,'所以……'),(55.06,56.42,'零比特')]
cream='#ffefd2';yellow='#ffca2f';ink='#15152d';mint='#52f5cb';orange='#ed4628'
@lru_cache(200)
def font(n,style=0):
 return ImageFont.truetype([os.environ.get('VIDEO_CJK_FONT','C:/Windows/Fonts/msyhbd.ttc'),os.environ.get('VIDEO_DISPLAY_FONT','C:/Windows/Fonts/seguibl.ttf'),os.environ.get('VIDEO_LATIN_FONT','C:/Windows/Fonts/arialbd.ttf')][style],n)
@lru_cache(240)
def letter(text,n,fill,sw,style,angle,extrude):
 f=font(n,style)
 b=f.getbbox(text);pad=sw+extrude+4
 im=Image.new('RGBA',(b[2]-b[0]+pad*2,b[3]-b[1]+pad*2))
 d=ImageDraw.Draw(im);x,y=pad-b[0],pad-b[1]
 if extrude>0:
  for j in range(extrude,0,-1):
   d.text((x+j//3,y+j),text,font=f,fill='#b43028',stroke_width=sw+2,stroke_fill=ink if j==extrude else '#bb3221')
 d.text((x,y),text,font=f,fill=fill,stroke_width=sw,stroke_fill=ink if not extrude else '#fee69a')
 if angle:im=im.rotate(angle,Image.Resampling.BICUBIC,expand=True)
 return im
def pop(dt,d=.25):
 x=clamp(dt/d)-1;return 1+2.68*x**3+1.68*x**2
def paste(im,stamp,x,y,scale=1):
 if scale<=.02:return
 if abs(scale-1)>.002:stamp=stamp.resize((max(1,round(stamp.width*scale)),max(1,round(stamp.height*scale))),Image.Resampling.LANCZOS)
 im.paste(stamp,(round(x-stamp.width/2),round(y-stamp.height/2)),stamp)
def artwork(arr,t):
 h,w=arr.shape[:2]
 if t<1.22 or 26.25<t<27.3 or t>56.46:fade=0
 else:fade=.64
 if fade:
  b=int(h*.133)
  arr[-b:]=(arr[-b:]*(1-fade*np.linspace(0,1,b)[:,None,None]**1.53)).astype('uint8')
 im=Image.fromarray(arr)
 def txt(text,x,y,n,fill=cream,sw=4,style=0,tilt=0,e=0,zoom=1):
  paste(im,letter(text,n,fill,sw,style,tilt,e),x*w,y*h,zoom*w/1920)
 for a,b,s in sub:
  if a<=t<b:txt(s,.5 if a!=25.58 else .77,.943 if a!=25.58 else .406,58 if a!=25.58 else 112,cream,5)
 if 1.22<=t<4.05:
  for j,x in enumerate([.099,.889]):
   txt('?',x,.365+.048*sin(t*5+j*2),176,yellow,4,1,13 if j else -16,11,pop(t-1.55-j*.4))
 if 9.04<=t<11.48:
  txt('1/8',.084,.46,94,yellow,4,1,6,7,pop(t-9.22))
 if 11.48<=t<14.82:
  for i in range(3):
   txt('?',.43+.071*i,.125+.016*sin(t*4+i),116,yellow,4,1,12-i*12,9,pop(t-11.67-.31*i))
 if 17.16<=t<18.20 or 20.94<=t<21.86 or 23.59<=t<24.39:
  idx=0 if t<18.2 else (1 if t<21.86 else 2)
  a=[17.16,20.94,23.59][idx]
  txt(['剩 4 只','剩 2 只','剩 1 只'][idx],[.5,.59,.302][idx],[.218,.215,.41][idx],105,mint,6,0,4,0,pop(t-a))
 if 26.33<t<27.29:txt('喵～',.82,.284,124,yellow,4,0,-12,9,pop(t-26.33))
 if 33.98<=t<38.35 or 49.75<=t<56.46:
  rep=t>40;dt=t-(49.75 if rep else 33.98)
  change=55.04 if rep else 36.53
  txt('香农信息量',.257,.183,55,mint,3,0,0,0,pop(dt))
  if t<change:
   txt('P = 1' if rep else 'P = 1/8',.259,.427,153,yellow,4,1,0,10,pop(dt-.19))
  else:
   txt('0' if rep else '3',.189,.432,293,yellow,5,1,6,15,pop(t-change))
   txt('比特',.331,.472,90,cream,4,0,0,0,pop(t-change-.07))
  txt('I = −log₂ P',.26,.697,72,cream,3,1,0,0,pop(dt-.43))
 if 46.5<=t<47.86:
  for i in range(3):txt('●',.434+.065*i,.175,54,cream,4,0,0,0,pop(t-46.61-.22*i))
 if 56.74<=t<57.35:txt('汪！',.817,.38,152,yellow,4,0,-12,10,pop(t-56.74,.14))
 if t>=57.35:
  txt('？！',.502,.45,95,yellow,5,0,-5,10,pop(t-57.51))
  txt('这回，你猜到了吗？',.5,.935,59,cream,5,0,0,0,pop(t-57.93))
 if t>59.33:
  im=Image.blend(im,Image.new('RGB',im.size,'#071120'),S(t,59.33,.24))
 return im
def frame(t,art=True):
 world(t);arr=draw_scene(camera(t),t*fps)
 return artwork(arr,t) if art else Image.fromarray(arr)
def sheet():
 setup(960,540,1)
 times=[.6,2.2,9.7,12.65,16,17.67,19.95,21.46,24.02,25.92,26.66,32.33,34.82,37.28,42,46.95,53,55.75,56.99,58.77]
 out=[np.array(frame(t).resize((480,270))) for t in times]
 Image.fromarray(np.vstack([np.hstack(out[i:i+4]) for i in range(0,len(out),4)])).save('check/design.jpg',quality=95)
def render():
 setup(2560,1440,1)
 pipe=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','2560x1440','-r',str(fps),'-i','-','-vf','scale=1920:1080:flags=lanczos:out_color_matrix=bt709,format=yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-crf','16','-preset','veryfast','-threads','7','check/film.mp4'],stdin=subprocess.PIPE)
 start=time.time()
 for j in range(round(length*fps)):
  pipe.stdin.write(frame(j/fps).tobytes())
  if j%100==0:print(j,round(time.time()-start,2),flush=True)
 pipe.stdin.close();assert pipe.wait()==0
if __name__=='__main__':
 Path('check').mkdir(exist_ok=True)
 if 'render' in sys.argv:render()
 else:sheet()

