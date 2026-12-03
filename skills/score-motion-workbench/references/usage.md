# 功能与运行说明

## 使用

- 必需：MusicXML / XML / MXL 乐谱，以及对应 MIDI。可选：同一版本的 MP3 / WAV 演奏音频。
- 右侧导入文件，生成动画并播放；也可拖到中间预览区。
- 「画面」选择原版、微光琴谱、绿幕、无背景，以及单向 / 蛇形排列。
- 可调声部颜色、小球大小、弹跳、光晕、星尘、镜头和换行。
- 先用 1080p / 30 fps 录制；4K、高帧率受电脑和浏览器性能影响。
- 工程示例库保存在当前浏览器、当前本机地址下。换浏览器或端口不会自动迁移；重要作品先导出工程备份。

## 输出限制

程序包含现有完整导出代码，不代表每台电脑具备全部编码器。

- 普通视频优先 MP4，浏览器不支持时用 WebM。
- 透明视频需要本机 FFmpeg，含 VP9 解码及相应透明编码器；ProRes 4444 文件较大。
- 默认 HEVC 透明 MOV 要求 macOS 的 HEVC with Alpha 支持，普通 HEVC 不能代替。
- 使用本机 Node 服务，不能双击 index.html 或仅使用静态托管来获得 FFmpeg 转换。
- 需要安装 FFmpeg 时说明安装方式与修改范围，遵守当前授权要求；普通播放不依赖 FFmpeg。

## 目录和命令

`<安装目录>/releases/<固定版本>/乐谱动画工作台/` 是完整产品文件夹；顶层 Mac / Windows 启动器可脱离 Agent 使用。`cache/` 保存下载包和 npm 缓存，不保存作品。

```bash
node "<SKILL_DIR>/scripts/workbench.mjs" install --dest "<安装目录>"
node "<SKILL_DIR>/scripts/workbench.mjs" prepare --dest "<安装目录>"
node "<SKILL_DIR>/scripts/workbench.mjs" start --dest "<安装目录>" --port 5175
node "<SKILL_DIR>/scripts/workbench.mjs" status --dest "<安装目录>" --port 5175
```

`--no-open` 不自动打开浏览器；`--timeout` 控制准备环境的秒数（默认 600，最大 1800）。启动就绪最多等待 45 秒。就绪后服务持续运行，关闭本次终端或 Ctrl+C 停止。重复启动同一目录和端口会复用已有服务。

下载失败：检查 GitHub Releases 的访问；不使用不明镜像、不取消校验。网络失败不会删除已安装版本。文件校验失败：保留原有工程，用新的安装目录重新获取，不覆盖手动修改。

本 Skill 适用于能读写文件、执行本地命令、访问网络的电脑 Agent。仅允许文本对话、无法运行本地服务的环境不能代为启动用户电脑上的产品。
