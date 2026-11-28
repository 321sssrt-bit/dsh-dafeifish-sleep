import { randomUUID } from 'node:crypto'
import { appendFile, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import Schema from '@deepseek-ai/schemastery'

export const name = 'DSH 大肥鱼 sleep'
export const Config = Schema.object({
  enabled: Schema.boolean().default(true).volatile(),
  workDays: Schema.array(Schema.natural().min(1).max(7)).default([1, 2, 3, 4, 5]).volatile(),
  workStart: Schema.string().default('09:00').volatile(),
  workEnd: Schema.string().default('18:00').volatile(),
  timezone: Schema.string().default('').volatile(),
  allowIds: Schema.array(Schema.string()).default([]).volatile(),
}).description(name)

const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const beijing = new Set(['Asia/Shanghai', 'PRC', 'Asia/Chongqing', 'Asia/Harbin', 'Asia/Chungking'])
const sources = [
  'https://cdn.jsdelivr.net/gh/NateScarlet/holiday-cn@master',
  'https://raw.githubusercontent.com/NateScarlet/holiday-cn/master',
]

function dataDir() {
  const home = process.env.DSH_HOME || '~/.dsh'
  return join(home.startsWith('~/') ? join(homedir(), home.slice(2)) : home, 'dafeifish-sleep')
}

function localParts(format, now) {
  return Object.fromEntries(format.formatToParts(now).map(({ type, value }) => [type, value]))
}

function dateOf({ year, month, day }) {
  return `${year}-${month}-${day}`
}

function holidayDays(data, year) {
  if (data.year !== Number(year) || !Array.isArray(data.days) || !data.days.length) {
    throw new Error('节假日数据年份或日期列表无效')
  }
  const days = new Map()
  for (const { date, isOffDay } of data.days) {
    if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date) || typeof isOffDay !== 'boolean') {
      throw new Error('节假日条目无效')
    }
    days.set(date, isOffDay)
  }
  return days
}

function warn(message) {
  console.warn(`[${name}] ${message}`)
}

async function loadHolidays(dir, year) {
  const path = join(dir, `holidays-${year}.json`)
  try {
    return holidayDays(JSON.parse(await readFile(path, 'utf8')), year)
  } catch (error) {
    if (error.code !== 'ENOENT') warn(`${year} 年节假日缓存读取失败，将重新拉取`)
  }
  for (const source of sources) {
    let data
    let days
    try {
      const response = await fetch(`${source}/${year}.json`, { signal: AbortSignal.timeout(1500) })
      if (!response.ok) continue
      data = await response.json()
      days = holidayDays(data, year)
    } catch {
      continue
    }
    const temporary = `${path}.${randomUUID()}.tmp`
    try {
      await mkdir(dir, { recursive: true, mode: 0o700 })
      await writeFile(temporary, JSON.stringify(data))
      await rename(temporary, path)
    } catch {
      await unlink(temporary).catch(() => {})
      warn(`${year} 年节假日缓存写入失败，本进程仍会使用下载数据`)
    }
    return days
  }
  warn(`${year} 年节假日不可用，暂按 workDays 判断`)
}

export function apply(ctx, config) {
  const dir = dataDir()
  const calendars = new Map()

  function holidays(year) {
    let entry = calendars.get(year)
    if (!entry || Date.now() >= entry.retryAt) {
      entry = { retryAt: Infinity }
      entry.days = loadHolidays(dir, year).then(days => {
        if (!days) entry.retryAt = Date.now() + 5 * 60_000
        return days
      })
      calendars.set(year, entry)
    }
    return entry.days
  }

  ctx.on('agent/pre-step', async ({ step, messages, agent }, next) => {
    try {
      if (step <= 1 && messages?.length && config.enabled.get() && !config.allowIds.get().includes(agent.id)) {
        const now = new Date()
        const start = config.workStart.get()
        const end = config.workEnd.get()
        if (!clock.test(start) || !clock.test(end)) throw new Error('workStart 和 workEnd 须为 HH:mm')
        const timeZone = config.timezone.get().trim() || Intl.DateTimeFormat().resolvedOptions().timeZone
        const format = new Intl.DateTimeFormat('en-GB', {
          timeZone, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short',
          hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        })
        const timezone = format.resolvedOptions().timeZone
        const today = localParts(format, now)
        const time = `${today.hour}:${today.minute}`
        const overnight = start > end
        let reason = 'outside-hours'
        if (overnight ? time >= start || time < end : time >= start && time < end) {
          // Previous local noon keeps the shift date stable across daylight saving changes.
          const shift = overnight && time < end
            ? localParts(format, now.getTime() - (720 + Number(today.hour) * 60 + Number(today.minute)) * 60_000)
            : today
          const workDay = config.workDays.get().includes(weekdays.indexOf(shift.weekday) + 1)
          let offDay
          if (beijing.has(timezone)) {
            const date = dateOf(shift)
            offDay = (await holidays(shift.year))?.get(date)
            // New Year notices can include dates in the previous December.
            if (offDay === undefined && shift.month === '12') {
              offDay = (await holidays(String(Number(shift.year) + 1)))?.get(date)
            }
          }
          reason = offDay === true ? 'holiday' : undefined
          if (offDay === undefined && !workDay) reason = 'non-workday'
        }
        if (reason) {
          const row = { ts: now.toISOString(), date: dateOf(today), time, timezone, agentId: agent.id, reason }
          try {
            await mkdir(dir, { recursive: true, mode: 0o700 })
            await appendFile(join(dir, 'sleep.jsonl'), JSON.stringify(row) + '\n', { mode: 0o600 })
          } catch {
            warn('sleep.jsonl 写入失败，本轮仍会拒绝')
          }
          return { kind: 'reject' }
        }
      }
    } catch (error) {
      warn(`作息判定失败，本轮放行：${error.message}`)
    }
    return next()
  })
}
