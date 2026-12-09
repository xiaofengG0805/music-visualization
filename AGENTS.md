# 项目说明

本工具的统一显示名称是「音乐可视化」，英文为小写「music visualization」。维护工具时，应保留用户已有的素材、工程与未提交修改。

## 使用说明的写法

- `使用说明.md` 只保留开始使用的必要步骤，采用短句、简短列表；准备文件以 XML、MIDI、MP3 为例。
- 可选格式、参数解释与细节功能放在 `功能说明.md`，启动故障处理放在 `START_HERE.md`，不要堆进入门步骤。

## 用户版压缩包

- 用户版通过 `npm run package` 生成，首页只放两个启动器、一份简短说明，以及 `app`、`示例素材`、`使用帮助` 三个目录。
- 用户入口的模板在 `distribution/`；程序代码收在用户包的 `app/`，开发源码保留原有结构，供现有本机启动器继续使用。
- 修改启动入口或打包方式后，验证重新解压的用户包，检查启动器、资源路径、示例和说明链接，再发布用户版。不得打入 `node_modules`、`.runtime`、私有配置或本地曲目目录。

## 目录归类

- 主项目目录与根目录的 `启动音符动画.command` 保持稳定，桌面启动器依赖此路径。
- 早期方案和设计放 `docs/development/plans/`、`docs/development/specs/`；维护用 command 放 `scripts/maintenance/`，脚本自身需正确定位项目根目录。
- 可分享的 Skill ZIP 放根目录，文件名为 `music-visualization.skill.zip`，构建输出放 `release/`；二者不重复提交二进制，Skill 源文件仍由 `skills/score-motion-workbench/` 维护。
- 历史记录、旧启动器路径、Skill 技术标识与旧下载包内部目录按兼容用途保留，不能为了替换显示名称破坏已分发 Skill 的下载与校验协议。
- 一次性测试使用系统临时目录并清理。旧测试副本可移到外层 `归档/开发测试/`，不得覆盖用户素材或正在运行的目录；保留移动清单。

## 持续维护更新记录

- 开始修改前，先读根目录 `更新记录.md`，需要细节时读 `docs/change-history.json`。
- `docs/change-history.json` 是详细记录的唯一来源，供机器读取；`更新记录.md` 是自动生成的人读版本，禁止手工编辑。
- 每批修改在 JSON 的 `entries` 最前面增加记录：唯一 `id`、北京时间 `date`、`title`、一条 `summary`，以及实际改动 `changes`、验证 `verification`、限制 `limitations`；手写记录使用 `source: "manual"`，可附 `files` 与真实提交或报告链接 `references`。
- `summary` 必须用日常语言一句话讲清变化，优先控制在 35 字左右，不列技术实现、测试数字或过程；细节都放详细版。不同修改可拆成不同记录。
- 历史条目的 `details_markdown` 是迁移时完整保留的原文，不删减、不把旧状态改写成当前状态；早期记录的缺漏继续注明，不能猜日期或编造验证。
- 写完详细版执行 `npm run changelog:update`，提交或上传前执行 `npm run changelog:check`；代码、两份记录在同一批提交。
- 本地 `npm install` 会在有 Git 的工作区安装 `.githooks`；已有自定义钩子不覆盖。可手动运行 `npm run changelog:install`。提交钩子只补充本次已暂存文件的记录并暂存两份日志，不替用户暂存其他文件；推送钩子检查待推送提交是否带有对应记录，不一致时阻止推送。
- 未手写说明时，提交钩子只自动记录日期、路径、文件版本、权限等可验证事实，精简版使用中性的一句话；不自动声称修复或测试通过。
- GitHub 接口写入绕过本地钩子，因此每次接口同步必须先从已核对的远程基准生成上传清单（每项包含 `path`、`mode`、`local_sha`，删除文件用空 SHA），执行 `node scripts/changelog.mjs prepare --manifest <清单路径> --summary "一句话变化"`，重新生成上传清单，再执行 `node scripts/changelog.mjs check --manifest <清单路径>`；通过后才能创建提交或更新远程分支。不能仅以钩子已安装为由跳过此步骤。
- GitHub 自动检查对提交范围再次核对记录；它是上传后的补充校验，不能替代上传前更新。
- 修改记录本身只写一批记录，不递归生成额外条目；未验证事项必须明确写在限制里。
