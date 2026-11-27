/**
 * Pure working-hours decision. Callers inject the instant, the resolved IANA
 * zone, and the schedule. Nothing here reads the real clock or a DSH process.
 */

export const DEFAULT_WORK_DAYS = [1, 2, 3, 4, 5] as const
export const DEFAULT_WORK_START = '09:00'
export const DEFAULT_WORK_END = '18:00'

export type ForceState = 'auto' | 'force-awake' | 'force-sleep'

export interface ScheduleInput {
  /** Instant to judge. Tests pass a fixed Date. */
  now: Date
  /** Already resolved IANA time zone. */
  timezone: string
  /** ISO weekdays, Monday is 1 and Sunday is 7. */
  workDays: readonly number[]
  /** Inclusive start, `HH:mm`. */
  workStart: string
  /** Exclusive end, `HH:mm`. 18:00:00 is already off. */
  workEnd: string
  /** Calendar dates `YYYY-MM-DD` in `timezone`. The whole local day is off. */
  holidays: readonly string[]
  forceState: ForceState
}

export interface ZonedParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  /** ISO weekday, Monday is 1 and Sunday is 7. */
  weekday: number
  /** `YYYY-MM-DD` in the plugin zone. */
  date: string
  /** `HH:mm:ss` in the plugin zone. */
  time: string
}

export interface Availability {
  /** Whether a new user turn may be answered. */
  allow: boolean
  /** Stable reason code written to the sleep log. */
  reason: string
  /** One sentence a person can read in the sleep log. */
  detail: string
  timezone: string
  localDate: string
  localTime: string
  weekday: number
}

const WEEKDAY_FROM_SHORT: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
}

const OFFSET_ONLY = /^(?:UTC|GMT)?[+-]\d{1,2}(?::?\d{2})?$/i

export function isIanaTimeZone(name: string): boolean {
  const trimmed = name.trim()
  if (!trimmed || OFFSET_ONLY.test(trimmed)) return false
  try {
    Intl.DateTimeFormat('en-US', { timeZone: trimmed }).format(0)
    return true
  } catch {
    return false
  }
}

export interface TimeZoneSources {
  /** Configured IANA name. Empty means "not set". */
  configured?: string
  /** `TZ` environment value. Invalid offsets fall through. */
  envTz?: string
  /** Operating-system IANA zone, used only after the two steps above miss. */
  operatingSystemTimeZone?: string
}

/**
 * Resolve the zone in the required order: config, then `TZ`, then the OS.
 * A configured name that is not a real IANA zone fails. A bad `TZ` does not
 * fail by itself; the next source is tried. Nothing silently becomes UTC.
 */
export function resolveTimeZone(sources: TimeZoneSources): string {
  const configured = sources.configured?.trim() ?? ''
  if (configured) {
    if (!isIanaTimeZone(configured)) {
      throw new Error(
        `时区「${configured}」不是有效的 IANA 时区名。请填写例如 Asia/Shanghai 或 Asia/Tokyo，或把 timezone 留空，让插件自动判断。`,
      )
    }
    return configured
  }
  const envTz = sources.envTz?.trim() ?? ''
  if (envTz && isIanaTimeZone(envTz)) return envTz
  const operatingSystem = sources.operatingSystemTimeZone?.trim() ?? ''
  if (operatingSystem && isIanaTimeZone(operatingSystem)) return operatingSystem
  throw new Error(
    '没有解析到有效的 IANA 时区。请在配置里填写 timezone，或设置一个有效的 TZ 环境变量。插件不会悄悄改用协调世界时。',
  )
}

export function zonedParts(instant: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  const bag: Record<string, string> = {}
  for (const part of formatter.formatToParts(instant)) {
    if (part.type !== 'literal') bag[part.type] = part.value
  }
  const year = Number(bag.year)
  const month = Number(bag.month)
  const day = Number(bag.day)
  let hour = Number(bag.hour)
  if (hour === 24) hour = 0
  const minute = Number(bag.minute)
  const second = Number(bag.second)
  const weekday = WEEKDAY_FROM_SHORT[bag.weekday ?? '']
  if (!weekday || !Number.isFinite(year) || !Number.isFinite(hour)) {
    throw new Error(`无法在时区「${timeZone}」里读出本地时间。`)
  }
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekday,
    date: padDate(year, month, day),
    time: `${pad(hour)}:${pad(minute)}:${pad(second)}`,
  }
}

export function formatZonedStamp(instant: Date, timeZone: string): string {
  const parts = zonedParts(instant, timeZone)
  return `${parts.date}T${parts.time}${offsetLabel(instant, timeZone)}`
}

export function decideAvailability(input: ScheduleInput): Availability {
  const parts = zonedParts(input.now, input.timezone)
  const located = {
    timezone: input.timezone,
    localDate: parts.date,
    localTime: parts.time,
    weekday: parts.weekday,
  }
  if (input.forceState === 'force-awake') {
    return {
      allow: true,
      reason: 'force-awake',
      detail: '强制醒着，这一轮按醒着处理。',
      ...located,
    }
  }
  if (input.forceState === 'force-sleep') {
    return {
      allow: false,
      reason: 'force-sleep',
      detail: '强制睡着，新的消息不回复。',
      ...located,
    }
  }
  const schedule = evaluateWorking(parts, input)
  return {
    allow: schedule.working,
    reason: schedule.reason,
    detail: schedule.detail,
    ...located,
  }
}

function evaluateWorking(parts: ZonedParts, input: ScheduleInput): { working: boolean, reason: string, detail: string } {
  if (input.holidays.includes(parts.date)) {
    return {
      working: false,
      reason: 'holiday',
      detail: `${parts.date} 在节假日列表里，这一天全天不回复。`,
    }
  }
  const start = clockToSeconds(input.workStart)
  const end = clockToSeconds(input.workEnd)
  if (start === end) {
    return {
      working: false,
      reason: 'equal-window',
      detail: '上班时刻和下班时刻相同，没有有效的工作时段，整天都不回复。',
    }
  }
  const now = parts.hour * 3600 + parts.minute * 60 + parts.second
  if (start < end) {
    if (!input.workDays.includes(parts.weekday)) {
      return offDay(parts.weekday)
    }
    if (now >= start && now < end) return onDuty()
    return outsideHours(input.workStart, input.workEnd)
  }
  if (now >= start) {
    if (!input.workDays.includes(parts.weekday)) return offDay(parts.weekday)
    return onDuty()
  }
  if (now < end) {
    const previous = previousCivilDate(parts)
    if (input.holidays.includes(previous.date)) {
      return {
        working: false,
        reason: 'holiday',
        detail: `${previous.date} 在节假日列表里，从那天开始的夜班不算工作时间。`,
      }
    }
    if (!input.workDays.includes(previous.weekday)) return offDay(previous.weekday)
    return onDuty()
  }
  if (!input.workDays.includes(parts.weekday)) return offDay(parts.weekday)
  return outsideHours(input.workStart, input.workEnd)
}

function onDuty(): { working: boolean, reason: string, detail: string } {
  return { working: true, reason: 'working', detail: '现在是工作时间。' }
}

function offDay(weekday: number): { working: boolean, reason: string, detail: string } {
  return {
    working: false,
    reason: 'not-work-day',
    detail: `星期${WEEKDAY_LABEL[weekday] ?? String(weekday)}不是工作日，全天不回复。`,
  }
}

function outsideHours(workStart: string, workEnd: string): { working: boolean, reason: string, detail: string } {
  return {
    working: false,
    reason: 'outside-hours',
    detail: `现在不在 ${workStart} 到 ${workEnd} 的工作时段里。下班时刻整点起算已经下班。`,
  }
}

const WEEKDAY_LABEL: Record<number, string> = {
  1: '一',
  2: '二',
  3: '三',
  4: '四',
  5: '五',
  6: '六',
  7: '日',
}

function previousCivilDate(parts: ZonedParts): { date: string, weekday: number } {
  const cursor = new Date(Date.UTC(parts.year, parts.month - 1, parts.day))
  cursor.setUTCDate(cursor.getUTCDate() - 1)
  const year = cursor.getUTCFullYear()
  const month = cursor.getUTCMonth() + 1
  const day = cursor.getUTCDate()
  return { date: padDate(year, month, day), weekday: isoWeekday(year, month, day) }
}

function isoWeekday(year: number, month: number, day: number): number {
  const js = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return js === 0 ? 7 : js
}

function clockToSeconds(value: string): number {
  const matched = /^(?:[01]\d|2[0-3]):([0-5]\d)$/.exec(value)
  if (!matched) throw new Error(`时刻「${value}」不是 HH:mm。`)
  const [hourText, minuteText] = value.split(':')
  return Number(hourText) * 3600 + Number(minuteText) * 60
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function padDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`
}

function offsetLabel(instant: Date, timeZone: string): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    timeZoneName: 'longOffset',
    hour: '2-digit',
    hourCycle: 'h23',
  })
  const name = formatter.formatToParts(instant).find(part => part.type === 'timeZoneName')?.value ?? 'GMT'
  if (name === 'GMT' || name === 'UTC') return '+00:00'
  const matched = /(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?/.exec(name)
  const sign = matched?.[1]
  const hours = matched?.[2]
  if (!sign || !hours) return 'Z'
  return `${sign}${hours.padStart(2, '0')}:${(matched?.[3] ?? '00').padStart(2, '0')}`
}
