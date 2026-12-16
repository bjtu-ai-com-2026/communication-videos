# coding: utf-8
lines=[
"刚才，是哪只鸭子在学猫叫？",
"这儿有八只鸭子。每轮抽签，抽中谁，谁就学猫叫。",
"每只被抽中的机会，都一样大。",
"只许问三个问题。你能找出它吗？",
"第一问，在下排吗？",
"在。",
"那，在左边这两只里吗？",
"在。",
"是五号吗？",
"不是。",
"那就是，六号！",
"八种可能，每问一次，排除一半。",
"四种，两种，最后，只剩一种。",
"每次减半，得到一比特。三次，就是三比特。",
"咱们改个规矩。以后不用抽签了，每次都让六号来。",
"我隆重宣布，本轮当选的是……",
"六号！",
"你早就知道了，对吧？",
"同样一句六号，这回，没消除任何不确定性。",
"所以，零比特。",
]
if __name__=='__main__':
 import os,torch,sys,soundfile as sf,gc
 from pathlib import Path
 os.environ['HF_HUB_OFFLINE']='1'
 from qwen_tts import Qwen3TTSModel
 def get(s):
  p=next(Path(os.environ.get('TTS_MODEL_DIR', str(Path.home() / 'models'))).glob('Qwen--*'+s))/'snapshots/master'
  return Qwen3TTSModel.from_pretrained(str(p),device_map='cuda:0',dtype=torch.bfloat16,attn_implementation='sdpa')
 if not Path('voice/host.wav').exists():
  m=get('VoiceDesign')
  torch.manual_seed(3214)
  w,s=m.generate_voice_design(text=lines[1],language='Chinese',instruct='五十岁左右的中国男老师，温暖醇厚的中低音，声音清晰自然，带着笑意，像在和孩子玩一个猜谜游戏，语调俏皮有变化，有亲切的幽默感。标准普通话，语速稍快，轻松地讲故事。',max_new_tokens=180)
  sf.write('voice/host.wav',w[0],s); sf.write('voice/01.wav',w[0],s)
  del m;gc.collect();torch.cuda.empty_cache()
 m=get('Base')
 ref=sf.read('voice/host.wav',dtype='float32')
 prompt=m.create_voice_clone_prompt(ref_audio=ref,ref_text=lines[1],x_vector_only_mode=False)
 for i in (map(int,sys.argv[1:]) if len(sys.argv)>1 else range(len(lines))):
  f='voice/%02d.wav'%i
  if len(sys.argv)==1 and Path(f).exists():continue
  if i==7 and Path('voice/05.wav').exists():
   import shutil
   shutil.copy('voice/05.wav',f);continue
  torch.manual_seed(676+i+int(os.environ.get('SEED','0')))
  w,s=m.generate_voice_clone(text=lines[i],language='Chinese',voice_clone_prompt=prompt,max_new_tokens=45+len(lines[i])*5,temperature=.78)
  print(i,len(w[0])/s,lines[i],flush=True)
  sf.write(f,w[0],s)
