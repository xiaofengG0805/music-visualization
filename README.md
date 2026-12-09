# 音乐可视化 · music visualization

将 MusicXML / MXL 乐谱导入浏览器，自动生成演奏声音和五线谱小球动画，并录制带声音的视频。可选添加 MP3 或已有 MIDI。

**第一次使用？看 [5 步上手](使用说明.md)。想调画面、小球和镜头，再看 [功能说明](功能说明.md)。**

**查看 [一句话更新记录](更新记录.md)；完整改动和验证保存在 [详细记录](docs/change-history.json)。**

## 用户版下载

本页介绍当前源码。用户版 ZIP 通过三系统自动验证后发布；新版 Skill 每次启动获取最新正式版，旧 Skill 需要替换一次，详见 [Skill 使用说明](docs/Skill使用说明.md)。

**想通过 AI 一句话安装？[下载音乐可视化 Skill ZIP](https://github.com/xiaofengG0805/music-visualization/releases/download/skill-latest/score-motion-workbench.skill.zip)，详见 [Skill 使用说明](docs/Skill使用说明.md)。** Skill 自动获取并校验最新通过检查的正式版完整工具，准备环境后在本机启动；无需 GitHub 登录。

**[下载整理好的用户版 ZIP](https://github.com/xiaofengG0805/music-visualization/releases/latest/download/score-motion-workbench.zip)** · [GitHub 下载页](https://github.com/xiaofengG0805/music-visualization/releases/latest)

解压后，首页只有两个启动文件、一份简短说明和三个分类文件夹：

| 内容 | 用途 |
| --- | --- |
| `01_启动_Mac.command` | Mac 双击启动 |
| `02_启动_Windows.cmd` | Windows 双击启动 |
| `03_先看这里.txt` | 5 步上手 |
| `示例素材/` | 可以直接试用的曲谱与 MIDI |
| `使用帮助/` | 功能说明、启动问题、更新记录 |
| `app/` | 运行所需的程序文件 |

请保留整个文件夹，首次联网等待自动准备环境。用户版在 Mac、Windows、Linux 检查通过后发布；Linux 可在 `app` 目录运行 `bash scripts/bootstrap.sh`。

## 主要功能

- 支持 MusicXML、XML、MXL，可拖到预览区域自动生成演奏与动画；MP3 和 MIDI 自动分类，均为可选。
- 按声部分配颜色，提供小球跳跃、轨迹、粒子与跟随运镜设置。
- 支持传统单向排列和蛇形折返排列。
- 中文歌词统一字号、增加字间和双行歌词的留白，并居中对齐对应音符；可视化中隐藏歌词辅助延长线，保留音符连线和原有声音。
- 提供原版画面、微光琴谱、绿幕、无背景四种画面分类。
- 微光琴谱沿用玻璃光球与星尘轨迹；小球大小可在 50%–170% 间调节，每个声部可通过色环或精细选色面板独立设置颜色，并可调节虚化、光晕、光强和弹跳力度。长音沿轨迹缓慢飞向下一个落点，连续短音之间不停留，触地不增加回弹。
- 默认以 4K（3840 × 2160）生成、预览和录制，也可选择 1080p 或随窗口。4K 和 1080p 均为横屏 16:9。
- 提供 30 / 60 / 120 fps 录制目标；实际帧率取决于浏览器与设备性能。
- 可使用 MIDI 音源播放，或上传 MP3 / WAV 等演奏音频替换声音。
- 支持将当前作品和设置保存到浏览器示例库，以及导入已有工程 JSON。
- 音乐可视化界面支持浅色、深色和全屏预览。
- 微光琴谱支持上传背景图片、调节谱纸颜色、俯视角度及画面旋转；图片与设置可随示例保存。

## 下载即用（推荐）

推荐下载上方「用户版 ZIP」，完整解压后：

| 系统 | 启动方式 |
| --- | --- |
| macOS | 双击 `01_启动_Mac.command` |
| Windows | 双击 `02_启动_Windows.cmd` |
| Linux | 在 `app` 目录运行 `bash scripts/bootstrap.sh` |

首次启动需要联网，启动器会自动准备 Node.js 24 便携环境（已有兼容版本时直接使用）、安装依赖并打开浏览器。无需 Codex、Git、Python、API Key 或管理员权限。后续启动复用已安装的环境。请保留启动窗口，关闭窗口或按 Ctrl+C 停止服务。

完整的新手说明和故障处理见 **[START_HERE.md](START_HERE.md)**。本仓库现已公开，下载无需登录 GitHub。

## 开发者启动

开发源码可通过 **Code → Download ZIP** 获取；源码中的启动器为 `Start-Mac.command` / `Start-Windows.cmd`，或使用以下命令。用户版的开发命令需在 `app` 目录执行。

已有 Node.js 24（或 22.12+）时，在包含 `package.json` 的项目目录运行：

```bash
npm start
```

`npm start` 会检查并自动安装依赖，更新依赖后也会重新安装。仅准备环境可运行 `npm run setup`；不自动打开浏览器可运行 `npm start -- --no-open`。开发时也可以手动运行 `npm ci`、`npm run dev`。

默认地址为 <http://127.0.0.1:5173/>，仅本机可访问。端口被其他应用占用时不会强制关闭该应用；可先退出原服务，或使用 `npm start -- --port 5175`。

原有 `启动音符动画.command` / `桌面启动工作台.command` 入口继续保留，兼容本机已有桌面快捷方式。旧目录迁移和检查后重启脚本统一放在 `scripts/maintenance/`，普通下载用户无需运行。

## 项目目录怎么找

| 内容 | 位置 |
| --- | --- |
| 可直接分享的新版 Skill | 根目录的 `music-visualization.skill.zip`，本地保留，不重复提交二进制 |
| Skill 源文件 | `skills/score-motion-workbench/` |
| 程序源码与素材 | `src/`、`public/`、`examples/` |
| 新手与功能说明 | 根目录的使用说明、功能说明与 START_HERE |
| 详细记录、回归报告与设计资料 | `docs/`；早期设计和实现计划见 [开发资料](docs/development/README.md) |
| 程序脚本与维护工具 | `scripts/`、`scripts/maintenance/` |
| 自动生成的发布包 | `release/` |

本机旧下载测试和开发试验资料放到外层 `归档/`，主项目位置保持不变。新增 Skill 安装保护测试使用系统临时目录并在结束后清理；当前可复用的安装检查环境仍在 `.analysis/skill-ci-install/`。

## 操作方式

1. 把乐谱拖进中间预览区，或从右侧「导入」选择文件。只需乐谱即可演奏，可选上传演奏音频或已有 MIDI。
2. 生成动画后，展开右侧「画面」，选择背景与曲谱排列方式。
3. 在底部选择清晰度、录制目标帧率，并播放预览。
4. 调整声部颜色、小球动作与运镜。空格播放或暂停；放大模式下按 Esc 返回。
5. 点击「开始录制」，结束后保存文件。录制会从头按正常速度播放。

`examples/practice.musicxml` 和 `examples/practice.mid` 是配套的短测试乐谱，可以用于首次试用；也提供压缩的 `practice.mxl`。

## 透明图层和视频格式

| 背景 | 输出 |
| --- | --- |
| 原版 / 微光琴谱 / 绿幕 | 优先 MP4，浏览器不支持时使用 WebM |
| 无背景 | 默认 HEVC 透明 MOV（小体积）；可选 ProRes 4444；可另存透明 PNG |

「无背景」会一起去掉舞台背景和谱纸底色，保留谱线、音符、小球及动画效果。棋盘格只是透明区域的预览提示，不会写入导出文件。可选择黑色谱线（叠加浅色背景）或白色谱线（叠加深色背景），五线谱与音符始终与小球一起保留。

透明录制结束后，工作台在本机自动转换并下载 MOV，保留原分辨率、目标帧率、五线谱、小球动画、声音及透明通道。转换期间请保持工作台开启，可取消转换。

- **HEVC 透明 MOV（默认）**：采用用户已验证可在剪映使用的 HEVC with Alpha，透明通道质量 0.75。4K/30fps 的主画面目标码率20Mbps，随目标帧率等比例增加；音频为192kbps AAC。3秒4K/30fps同源短片实测约17MB，原ProRes约307MB；整首体积取决于内容、时长及帧率，不保证固定缩小比例。这个格式目前要求 macOS 的 HEVC with Alpha 编码支持，不是普通 HEVC。
- **ProRes 4444（备选）**：保留用户已验证的透明编辑格式；文件体积较大。可用时自动采用 Apple 加速，并先实际测试透明通道；加速失败时仅在ProRes模式下退回软件编码。

在「画面 → 无背景 → 透明视频格式」切换。HEVC不可用或转换失败时不会自动改存体积巨大的ProRes，需用户明确选择备选。

透明 MOV 需要：

- 支持 VP9 录制的浏览器（建议较新的 Chrome）；浏览器录制只作中间数据，不作为正常最终下载格式。
- 本机安装 FFmpeg，包含 `libvpx-vp9` 解码器、`prores_ks` 编码器，以及用于HEVC透明导出的 `hevc_videotoolbox`。macOS 可运行 `brew install ffmpeg`；安装后重新启动工作台。也可通过 `FFMPEG_PATH` 指定可执行文件位置。
- 通过 `npm run dev` 或 `npm run preview` 启动本地服务。单纯将 `dist/` 上传到静态托管平台，不包含此转换服务。

录制前会检查本机转换服务；转换使用系统临时目录，完成下载后约 90 秒清理，未下载任务最多保留 1 小时。单次中间录制数据上限 8 GB，同时最多转换两份视频。所有转换请求仅允许本机来源，不会向外部服务器上传视频。如果转换失败，工作台会明确报错并下载命名为「原始录制备份」的 WebM，避免整次录制丢失；它不是正常 MOV 导出的替代结果。

## 数据与资源

曲谱解析、音符映射和音频处理在浏览器内完成。界面字体可能从 Google Fonts 请求，用户选择的乐谱、MIDI、音频不会因此被上传。

示例库使用 IndexedDB，只保存在当前浏览器、当前站点下；不跨设备同步。工程、素材和录制成品需要另行备份，上传代码不会同步这些浏览器数据。

仓库包含运行必需的背景图片和本地采样音源。音源说明及许可位于 `public/soundfonts/`。原有舒伯特测试素材来源说明见 `public/examples/real-project/SOURCES.md`，不作为默认载入曲目。第三方依赖和资源各自适用其许可；此整理没有为整个项目新增开源授权。

## 构建与测试

```bash
npm run build
npm test -- --run
npm run preview
```

制作同样的用户版压缩包：`npm run package`，输出到 `release/score-motion-workbench.zip`。`node scripts/test-package.mjs` 会解压并验证用户版的文件、启动和播放流程。

生产构建输出在 `dist/`。网页需要通过本地服务打开，不能直接双击 `index.html`。

复杂复调、装饰音或与 MIDI 不一致的乐谱可能需要人工检查音符对应关系。录制采用浏览器 MediaRecorder 实时采集，4K / 高帧率对设备负载较高。

## 动效演示

以下为项目早期演示，界面布局以当前版本为准。

![乐谱跳动动画演示](docs/images/motion-demo.gif)

---

## 💖 特别鸣谢 / 致谢 (Special Thanks)

感谢在 AI 落地实践与认知逻辑探索中给予深刻启发与支持的创作者：

- **言说新事（学习听子）**
  - **抖音号**：`37839680559`
  - **领域标签**：`/AI探索` · `/为分享发` · `言说新事`
  - **创作者寄语**：
    > *“互联网大厂 10 多年的运营老人，也同为 AI 时代的新人～  
    > 不喜欢酷炫但浮躁的内容，想把重要的底层逻辑用不枯燥的方式分享给你～”*
  - **致谢寄语**：
    感谢其在 AI 实践、Claude Code / Codex 记忆流机制与认知架构上的真诚拆解与深度内容分享，为本项目的工具链探索与逻辑打磨提供了极具价值的思考启发！

## 改动记录维护

详细版以 `docs/change-history.json` 为准；运行 `npm run changelog:update` 自动生成每项一句话的 `更新记录.md`。安装依赖时自动启用本仓库 Git 钩子，也可运行 `npm run changelog:install`。提交时自动补齐文件记录，推送前再次检查；不会替你提交其他未暂存文件，也不会自动声称测试通过。手写清楚变化和验证后再提交，读起来会更准确。

GitHub 接口同步也须先执行上传清单的 `prepare` / `check`，具体约定见 [AGENTS.md](AGENTS.md)。手动使用 `--no-verify`、停用钩子或直接在网页修改，会绕过本地保护；GitHub 检查会在上传后再次校验记录。
