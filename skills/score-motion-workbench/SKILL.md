---
name: score-motion-workbench
description: 安装、启动和使用乐谱可视化工作台，将 MusicXML、MIDI 与可选 MP3 制成小球随乐谱跳动的动画，并在本机录制视频。通过校验固定版本的完整程序还原工具，无需 AI 重新编写产品。
metadata:
  version: "1.0.0"
---

# 乐谱可视化工作台

还原完整电脑工具，包括原有界面、谱面排版、双声部小球、微光效果、参数调节、项目保存和视频制作。程序版本与 SHA-256 在 [release.json](release.json) 中固定。首次联网下载约 48.4 MiB，另需运行环境（缺少兼容 Node.js 时）及 npm 依赖。无需 GitHub 登录、API Key 或小红书接口。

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

脚本核对 ZIP 的 SHA-256、安全解压并检查每个程序文件。后续复用同一版本，文件被修改时报错，不覆盖用户修改。不追随 `latest`。更新版本由维护者重新验证并发布新版 Skill。

## 开始使用

只需说明：**准备同一版本的 XML、MIDI、MP3 → 导入 → 生成并播放 → 调画面 → 录制。MP3 可选。**

没有素材时用返回的 `examples` 目录中的 `practice.musicxml` 和 `practice.mid`。功能细节再读 [功能与运行说明](references/usage.md)，或安装包内的 `使用帮助/功能说明.md`。

## 维护与排查

- 只安装文件：把 `start` 换成 `install`，无需准备 npm 依赖。只准备环境：`prepare`；检查服务：`status`。命令使用同一 `--dest`。
- 默认端口 5173；被占用时改 `--port 5175`，不停止其他应用。保留当前 URL，浏览器项目按端口隔离。
- 下载、环境准备、启动分别设有超时；权限、校验或网络失败后报告具体错误，不循环重试、不降低校验。
- 无网络时用已缓存的校验包，或 `install --dest "<目录>" --archive "<同版本ZIP>"`。本地包也必须通过固定 SHA-256。
- 沙箱不能持续托管服务时，交付程序目录中的 Mac / Windows 启动器及实际路径，供用户接管。
- 普通视频依赖浏览器录制能力；透明 MOV 需 FFmpeg，HEVC 透明编码需相应 macOS 编码器。不要承诺所有系统均可导出相同格式，不擅自安装系统软件。
- 不上传用户乐谱、音频、工程和成品；不删减原程序的功能来替代启动排错。
