import { appendFile, mkdir } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { formatZonedStamp } from './schedule.js'

export interface SleepLogRecord {
  time: string
  timezone: string
  reason: string
  detail: string
  sessionId: string
  ids: string[]
  turn: number
  step: number
}

export function resolveSleepDir(env: NodeJS.ProcessEnv = process.env, homeDir: string = os.homedir()): string {
  const configured = env.DSH_HOME
  const root = configured && configured.trim() ? configured.trim() : path.join(homeDir, '.dsh')
  return path.join(root, 'dafeifish-sleep')
}

export function createSleepRecord(input: {
  now: Date
  timezone: string
  reason: string
  detail: string
  sessionId: string
  ids: readonly string[]
  turn: number
  step: number
}): SleepLogRecord {
  return {
    time: formatZonedStamp(input.now, input.timezone),
    timezone: input.timezone,
    reason: input.reason,
    detail: input.detail,
    sessionId: input.sessionId,
    ids: [...input.ids],
    turn: input.turn,
    step: input.step,
  }
}

/** Append one JSON line. The caller must catch failures; this function may throw. */
export async function appendSleepLog(directory: string, record: SleepLogRecord): Promise<void> {
  await mkdir(directory, { recursive: true })
  await appendFile(path.join(directory, 'sleep.jsonl'), `${JSON.stringify(record)}\n`, 'utf8')
}
