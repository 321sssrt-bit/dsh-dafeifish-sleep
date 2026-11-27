import { describe, expect, it } from 'vitest'
import { assertLoaded, loadConfig, readPlain } from '../src/config.ts'

describe('config loading', () => {
  it('fills the default weekday schedule', () => {
    const config = loadConfig({})
    expect(config).toMatchObject({
      enabled: true,
      timezone: '',
      workDays: [1, 2, 3, 4, 5],
      workStart: '09:00',
      workEnd: '18:00',
      holidays: [],
      allowIds: [],
      forceState: 'auto',
    })
  })

  it('reads volatile fields through get()', () => {
    const parsed = loadConfig({ workEnd: '17:30', timezone: 'Asia/Tokyo' })
    expect(parsed.workEnd).toBe('17:30')
    expect(parsed.timezone).toBe('Asia/Tokyo')
    const wrapped = readPlain({
      enabled: { get: () => false },
      timezone: { get: () => '' },
      workDays: { get: () => [1] },
      workStart: { get: () => '09:00' },
      workEnd: { get: () => '18:00' },
      holidays: { get: () => [] },
      allowIds: { get: () => ['room-1'] },
      forceState: { get: () => 'auto' as const },
    })
    expect(wrapped.enabled).toBe(false)
    expect(wrapped.allowIds).toEqual(['room-1'])
  })

  it('fails loudly on a bad zone, clock, weekday, or date', () => {
    expect(() => loadConfig({ timezone: 'UTC+9' })).toThrow(/IANA/)
    expect(() => loadConfig({ timezone: 'Mars/Olympus' })).toThrow(/IANA/)
    expect(() => loadConfig({ workStart: '9:00' })).toThrow(/配置无效/)
    expect(() => loadConfig({ workEnd: '24:00' })).toThrow(/配置无效/)
    expect(() => loadConfig({ workDays: [0, 1] })).toThrow(/配置无效/)
    expect(() => loadConfig({ workDays: [8] })).toThrow(/配置无效/)
    expect(() => loadConfig({ holidays: ['2026-02-31'] })).toThrow(/2026-02-31/)
    expect(() => loadConfig({ holidays: ['2026/01/01'] })).toThrow(/配置无效/)
    expect(() => loadConfig({ forceState: 'asleep' })).toThrow(/配置无效/)
    expect(() => loadConfig({ allowIds: [''] })).toThrow(/allowIds/)
    expect(() => assertLoaded({
      ...loadConfig({}),
      holidays: ['2026-13-01'],
    })).toThrow(/2026-13-01/)
  })
})
