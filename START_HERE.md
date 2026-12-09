# 音乐可视化 · 下载后怎么用

**开始使用：先看 [5 步上手](使用说明.md)。功能调节见 [功能说明](功能说明.md)。** 本页介绍启动方法与故障处理。

1. 从 [GitHub 下载页](https://github.com/xiaofengG0805/music-visualization/releases/latest) 下载 **score-motion-workbench.zip**，完整解压。不要在压缩包里直接打开。
2. **Mac：双击 `01_启动_Mac.command`。Windows：双击 `02_启动_Windows.cmd`。** 若从 Code → Download ZIP 下载源码，使用 `Start-Mac.command` / `Start-Windows.cmd`。
3. 首次启动保持联网。启动器会自动准备运行环境、安装依赖，然后打开浏览器。通常等待几分钟，取决于网络速度。
4. 看到工作台后，把 XML 乐谱拖进预览区域即可生成演奏；MIDI 和 MP3 都可选。

不需要安装 Codex、Python 或 Git，不需要 API Key，也不需要管理员权限。运行环境保存在本项目的 `.runtime` 文件夹，依赖保存在 `node_modules`。后续启动会复用这些文件；更新项目或更换 Node.js 大版本时会重新安装依赖。

**试用素材：** 用户包打开「示例素材」，选择 `practice.musicxml` 即可；源码中的路径为 `examples/practice.musicxml`。需要时再添加配套 MIDI。

启动后请保留终端窗口；关闭该窗口或按 Ctrl+C 即停止服务。浏览器没有自动打开时，手动访问 <http://127.0.0.1:5173/>。

## 系统要求

- Mac：支持 Node.js 24 的 macOS，Intel / Apple 芯片均可。
- Windows：支持 Node.js 24 的 64 位 Windows，x64 / ARM64 均可。
- 建议使用新版 Chrome。4K / 高帧率录制需要较好的电脑性能。
- Linux：在项目目录运行 `bash scripts/bootstrap.sh`。

## 常见问题

**Mac 提示无法打开或没有权限？**

先尝试右键启动器 → 打开。系统若仍阻止，请按 macOS 提示在「系统设置 → 隐私与安全性」允许本次打开。也可以在终端输入 `bash `（最后留一个空格），把用户包里的 `app/scripts/bootstrap.sh` 拖进终端，再按回车。不要关闭系统整体安全保护。

**首次启动下载失败？**

启动器需要访问 `nodejs.org` 和 npm 依赖下载地址。检查网络或代理后，再次双击即可重试。也可先从 <https://nodejs.org/> 安装 Node.js 24，再双击启动器。

**Windows 被组织策略禁止执行 PowerShell？**

安装 Node.js 24，在 `app` 文件夹打开终端运行 `npm start`。受管理的电脑需遵守所在组织的策略。

**5173 端口被占用？**

同一目录的双击启动服务已运行时，会直接打开已有页面。其他程序占用时会报错，不会强行关闭该程序。先关闭原工作台；或在终端运行 `npm start -- --port 5175`，使用另一地址。不同端口下的浏览器示例库不共用。

**想导出透明 MOV？**

普通预览和普通视频录制不需要 FFmpeg。透明 MOV 需要额外安装 FFmpeg 和 ffprobe，并让它们可以从终端运行；安装后重启工作台。Mac 已安装 Homebrew 时可执行 `brew install ffmpeg`。Windows 安装含 `libvpx-vp9` 解码器、`prores_ks` 编码器的 FFmpeg，并将其 `bin` 目录加入 PATH。

默认 HEVC 透明 MOV 需要 macOS 的 HEVC with Alpha 支持。Windows / Linux 请在「画面 → 无背景 → 透明视频格式」中选择 **ProRes 4444**，文件体积会更大。具体要求见 [功能说明](功能说明.md#2-录制与导出细节)。

**更新之后素材还在吗？**

浏览器示例库保存在当前电脑、当前浏览器和当前地址下，不会跟随 GitHub 下载。更新前请保留原始素材和已保存的视频，示例库不等于文件备份。新 ZIP 解压后重新双击即可；不要复制其他电脑的 `node_modules` 或 `.runtime`。

**别人打不开 GitHub 链接？**

私有仓库需要仓库所有者授予访问权限。普通分享链接不授予下载权限。
