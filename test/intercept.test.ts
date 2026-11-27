import { mkdtemp, readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadConfig, type PlainConfig } from '../src/config.ts'
import { interceptPreStep, isContinuationStep, type PreStepPayload } from '../src/intercept.ts'
import type { SleepLogRecord } from '../src/log.ts'

const OFF_HOURS = new Date('2026-06-15T09:00:00.000Z')
const ON_HOURS = new Date('2026-06-15T00:00:00.000Z')

function config(patch: Partial<PlainConfig> = {}): PlainConfig {
  return { ...loadConfig({}), timezone: 'Asia/Tokyo', ...patch }
}

async function run(
  payload: PreStepPayload,
  current: PlainConfig,
  extra: {
    now?: Date
    logs?: SleepLogRecord[]
    failLog?: boolean
    logErrors?: unknown[]
  } = {},
) {
  let nextCalled = 0
  const decision = await interceptPreStep(payload, async () => {
    nextCalled += 1
    return { kind: 'enter', messages: payload.messages ?? [] }
  }, current, {
    now: () => extra.now ?? OFF_HOURS,
    envTz: '',
    operatingSystemTimeZone: 'UTC',
    writeLog: async (record) => {
      if (extra.failLog) throw new Error('disk full')
      extra.logs?.push(record)
    },
    onLogError(error) {
      extra.logErrors?.push(error)
    },
  })
  return { decision, nextCalled }
}

const fresh: PreStepPayload = {
  agent: { id: 'sess-1' },
  step: 1,
  turn: 1,
  messages: [{ source: { kind: 'user' }, content: [{ type: 'text', text: '还在吗' }] }],
}

describe('pre-step intercept', () => {
  it('rejects a new off-hours turn without calling next, and writes the ids', async () => {
    const logs: SleepLogRecord[] = []
    const { decision, nextCalled } = await run(fresh, config(), { logs })
    expect(decision).toEqual({ kind: 'reject' })
    expect(nextCalled).toBe(0)
    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({
      timezone: 'Asia/Tokyo',
      reason: 'outside-hours',
      sessionId: 'sess-1',
      step: 1,
    })
    expect(logs[0]?.ids).toEqual(['sess-1', 'user'])
    expect(JSON.stringify(logs[0])).not.toContain('还在吗')
  })

  it('allows a new turn during working hours', async () => {
    const { decision, nextCalled } = await run(fresh, config(), { now: ON_HOURS })
    expect(nextCalled).toBe(1)
    expect(decision).toMatchObject({ kind: 'enter' })
  })

  it('does not reject when the plugin is disabled', async () => {
    const logs: SleepLogRecord[] = []
    const { nextCalled } = await run(fresh, config({ enabled: false }), { logs })
    expect(nextCalled).toBe(1)
    expect(logs).toHaveLength(0)
  })

  it('follows force-awake and force-sleep', async () => {
    const awake = await run(fresh, config({ forceState: 'force-awake' }))
    expect(awake.nextCalled).toBe(1)
    const asleep = await run(fresh, config({ forceState: 'force-sleep' }), { now: ON_HOURS })
    expect(asleep.decision).toEqual({ kind: 'reject' })
    expect(asleep.nextCalled).toBe(0)
  })

  it('lets an allowlisted session through at night and still blocks everyone else', async () => {
    const allowed = await run(fresh, config({ allowIds: ['sess-1'] }))
    expect(allowed.nextCalled).toBe(1)
    const blocked = await run(fresh, config({ allowIds: ['other-room'] }))
    expect(blocked.decision).toEqual({ kind: 'reject' })
  })

  it('lets a sender id through when it matches exactly', async () => {
    const payload: PreStepPayload = {
      ...fresh,
      messages: [{ source: { kind: 'bridge', qq: '10086' } }],
    }
    const hit = await run(payload, config({ allowIds: ['10086'] }))
    expect(hit.nextCalled).toBe(1)
    const miss = await run(payload, config({ allowIds: ['10087'] }))
    expect(miss.decision).toEqual({ kind: 'reject' })
  })

  it('allows a tool continuation after hours', async () => {
    expect(isContinuationStep(2, 0)).toBe(true)
    expect(isContinuationStep(1, 1)).toBe(false)
    const continuation: PreStepPayload = { agent: { id: 'sess-1' }, step: 2, turn: 1, messages: [] }
    const { nextCalled, decision } = await run(continuation, config({ forceState: 'force-sleep' }))
    expect(nextCalled).toBe(1)
    expect(decision).toMatchObject({ kind: 'enter' })
    const steered: PreStepPayload = {
      agent: { id: 'sess-1' },
      step: 2,
      turn: 1,
      messages: [{ source: { kind: 'user' } }],
    }
    expect((await run(steered, config())).nextCalled).toBe(1)
  })

  it('still rejects when the sleep log cannot be written', async () => {
    const logErrors: unknown[] = []
    const { decision } = await run(fresh, config(), { failLog: true, logErrors })
    expect(decision).toEqual({ kind: 'reject' })
    expect(logErrors).toHaveLength(1)
  })

  it('appends a json line under the DSH home directory', async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'dafeifish-sleep-'))
    let nextCalled = 0
    const decision = await interceptPreStep(fresh, async () => {
      nextCalled += 1
      return { kind: 'enter', messages: [] }
    }, config(), {
      now: () => OFF_HOURS,
      envTz: '',
      operatingSystemTimeZone: 'UTC',
      sleepDir: directory,
    })
    expect(decision).toEqual({ kind: 'reject' })
    expect(nextCalled).toBe(0)
    const text = await readFile(path.join(directory, 'sleep.jsonl'), 'utf8')
    const row = JSON.parse(text.trim()) as { ids: string[], time: string }
    expect(row.ids).toContain('sess-1')
    expect(row.time).toContain('2026-06-15T18:00:00')
    expect(text).not.toContain('还在吗')
  })
})
