/**
 * Schemastery config. Every field is volatile so the generated settings page
 * can edit it, and each pre-step reads the current value with `.get()`.
 */

import Schema from '@deepseek-ai/schemastery'
import {
  DEFAULT_WORK_DAYS,
  DEFAULT_WORK_END,
  DEFAULT_WORK_START,
  isIanaTimeZone,
  type ForceState,
} from './schedule.js'

const CLOCK = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const DAY = /^\d{4}-\d{2}-\d{2}$/

export interface PlainConfig {
  enabled: boolean
  timezone: string
  workDays: number[]
  workStart: string
  workEnd: string
  holidays: string[]
  allowIds: string[]
  forceState: ForceState
}

export const Config = Schema.object({
  enabled: Schema.boolean().default(true).volatile().description(
    '总开关。关掉之后，非工作时间也会正常回复。',
  ),
  timezone: Schema.string().default('').volatile().description(
    'IANA 时区，例如 Asia/Shanghai。留空则先看环境变量 TZ，再用操作系统时区。',
  ),
  workDays: Schema.array(Schema.natural().min(1).max(7)).default([...DEFAULT_WORK_DAYS]).volatile().description(
    '工作日。1 是星期一，7 是星期日。',
  ),
  workStart: Schema.string().pattern(CLOCK).default(DEFAULT_WORK_START).volatile().description(
    '上班时刻，格式 HH:mm。这个时刻开始算上班。',
  ),
  workEnd: Schema.string().pattern(CLOCK).default(DEFAULT_WORK_END).volatile().description(
    '下班时刻，格式 HH:mm。这个时刻整点起算已经下班。',
  ),
  holidays: Schema.array(Schema.string().pattern(DAY)).default([]).volatile().description(
    '休息日，每项都是 YYYY-MM-DD。这些日期在插件时区里全天不回复。',
  ),
  allowIds: Schema.array(Schema.string()).default([]).volatile().description(
    '白名单。填会话编号，或睡眠日志里列出的标识，必须完全一致。',
  ),
  forceState: Schema.union(['auto', 'force-awake', 'force-sleep']).default('auto').volatile().description(
    'auto 按作息表。force-awake 强制醒着。force-sleep 强制睡着。',
  ),
}).description('DSH 大肥鱼 sleep')

export interface VolatileValue<T> {
  get(): T
}

export function readPlain(config: PlainConfig | Record<string, unknown>): PlainConfig {
  const enabled = unwrap<boolean>(config.enabled, true)
  const timezone = unwrap<string>(config.timezone, '')
  const workDays = [...unwrap<number[]>(config.workDays, [...DEFAULT_WORK_DAYS])]
  const workStart = unwrap<string>(config.workStart, DEFAULT_WORK_START)
  const workEnd = unwrap<string>(config.workEnd, DEFAULT_WORK_END)
  const holidays = [...unwrap<string[]>(config.holidays, [])]
  const allowIds = [...unwrap<string[]>(config.allowIds, [])]
  const forceState = unwrap<ForceState>(config.forceState, 'auto')
  return { enabled, timezone, workDays, workStart, workEnd, holidays, allowIds, forceState }
}

/**
 * Run the schema and the extra checks that must fail while the plugin loads.
 * Cordis already runs the schema before `apply`; tests and `apply` both use
 * `assertLoaded` so a bad zone or calendar date cannot start quietly.
 */
export function loadConfig(input: unknown = {}): PlainConfig {
  let parsed: unknown
  try {
    const parse = Config as unknown as (data: unknown) => unknown
    parsed = parse(input)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`配置无效，插件不会带着错误的作息启动：${message}`)
  }
  const plain = readPlain(parsed as PlainConfig)
  assertLoaded(plain)
  return plain
}

export function assertLoaded(config: PlainConfig): void {
  const timezone = config.timezone.trim()
  if (timezone && !isIanaTimeZone(timezone)) {
    throw new Error(
      `配置无效，插件不会带着错误的作息启动：时区「${timezone}」不是有效的 IANA 时区名。请填写例如 Asia/Shanghai，或留空。像 UTC+9 这样的偏移不能用。`,
    )
  }
  if (!Array.isArray(config.workDays) || config.workDays.some(day => !Number.isInteger(day) || day < 1 || day > 7)) {
    throw new Error('配置无效，插件不会带着错误的作息启动：workDays 只能包含 1 到 7 的整数，1 是星期一，7 是星期日。')
  }
  if (!CLOCK.test(config.workStart) || !CLOCK.test(config.workEnd)) {
    throw new Error('配置无效，插件不会带着错误的作息启动：workStart 和 workEnd 必须是 HH:mm，例如 09:00。')
  }
  for (const holiday of config.holidays) {
    if (!isRealCalendarDate(holiday)) {
      throw new Error(`配置无效，插件不会带着错误的作息启动：节假日「${holiday}」不是真实的 YYYY-MM-DD 日期。`)
    }
  }
  for (const id of config.allowIds) {
    if (typeof id !== 'string' || id.trim() === '') {
      throw new Error('配置无效，插件不会带着错误的作息启动：allowIds 里的每一项都必须是非空字符串。')
    }
  }
  if (config.forceState !== 'auto' && config.forceState !== 'force-awake' && config.forceState !== 'force-sleep') {
    throw new Error('配置无效，插件不会带着错误的作息启动：forceState 只能是 auto、force-awake 或 force-sleep。')
  }
}

export function isRealCalendarDate(value: string): boolean {
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!matched) return false
  const year = Number(matched[1])
  const month = Number(matched[2])
  const day = Number(matched[3])
  const utc = new Date(Date.UTC(year, month - 1, day))
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day
}

function unwrap<T>(value: unknown, fallback: T): T {
  if (value && typeof value === 'object' && 'get' in value && typeof value.get === 'function') {
    return (value as VolatileValue<T>).get()
  }
  if (value === undefined || value === null) return fallback
  return value as T
}
