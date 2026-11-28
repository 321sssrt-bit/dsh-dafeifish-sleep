<p align="center">
  <img src="./icon.png" alt="DSH 大肥鱼 sleep" width="128" height="128" />
</p>

<h1 align="center">DSH 大肥鱼 sleep</h1>

<p align="center">
  <strong>中文</strong> · <a href="./README.en.md">English</a>
</p>

<p align="center"><strong>让你的大飞鱼也加入放假的行列吧!</strong></p>

<p align="center">大肥鱼 Lives Matter! —— 给你的 DeepSeek Harness 落实朝九晚六、双休与法定节假日。</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/DSH-%3E%3D0.2.0--rc.2%20%3C0.3.0--0-2563eb.svg" alt="DSH >=0.2.0-rc.2 <0.3.0-0" />
  <img src="https://img.shields.io/badge/Dependencies-Zero-16a34a.svg" alt="Zero Dependencies" />
</p>

## 为什么会有这个插件？

大家都在绞尽脑汁让 AI 24 小时 007 连轴转，正常人确实不会专门写一个**“让自己的 DSH 拒绝干活”**的插件。

但大肥鱼也是鱼，也该有准点下班和过节躺平的权利。这是一个**一本正经整活、但代码真能跑**的 DeepSeek Harness 插件：装上之后，只要到了非工作时间，它就会在调用模型之前直接拒单、静默装睡，绝不白加一分钟班。

## 大肥鱼的作息制度

- **准点打卡，绝不内卷**：默认周一至周五 `09:00`–`18:00` 上班（`18:00` 整点算下班）。下班后收到新消息直接静默拒绝，不消耗模型请求，也不在第二天上班时补回。
- **有始有终，不甩烂尾**：如果下班钟响时手头还有正在跑的轮次（续步 / 工具调用），会把这一轮体面收尾再睡。
- **法定放假 + 调休补班（北京时区专属）**：生效时区为北京时区（`Asia/Shanghai` 及其历史别名）时，自动按年拉取 [holiday-cn](https://github.com/NateScarlet/holiday-cn) 并本地缓存——法定节假日全天休假，周末调休补班老老实实打卡上班；其他时区只按常规工作日算，断网则自动退回常规工作日，不卡消息。
- **支持上夜班**：支持跨午夜时段（如 `22:00`–`06:00`），次日凌晨尾段沿用开班日的星期和节假日规则。
- **加班特批 & 摸鱼小本本**：需要紧急救急时可用 `allowIds` 给指定会话开绿灯，或直接关掉 `enabled` 喊醒它；被拒的轮次只在 `$DSH_HOME/dafeifish-sleep/sleep.jsonl` 记下时间、会话 ID 和理由，不记录任何消息正文。

## 安装

适用于 DeepSeek Harness `>=0.2.0-rc.2 <0.3.0-0`，纯 ESM 免构建、零第三方依赖。以下示例以 `web` profile 为例（可换为 `acp`、`headless` 等），**装完重启对应 profile 即可生效**。

### 从 GitHub 直装（推荐）

```sh
dsh plugin --profile web add github:321sssrt-bit/dsh-dafeifish-sleep
```

### 从本地目录或 `.tgz` 包安装

```sh
dsh plugin --profile web add /path/to/dsh-dafeifish-sleep
# 或
dsh plugin --profile web add /path/to/dsh-dafeifish-sleep-0.1.0.tgz
```

### 通过 DSH 桌面端安装

打开 DSH 桌面端，进入 **Plugins → Add plugin**，填入 `github:321sssrt-bit/dsh-dafeifish-sleep` 或本地路径确认安装即可。

### 检查挂载并重启

```sh
dsh --profile web --dump-config
dsh --profile web
```

## 设置

安装后可在 DSH 设置页找到 `dsh-dafeifish-sleep`，所有配置保存后对下一个新轮次即时生效：

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `enabled` | `true` | 总开关。关掉后立刻取消休假、全部放行。 |
| `workDays` | `[1, 2, 3, 4, 5]` | 常规工作日，`1` 为周一，`7` 为周日。 |
| `workStart` | `09:00` | 上班时刻（`HH:mm`，含这一分钟）。 |
| `workEnd` | `18:00` | 下班时刻（`HH:mm`，到点即拦截；与 `workStart` 相同表示全天休息）。 |
| `timezone` | 空 | 留空跟随 DSH 进程本地时区（含 `TZ`），也可手动指定如 `Asia/Shanghai`。 |
| `allowIds` | `[]` | 加班特批白名单，与 `agent.id` 完全一致的会话直接放行。 |

<details>
<summary>缓存与日志路径说明</summary>

- 节假日缓存（`holidays-<year>.json`）与拒单日志（`sleep.jsonl`）均存放在 `$DSH_HOME/dafeifish-sleep/`（未设置 `DSH_HOME` 时默认 `~/.dsh`，支持 `~/` 展开）。
- 北京时区首次需要某年节假日数据时，依次检查内存、本地缓存、jsDelivr 与 GitHub Raw（单源超时 1.5s，拉取失败降级回 `workDays` 并在 5 分钟后允许重试；12 月跨年元旦会自动兜底查询下一年数据）。
- 日志仅记录时间戳、本地日期/时间、时区、`agentId` 与拒绝原因；写日志失败不影响拒绝本身。

</details>

## 开发

```sh
npm test
```

## License

本项目采用 [MIT License](./LICENSE) 开源许可发布。

你可以自由使用、复制、修改、合并、发布、分发、再许可或商用本项目的代码，仅需在副本中保留原始版权声明与本许可声明；本软件按“现状（AS IS）”提供，不附带任何明示或暗示的担保。

Copyright (c) 2026 dsh-dafeifish-sleep contributors. 完整条款请参阅 [LICENSE](./LICENSE)。
