# DSH 大肥鱼 sleep

这个插件的显示名称是「DSH 大肥鱼 sleep」，包名是 `dsh-dafeifish-sleep`。把它装进 DeepSeek Harness（下面简称 DSH）的某个 profile 之后，机器人会按服务器所在时区的工作时间决定要不要回答。默认是周一到周五的 09:00 到 18:00。09:00 整点算已经上班，18:00 整点算已经下班。周末全天不回复。你自己写进节假日列表的日期，在插件时区里也是全天不回复。

非工作时间里，新发来的普通消息会被静默拒绝。DSH 不会为这条消息调用模型，也不会自动回一句「我睡了」，上班以后也不会把夜里的消息再补发给模型。被拦住的会话编号和标识会追加到本机睡眠日志里，方便你白天查看。已经开始、正在调用工具的那一轮会继续做完，不会因为刚好跨过下班点被掐断。

本插件直接在 DSH 进程里按工作时间拦住回复。名字很接近的仓库 `dsh-dafeiyu-sleep` 是另一件事，它是 AstrBot「大肥鱼睡觉」插件的设置面板，自己并不拦截 DSH 里的回复。请不要把两个包名搞混，也不要到 AstrBot 里找本插件的开关。

## 安装

你需要先装好 DSH，并且已经有一个能启动的 profile。本仓库保持私有，没有发布到 npm。请把仓库放到你自己的机器上，用本地目录安装。目录里已经带有可以直接加载的 `lib/index.js`，所以不需要先执行 `npm install`，也不需要给 git 的 `prepare` 构建脚本授权。

把下面命令里的 profile 名和目录换成你自己的：

```sh
dsh plugin --profile <你的 profile 名> add /path/to/dsh-dafeifish-sleep
dsh --profile <你的 profile 名> --dump-config
```

`--dump-config` 的输出里应该出现一层 `# == dsh-dafeifish-sleep`。看到这一层之后，重新启动这个 profile：

```sh
dsh --profile <你的 profile 名>
```

如果你在这个仓库目录里为了跑测试执行过 `npm install`，安装到 DSH 之前请先删掉仓库里的 `node_modules`。留下来的话，插件可能会用到和 DSH 宿主不是同一份的库。

也可以先在仓库目录执行 `npm pack`，再把生成的 tarball 交给 `dsh plugin add`。这条路同样不需要构建授权。

这个包声明的 DSH 版本范围是 `>=0.2.2-rc.5 <0.3.0-0`。实现时用 Node.js 24.22.3 实际执行 `dsh --version`，结果是 `0.2.2-rc.5`。更早的 0.2.2 预发布版不会被这个范围放行。

## 配置

装好以后，打开 DSH 自动生成的插件设置页，找到编号是 `dsh-dafeifish-sleep` 的那一项。下面这些字段都标成了即时字段，改完保存就会在下一轮生效，不必为了改上下班时间去手写整份 YAML，也不必为了改这些字段而重启。

| 字段 | 默认 | 做什么 |
| --- | --- | --- |
| `enabled` | 开 | 总开关。关掉之后，插件完全不再拦截。 |
| `timezone` | 空 | IANA 时区，例如 `Asia/Shanghai`。留空时按下面的顺序自动判断。 |
| `workDays` | 1 到 5 | 工作日。1 是星期一，7 是星期日。 |
| `workStart` | `09:00` | 从这个时刻开始算上班，必须写成 `HH:mm`。 |
| `workEnd` | `18:00` | 从这个时刻整点开始算下班，必须写成 `HH:mm`。 |
| `holidays` | 空 | 休息日，每项都是 `YYYY-MM-DD`。这一天全天不回复。 |
| `allowIds` | 空 | 白名单。会话编号或睡眠日志里的标识，必须完全一致才放行。 |
| `forceState` | `auto` | `auto` 按作息表。`force-awake` 强制醒着。`force-sleep` 强制睡着。 |

时区的判断顺序是固定的。配置里的 `timezone` 如果写了非空字符串，就用它。否则看进程的环境变量 `TZ`，但只接受真正的 IANA 名称，`UTC+9` 这种只有偏移的写法会跳过。再不行，就用操作系统给出的 IANA 时区，也就是这台服务器自己的时区。三步都得不到有效时区时，插件会在加载时失败，不会悄悄改用协调世界时。代码里没有写死 `Asia/Tokyo`。

`workStart` 比 `workEnd` 早时，工作时段是同一天里的左闭右开区间。`workStart` 比 `workEnd` 晚时，工作时段跨过午夜，例如 22:00 到次日 06:00。跨过午夜之后的那段清晨，算前一天开始的班；如果当天本身写在节假日里，当天仍然全天不回复。两个时刻写成一样时，没有有效的工作时段，整天都不回复。

第一版没有内置中国或日本的法定节假日。需要休息的日期，请自己写进 `holidays`。

白名单在 `forceState` 为 `auto` 并且当前是非工作时间时生效。命中会话编号，或命中睡眠日志里列出的任一标识，这一轮就会放行。`force-awake` 会让所有会话都回复。`force-sleep` 会拒绝新的一轮，包括已经写在白名单里的会话，这个开关是用来临时强制睡着或做测试的。本机 DSH 窗口没有特权。本地输入的来源常常只有 `{ kind: 'user' }`，如果你希望自己下班后还能对话，请把该会话编号写进 `allowIds`，不要假设本机窗口永远放行。把标识 `user` 放进白名单会放行所有来源种类是 `user` 的消息，范围比较大，一般应该填会话编号。

如果你要在 profile 自己的 `cordis.patch.yml` 里覆盖配置，请按编号 `dsh-dafeifish-sleep` 重写整段 `config`。DSH 的 patch 不会把 `config` 做深度合并，漏写的字段会丢掉。这个文件通常在 `~/.dsh/profiles/<你的 profile 名>/cordis.patch.yml`。如果设置了环境变量 `DSH_HOME`，就把 `~/.dsh` 换成那个目录。

```yaml
- id: dsh-dafeifish-sleep
  config:
    enabled: true
    timezone: Asia/Shanghai
    workDays: [1, 2, 3, 4, 5]
    workStart: "09:00"
    workEnd: "18:00"
    holidays:
      - "2026-01-01"
    allowIds:
      - "这里粘贴会话编号"
    forceState: auto
```

填错时区、时刻、星期或日期时，插件会在加载时失败，并给出可读的错误，不会带着错误的作息继续跑。

## 睡眠日志

每次因为非工作时间拒绝新的一轮，插件都会尝试在本机追加一行记录。目录是 `$DSH_HOME/dafeifish-sleep/`，没有设置 `DSH_HOME` 时就是 `~/.dsh/dafeifish-sleep/sleep.jsonl`。每一行至少有带时区的时间、解析出来的时区名、当时为什么算非工作时间、会话编号，以及收集到的标识列表。消息正文默认不记录。写日志失败不会让 DSH 进程退出，这一轮仍然会被拒绝。

## 自己测一遍

下面的步骤不需要修改电脑的系统时间。测完请把开关和作息改回你真正想用的值。

1. 先确认 DSH 已经安装，并且你有一个可以启动的 profile。把本仓库放到机器上，执行 `dsh plugin --profile <你的 profile 名> add <本仓库目录>`。然后执行 `dsh --profile <你的 profile 名> --dump-config`，确认输出里出现 `dsh-dafeifish-sleep` 这一层。确认之后，重新启动这个 profile。
2. 打开本插件的配置。可以在自动设置页里改，也可以改 profile 的 `cordis.patch.yml`。把 `workStart` 和 `workEnd` 改成一个不包括当前服务器时间的短窗口，或者把 `forceState` 改成 `force-sleep`。保存之后，确认配置已经生效。
3. 在一个没有写进白名单的会话里发送一条普通消息。预期是机器人不回复，DSH 也不会为这条消息调用模型。然后再打开本机睡眠日志，确认新增加了一行，里面有这次的会话编号或标识。
4. 把 `forceState` 改回 `auto`，并把工作时段改成包括当前时间，或者把当前会话编号加入 `allowIds`。再发送一条消息。预期是机器人会正常回复。
5. 把 `enabled` 改为关闭。这时即使 `forceState` 仍是 `force-sleep`，或者工作时段不包括现在，机器人也应该恢复回复。测完再把总开关打开。
6. 如果你方便构造「先在工作时间里让它开始调用工具，再把强制状态改成睡着」的情况，请确认正在进行的那一轮能够做完，而下一句新的普通消息会被拦住。这一步在自动化测试里只模拟了续步放行，没有在真实 profile 里跑过工具调用。

不想改系统时钟、又想让插件以为现在是下班时间时，可以用这三种办法里的任意一种。第一种是把 `forceState` 改成 `force-sleep`，这是最直接的。第二种是把 `workStart` 和 `workEnd` 改成一个不包括现在的短窗口，例如现在是 15:40，就写成 `15:00` 到 `15:10`。第三种是在 `timezone` 留空的前提下，启动时临时指定另一个时区的 `TZ`。例如服务器现在是上海的下午，而你想用一个仍在清晨的时区来观察，可以先停掉 profile，然后执行 `TZ=America/Los_Angeles dsh --profile <你的 profile 名>`。插件会把洛杉矶的本地时间当成判断依据。测完以后去掉这个 `TZ`，再按平常的方式启动。请不要把 `TZ` 写成 `UTC+9` 这种偏移，插件会认为它无效，然后改用操作系统时区。

## 开发者怎么跑测试

测试注入固定的时间点，不读取运行测试那一刻的真实时钟。在仓库目录执行：

```sh
npm install
npm test
npm run build
```

`npm test` 会跑作息判定、配置校验、标识收集和拦截行为。拦截测试检查的是监听器的决定：非工作时间的新轮次返回 `{ kind: 'reject' }` 且不调用 `next()`，续步会调用 `next()`。官方仓库里的 `packages/core/agent-loop/tests/interception.spec.ts` 证明，这种拒绝之后模型请求数为零，会话里不会记下对应的 `user/message`，结束原因是 `{ kind: 'blocked' }`。那个完整的 agent 循环依赖 DSH 单体仓库里的测试工具，本仓库没有把整套循环再搭一遍，所以「模型真的没被调用」这一项留给上面的手工自测。
