# 通过 Skill 使用乐谱可视化

[下载 Skill ZIP](https://github.com/xiaofengG0805/music-visualization/releases/download/skill-v1.0.0-7223f862/score-motion-workbench.skill.zip)（约 18 KB）。

1. 把 `score-motion-workbench.skill.zip` 交给电脑上的 AI Agent，说「帮我安装这个 Skill」。
2. 安装后说：**「使用 score-motion-workbench，帮我安装并启动乐谱可视化工作台。」**
3. 第一次保持联网，等待程序与依赖准备完成，打开返回的本机地址。
4. 当前下载链接中的 Skill 固定使用历史版本，需要同一版本的 XML 和 MIDI；MP3 可选。导入后生成和播放。
5. 调整画面并录制。先用 1080p、30 fps 即可。

程序无需 GitHub 登录或 API Key。Skill 约几十 KB，首次另行下载约 48.4 MiB 的完整程序及依赖。后续复用已安装版本。

## 手动安装位置

使用支持本地 Skill 的电脑 Agent。不能执行本地命令的纯聊天环境无法代为启动电脑程序。

| Agent | 安装方式 |
| --- | --- |
| Codex | 将解压后的 `score-motion-workbench` 文件夹放入 `~/.codex/skills/`，新建会话后调用 `$score-motion-workbench` |
| 其他支持 SKILL.md 的 Agent | 按其导入入口安装整个文件夹；不要只复制 SKILL.md，脚本和 release.json 都要保留 |

不能安装自定义 Skill 时，让具备文件和命令能力的 Agent 完整读取 [SKILL.md](https://github.com/xiaofengG0805/music-visualization/blob/main/skills/score-motion-workbench/SKILL.md)，下载该 Skill 文件夹后按其执行。

## 保留的功能

使用固定版本的完整源程序，保留原来的界面、乐谱排版、双声部小球、微光琴谱、颜色与镜头调节、工程示例库和视频制作。没有用 AI 根据描述重新生成简化产品。

浏览器、硬件和系统会影响录制能力：透明 MOV 仍需 FFmpeg；默认 HEVC 透明导出还需相应 macOS 编码支持。不能保证所有电脑导出同一格式。

## 当前源码与固定版本的区别

仓库当前源码支持只上传 XML 自动演奏，并增加背景图片、角度与选色界面改进；使用方法见 [5 步上手](../使用说明.md) 和 [功能说明](../功能说明.md)。上述 Skill 下载链接及 release.json 仍固定历史版本，本次同步源码不会自动升级已安装的 Skill。需要这些新功能时，请下载自动验证后发布的最新用户版 ZIP，或运行 main 源码。

## 维护

Skill 只读取 `release.json` 中的固定版本及 SHA-256，不自动追随最新发布。更新主工具不会悄悄改变已分享的 Skill；需要更新 Skill 的下载配置并重新验证、打包。

构建 Skill：`npm run package:skill`。验证脚本：`npm run test:skill`，需先准备固定版本 ZIP 并通过 `WORKBENCH_TEST_ARCHIVE` 指定路径。包输出到 `release/score-motion-workbench.skill.zip`。
