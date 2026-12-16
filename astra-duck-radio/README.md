# 哪只鸭子在学猫叫？

Astra协作制作的猜谜短片。八个号码等可能，每次提问把剩余可能性分成两组；第二轮固定六号，对比同一句公告的信息量。核心关系为`I = -log₂ P`。

[下载成片](https://github.com/bjtu-ai-com-2026/communication-videos/releases/download/v1.0.0/astra-duck-radio.mp4) · [分镜图](storyboard.jpg)

## 文件

- `stage.py`：OpenGL场景、着色器、灯光与景深。
- `cast.py`、`action.py`：角色造型、表演与机位。
- `film.py`：字幕、画面合成和逐帧导出。
- `voice.py`、`voice/`：台词、语音生成方法和已合成逐句配音。
- `cue.py`、`audio.py`、`bark.py`、`mix.py`：时间点、合成音效与混音。
- `export.ps1`：封装MP4并检查解码。

## 重新渲染

需要Python 3.11或更新版本、OpenGL 3.3、FFmpeg，并安装`requirements.txt`。原制作环境为Windows、Python 3.13。

```powershell
python -m pip install -r requirements.txt
python film.py
python film.py render
python mix.py
./export.ps1
```

在本目录执行。分镜与无声渲染输出到`check/`，最后生成同名MP4。`voice/`已包含配音，重渲染不需要GPU或重新生成语音。

原版默认使用Windows字体，可设置`VIDEO_CJK_FONT`、`VIDEO_DISPLAY_FONT`、`VIDEO_LATIN_FONT`替换成本机字体路径。

## 修改配音

`voice.py`保留完整台词和Qwen3-TTS生成流程。只有需要重新配音时才安装`requirements-tts.txt`，配置CUDA和模型目录`TTS_MODEL_DIR`。模型目录结构沿用Qwen3-TTS缓存的`Qwen--.../snapshots/master`。文件里保留原制作的音色描述与随机种子，`voice/host.wav`是合成参考音。
