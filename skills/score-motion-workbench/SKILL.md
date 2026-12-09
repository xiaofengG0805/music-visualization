---
name: score-motion-workbench
description: 安装、启动和使用音乐可视化，将 MusicXML 与可选 MIDI、MP3 制成小球随乐谱跳动的动画，并在本机录制视频。获取并校验最新正式版完整程序，无需 AI 重新编写产品。
metadata:
  version: "1.1.0"
---

# 音乐可视化 · music visualization

还原完整电脑工具，包括界面、谱面排版、双声部小球、微光效果、参数调节、项目保存和视频制作。[release.json](release.json) 固定官方仓库与正式版通道；每次 install / prepare / start 查询最新用户版，按 GitHub Release 的 SHA-256 与大小校验。首次联网下载约 49 MiB，另需运行环境（缺少兼容 Node.js 时）及 npm 依赖。无需 GitHub 登录、API Key 或小红书接口。

## 安装与启动

1. 确定用户可写的**独立安装目录**；优先用用户指定路径，否则用当前工作区下的 `score-motion-workbench-app`。不要安装进 Skill 目录，不覆盖已有工程。
2. 已有兼容 Node.js（22.12+ 的 22.x，或 24+）时运行：

   ```bash
   node "<SKILL_DIR>/scripts/workbench.mjs" start --dest "<安装目录>"
   ```

   没有兼容 Node.js 时，以下入口会下载经官方 SHA-256 校验的 Node.js 24 便携版，仅写用户缓存，不改系统 PATH、不需管理员权限。说明准备工作并遵守当前 Agent 的安装授权规则。

   macOS / Linux：

   ```bash
   bash "<SKILL_DIR>/scripts/bootstrap.sh" start --dest "<安装目录>"
   ```

   Windows（仅当前进程的脚本策略）：

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "<SKILL_DIR>\scripts\bootstrap.ps1" start --dest "<安装目录>"
   ```

3. 读取 `WORKBENCH_RESULT_JSON`。`status=ready` 才表示工作台实际响应；交付返回的 `url`、程序目录和启动入口。`status=installed` 仅表示程序已安装。保留启动进程/终端；停止时向本次进程发送 Ctrl+C，不终止其他服务。
4. 打开返回的本机地址。可用浏览器工具时检查主界面与示例导入；不能操作用户浏览器时明确界面检查未完成，不把安装成功当作全部功能已验证。

脚本核对 ZIP 的 SHA-256、安全解压并检查每个程序文件。同一正式版复用缓存；新版本安装到独立版本目录，保留旧版本和用户修改。检查最新版本失败时明确报错，不偷偷退回旧版；用户需要继续使用上次版本时加 `--offline`。`status` 只查看上次已安装版本，不触发更新。已安装旧 Skill 的用户需要替换一次 Skill，此后程序更新通常无需重新分发 Skill。

## 开始使用

只需说明：**上传 XML 即可生成动画和演奏声音；MP3 与 MIDI 可选 → 播放 → 调画面 → 录制。**

没有素材时用返回的 `examples` 目录中的 `practice.musicxml`，需要时再加 `practice.mid`。功能细节再读 [功能与运行说明](references/usage.md)，或安装包内的 `使用帮助/功能说明.md`。

## 维护与排查

- 只安装文件：把 `start` 换成 `install`，无需准备 npm 依赖。只准备环境：`prepare`；检查服务：`status`。命令使用同一 `--dest`。
- 默认端口 5173；旧版本仍占用时，请用户先关闭旧版本终端或改 `--port 5175`，不擅自停止其他进程。保留当前 URL，浏览器项目按端口隔离。
- 下载、环境准备、启动分别设有超时；权限、校验或网络失败后报告具体错误，不循环重试、不降低校验。
- 联网安装成功后，无网络时加 `--offline` 使用上次已校验的版本；也可配合 `--archive "<同版本ZIP>"`，本地包仍需通过已保存的 SHA-256。首次安装不能跳过版本检查或校验。
- 沙箱不能持续托管服务时，交付程序目录中的 Mac / Windows 启动器及实际路径，供用户接管。
- 普通视频依赖浏览器录制能力；透明 MOV 需 FFmpeg，HEVC 透明编码需相应 macOS 编码器。不要承诺所有系统均可导出相同格式，不擅自安装系统软件。
- 不上传用户乐谱、音频、工程和成品；不删减原程序的功能来替代启动排错。
