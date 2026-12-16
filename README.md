# 通信原理教学视频

两部围绕信息量与信息熵制作的短片，连同动画源码、配音、时间轴和渲染方法一起分享。欢迎拿来学习，也欢迎修改脚本、画面和讲解。

| 视频 | 制作方向 | 时长与规格 | 成片 |
| --- | --- | --- | --- |
| 哪只鸭子在学猫叫？ | Astra，小黄鸭猜谜舞台 | 59.6秒，1080p，30fps | [下载原片](https://github.com/bjtu-ai-com-2026/communication-videos/releases/download/v1.0.0/astra-duck-radio.mp4) |
| 一条消息有多重？ | Claude，笔记本手绘完整版 | 2分31.8秒，1080p，60fps | [下载原片](https://github.com/bjtu-ai-com-2026/communication-videos/releases/download/v1.0.0/claude-notebook-full.mp4) |

## 先看画面

### 小黄鸭猜谜舞台

![小黄鸭舞台](astra-duck-radio/cover.jpg)

八只鸭子，三个是非问题，逐步排除可能性；再把规则改成每次固定选六号，对比同一句消息的信息量。

[制作说明与源码](astra-duck-radio/README.md)

### 笔记本里的香农信息课

![笔记本版分镜](claude-notebook/storyboard.jpg)

从两封电报、抛硬币、八张牌，到自信息与二元熵。画面由Canvas逐帧绘制，保留旁白稿、时间轴、合成音轨和完整动画代码。

[制作说明与源码](claude-notebook/README.md)

## 下载和运行

成片放在[Release](https://github.com/bjtu-ai-com-2026/communication-videos/releases/tag/v1.0.0)，制作文件放在本仓库。这样克隆源码时不用同时下载两个大视频。`films.json`记录原片大小和SHA-256，也可以运行`python download_films.py`把原片下载到各自的`out/`目录。

两部作品独立运行，不需要先安装《信号纪元》网站。它们的依赖、运行与重新出片方法分别写在子目录README里。

交互式软件与开发提示词见：[信号纪元 · Light Traffic](https://github.com/bjtu-ai-com-2026/signal-era-light-traffic)。

## 参与改进与许可

欢迎用Issue讨论知识讲解、分镜、动画和声音，也可以提交PR。请说明改动了哪段、想改善什么，并附预览帧或短片。

代码采用[MIT许可](LICENSE)。原创视频、配音和分镜采用[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，署名search568，制作中使用Astra与Claude协作。历史照片、参考图和字体保留各自许可，见[CREDITS.md](CREDITS.md)。
