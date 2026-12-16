# 一条消息有多重？ 笔记本完整版

Claude协作制作。用纸笔、两封电报、硬币和八张牌，把“意外程度”逐步变成可以计算的自信息，再推广到平均信息量。原片151.8秒，1920×1080、60fps，H.264与AAC立体声。

[下载原片](https://github.com/bjtu-ai-com-2026/communication-videos/releases/download/v1.0.0/claude-notebook-full.mp4) · [分镜](storyboard.jpg)

## 浏览器预览

使用Node.js 22或更新版本，在本目录运行：

```bash
node tools/serve.mjs
```

打开`http://127.0.0.1:5288/`，可播放、暂停或拖动进度条。`web/data/master.wav`已包含完整混音，无需先生成语音。

## 文件结构

```text
script.json          旁白稿
web/src/             Canvas绘图、分镜、笔记本与动画时间线
web/data/            字幕时间轴、口型能量、逐帧事件、旁白与混音
web/img/             历史照片与机械鼠参考
web/fonts/           Noto字体及OFL许可
 audio/lines/        采用的逐句配音
 audio/anchor/       合成音色参考与选择记录
tools/               预览、渲染、混音、语音生成与校对
```

## 从现有混音重新出片

需要FFmpeg和Microsoft Edge；也可通过`BROWSER_PATH`指定兼容Chromium的浏览器。使用Node.js 22或更新版本。PowerShell示例：

```powershell
node tools/render.mjs video --fps 60 --out out/notebook_full.mp4
```

渲染器调用每个时刻的Canvas画面，再交给FFmpeg编码。默认会启动无头浏览器，不影响你正在使用的浏览器窗口。

## 改稿和重新混音

先安装`requirements.txt`。修改`script.json`后，可以在`audio/lines/`替换对应配音，再执行：

```powershell
python tools/build_timeline.py
node tools/render.mjs cues
$env:WEB_DIR = (Join-Path $PWD 'web')
python tools/film_mix.py
node tools/render.mjs video --fps 60 --out out/notebook_full.mp4
```

只有重新生成配音时才需要`requirements-tts.txt`和CUDA。`TTS_MODEL_DIR`指定本机Qwen3-TTS模型缓存，`tools/tts_generate.py`保留音色设计与候选选择过程；`tools/asr_check.py`提供逐句识别校对。

发布副本使用开放字体和本机楷体回退。原片未重新编码，源码中只调整了本机路径与字体加载方式。素材署名见根目录[CREDITS.md](../CREDITS.md)。
