# 通过 Skill 使用乐谱可视化

[下载最新版 Skill ZIP](https://github.com/xiaofengG0805/music-visualization/releases/download/skill-latest/score-motion-workbench.skill.zip)。

1. 把 `score-motion-workbench.skill.zip` 交给电脑上的 AI Agent，说「帮我安装这个 Skill」。
2. 安装后说：**「使用 score-motion-workbench，帮我安装并启动乐谱可视化工作台。」**
3. 第一次保持联网，等待程序与依赖准备完成，打开返回的本机地址。
4. 上传 XML 即可生成演奏与动画；MIDI 和 MP3 可选。
5. 调整画面并录制。先用 1080p、30 fps 即可。

程序无需 GitHub 登录或 API Key。Skill 约几十 KB，首次另行下载约 49 MiB 的完整程序及依赖。每次联网启动查询最新正式版，同版本复用缓存，新版本单独安装，不覆盖已有修改。

## 手动安装位置

使用支持本地 Skill 的电脑 Agent。不能执行本地命令的纯聊天环境无法代为启动电脑程序。

| Agent | 安装方式 |
| --- | --- |
| Codex | 将解压后的 `score-motion-workbench` 文件夹放入 `~/.codex/skills/`，新建会话后调用 `$score-motion-workbench` |
| 其他支持 SKILL.md 的 Agent | 按其导入入口安装整个文件夹；不要只复制 SKILL.md，脚本和 release.json 都要保留 |

不能安装自定义 Skill 时，让具备文件和命令能力的 Agent 完整读取 [SKILL.md](https://github.com/xiaofengG0805/music-visualization/blob/main/skills/score-motion-workbench/SKILL.md)，下载该 Skill 文件夹后按其执行。

## 保留的功能

获取并校验最新正式版的完整程序，保留界面、乐谱排版、双声部小球、微光琴谱、颜色与镜头调节、工程示例库和视频制作。没有用 AI 根据描述重新生成简化产品。

浏览器、硬件和系统会影响录制能力：透明 MOV 仍需 FFmpeg；默认 HEVC 透明导出还需相应 macOS 编码支持。不能保证所有电脑导出同一格式。

## 旧 Skill 需要替换一次

旧的 1.0.0 Skill 固定下载历史程序，不能自动获得本次新逻辑。下载上方新版 Skill 并替换一次后，每次 install / prepare / start 查询最新通过检查的正式用户版；不追随尚未发布的 main 源码。以后正常发布程序更新，通常不必再次更换 Skill。

最新正式版已包含 XML 自动演奏、背景图片、角度和选色改进；操作方法见 [5 步上手](../使用说明.md) 和 [功能说明](../功能说明.md)。

网络检查失败会明确报错；需要继续使用上次成功安装的版本，可让 Agent 加 `--offline`，离线时不会声称已是最新。旧版本若仍在运行，请先关闭其启动终端，再启动新版，或选择其他端口；浏览器示例库按地址和端口区分。

GitHub 公共接口存在访问频率限制，遇到 HTTP 403 时可稍后再试，或明确使用离线模式。云端自动检查单独使用 GitHub 提供的只读凭据，普通用户不需要配置凭据。

## 维护

`release.json` 固定官方仓库、用户版文件名和最新正式版通道。程序版本、下载地址、大小与 SHA-256 来自 GitHub 最新正式 Release；下载后仍严格校验 ZIP 及程序清单，缺少校验信息则停止。新版本进入独立目录，旧目录不覆盖。

用户包由三系统自动检查通过后发布；Skill 也经过独立三系统安装启动检查后，更新上方稳定下载入口。Skill 自身脚本或协议发生变化时，仍可能需要替换 Skill。

构建 Skill：`npm run package:skill`。先安装解析出的正式版，再用 `WORKBENCH_TEST_RELEASE` 指向安装目录的 `selected-release.json`、`WORKBENCH_TEST_ARCHIVE` 指向对应 ZIP，运行 `npm run test:skill`。包输出到 `release/score-motion-workbench.skill.zip`。
