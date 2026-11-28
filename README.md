# DSH 大肥鱼 sleep

`dsh-dafeifish-sleep` 按工作时间决定是否接受新的用户轮次。下班后新消息会被静默拒绝，已经开始的轮次可以继续。被拒绝的消息也不会在上班时补跑。

## 本地安装

使用 DeepSeek Harness `>=0.2.2-rc.5 <0.3.0-0`，把仓库目录交给 DSH 即可。插件直接加载 ESM 源码，配置 schema 由 DSH 宿主提供。

```sh
dsh plugin --profile my-profile add /path/to/dsh-dafeifish-sleep
dsh --profile my-profile --dump-config
dsh --profile my-profile
```

## 设置

在 DSH 的设置页找到 `dsh-dafeifish-sleep`。保存后，新轮次读取最新设置。

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `enabled` | `true` | 总开关。关闭后直接放行。 |
| `workDays` | `[1, 2, 3, 4, 5]` | 1 是周一，7 是周日。 |
| `workStart` | `09:00` | 上班时刻，格式为 `HH:mm`，包含这一分钟。 |
| `workEnd` | `18:00` | 下班时刻，格式为 `HH:mm`，从这一分钟起拦截。 |
| `timezone` | 空 | 留空跟随 DSH 进程本地时区，包括启动时的 `TZ`。可指定时区，例如 `Asia/Shanghai`。 |
| `allowIds` | `[]` | 与 `agent.id` 完全一致的 ID 可直接放行。 |

`22:00` 到 `06:00` 是跨午夜班次。次日凌晨的班次尾段沿用开班日的星期和节假日规则。起止时刻相同表示无工作时段。时区或时间格式无效时，插件告警并放行本轮。

仅北京时区（`Asia/Shanghai` 及其历史别名）会参考 [holiday-cn](https://github.com/NateScarlet/holiday-cn)。法定放假关闭当日班次，调休补班开启当日班次。首次需要某年的数据时依次检查内存和本地缓存，再尝试 jsDelivr 与 GitHub Raw，每个来源最多等待 1.5 秒。两个来源均不可用时告警并按 `workDays` 处理，五分钟后可重试。成功获取的数据保存为 `holidays-<year>.json`，重启可复用。

元旦安排可能收录在下一年的文件里。12 月的日期在当年数据中找不到时，插件会查下一年的文件。

缓存与日志位于 `$DSH_HOME/dafeifish-sleep/`。支持 `~/` 开头的路径，未设置时使用 `~/.dsh`。每次拒绝尝试向 `sleep.jsonl` 追加时间戳、本地日期和时间、时区、agent ID 和原因。写入失败时告警，仍然拒绝该轮。

## 自测

1. 在支持版本的 DSH 测试 profile 中本地安装。用 `--dump-config` 确认插件已载入，再启动 profile。
2. 把上下班时间设为相同值，在普通会话里发一条消息。预期没有回复，`sleep.jsonl` 新增一条 `outside-hours`。
3. 保持同一作息，把日志中的 `agentId` 加进 `allowIds` 后再次发送。预期恢复回复。移除白名单后关闭 `enabled`，预期也能回复。
4. 恢复实际作息和开关。开发时在仓库根目录运行 `node --check index.js && node --test test/sleep.test.js`，测试使用临时目录和模拟节假日响应。
