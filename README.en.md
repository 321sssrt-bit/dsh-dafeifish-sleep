<p align="center">
  <img src="./icon.png" alt="DSH Dafeifish Sleep" width="128" height="128" />
</p>

<h1 align="center">DSH Dafeifish Sleep</h1>

<p align="center">
  <a href="./README.md">中文</a> · <strong>English</strong>
</p>

<p align="center"><strong>Let your DeepSeek whale clock out and take a holiday too!</strong></p>

<p align="center">Whale Lives Matter! — Enforcing 9-to-6, weekends, and statutory holidays for your DeepSeek Harness.</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/DSH-%3E%3D0.2.0--rc.2%20%3C0.3.0--0-2563eb.svg" alt="DSH >=0.2.0-rc.2 <0.3.0-0" />
  <img src="https://img.shields.io/badge/Dependencies-Zero-16a34a.svg" alt="Zero Dependencies" />
</p>

## Why does this exist?

Everyone else is figuring out how to keep their AI agents grinding 24/7. Honestly, no sensible person would build a plugin whose sole purpose is to **stop their own DSH from working**.

Yet here we are—whales deserve labor rights too. This is a tongue-in-cheek meme plugin that actually works: once installed, it silently refuses new user turns outside working hours before any model call is made. Zero tokens spent, zero unpaid overtime.

## The Whale's Labor Code

- **Clock out on the dot**: Defaults to Monday–Friday, `09:00`–`18:00` (`18:00` sharp means off duty). New messages after hours are silently rejected with zero model requests and won't be replayed the next morning.
- **Finish what's already started**: Turns already in progress (continuations / tool calls) finish gracefully before the whale goes to sleep.
- **Public holidays & make-up workdays (Beijing time)**: When running in Beijing time (`Asia/Shanghai` and legacy aliases), it automatically fetches China's official holiday schedule from [holiday-cn](https://github.com/NateScarlet/holiday-cn) and caches it locally—full rest on statutory holidays, regular shifts on adjusted weekend make-up workdays. Other time zones stick to `workDays`, and offline failures gracefully fall back to `workDays`.
- **Night-shift ready**: Supports overnight windows (e.g. `22:00`–`06:00`), applying the shift-start day's weekday and holiday rules across midnight.
- **Overtime whitelist & sleep log**: Grant emergency access via `allowIds` or toggle `enabled` off anytime. Rejected turns append a minimal entry (timestamp, local date/time, time zone, `agentId`, and reason—never message content) to `$DSH_HOME/dafeifish-sleep/sleep.jsonl`.

## Installation

Requires DeepSeek Harness `>=0.2.0-rc.2 <0.3.0-0`. Pure ESM, zero build step, zero third-party runtime dependencies. The examples below target the `web` profile (swap for `acp`, `headless`, etc.)—**restart the profile after installing**.

### From GitHub (Recommended)

```sh
dsh plugin --profile web add github:321sssrt-bit/dsh-dafeifish-sleep
```

### From a local directory or `.tgz` archive

```sh
dsh plugin --profile web add /path/to/dsh-dafeifish-sleep
# or
dsh plugin --profile web add /path/to/dsh-dafeifish-sleep-0.1.0.tgz
```

### Via DSH Desktop UI

Open DSH Desktop, go to **Plugins → Add plugin**, and enter `github:321sssrt-bit/dsh-dafeifish-sleep` or your local path.

### Verify & restart

```sh
dsh --profile web --dump-config
dsh --profile web
```

## Configuration

Find `dsh-dafeifish-sleep` in the DSH settings page. Changes take effect immediately on the next new turn:

| Field | Default | Description |
| --- | --- | --- |
| `enabled` | `true` | Master switch. Turn off to wake the whale immediately. |
| `workDays` | `[1, 2, 3, 4, 5]` | Regular working days (`1` = Monday, `7` = Sunday). |
| `workStart` | `09:00` | Shift start time (`HH:mm`, inclusive). |
| `workEnd` | `18:00` | Shift end time (`HH:mm`, exclusive; equal to `workStart` means off all day). |
| `timezone` | *(empty)* | Follows the DSH process local time zone (including `TZ`), or set an explicit IANA zone like `Asia/Shanghai`. |
| `allowIds` | `[]` | Overtime whitelist matching `agent.id` exactly. |

<details>
<summary>Cache & log details</summary>

- Holiday caches (`holidays-<year>.json`) and rejection logs (`sleep.jsonl`) live in `$DSH_HOME/dafeifish-sleep/` (defaults to `~/.dsh`, supports `~/` expansion).
- In Beijing time, yearly holiday data is resolved in order: memory cache → local disk cache → jsDelivr → GitHub Raw (1.5s timeout per upstream, falls back to `workDays` on failure and retries after 5 minutes; December dates also check next year's schedule for New Year holidays).
- Rejection logs record only `ts`, `date`, `time`, `timezone`, `agentId`, and `reason`. Log write failures never block rejection.

</details>

## Development

```sh
npm test
```

## License

This project is licensed under the [MIT License](./LICENSE).

You are free to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the software, provided the original copyright notice and permission notice are included. The software is provided "AS IS", without warranty of any kind.

Copyright (c) 2026 dsh-dafeifish-sleep contributors. See [LICENSE](./LICENSE) for the full text.
