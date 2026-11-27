import { describe, expect, it } from 'vitest'
import {
  decideAvailability,
  isIanaTimeZone,
  resolveTimeZone,
  zonedParts,
  type ScheduleInput,
} from '../src/schedule.ts'

const tokyo = {
  timezone: 'Asia/Tokyo',
  workDays: [1, 2, 3, 4, 5],
  workStart: '09:00',
  workEnd: '18:00',
  holidays: [] as string[],
  forceState: 'auto' as const,
}

function at(iso: string, patch: Partial<ScheduleInput> = {}) {
  return decideAvailability({ ...tokyo, now: new Date(iso), ...patch })
}

describe('default weekday window', () => {
  it('treats Monday 09:00:00 as working and 08:59:59 as off', () => {
    expect(at('2026-06-15T00:00:00.000Z')).toMatchObject({ allow: true, reason: 'working', localTime: '09:00:00' })
    expect(at('2026-06-14T23:59:59.000Z')).toMatchObject({ allow: false, reason: 'outside-hours', localTime: '08:59:59' })
  })

  it('treats Monday 17:59:59 as working and 18:00:00 as off', () => {
    expect(at('2026-06-15T08:59:59.000Z')).toMatchObject({ allow: true, localTime: '17:59:59' })
    expect(at('2026-06-15T09:00:00.000Z')).toMatchObject({ allow: false, reason: 'outside-hours', localTime: '18:00:00' })
  })

  it('keeps Saturday and Sunday off all day', () => {
    for (const iso of [
      '2026-06-13T00:00:00.000Z',
      '2026-06-13T14:59:59.000Z',
      '2026-06-14T00:00:00.000Z',
      '2026-06-14T14:30:00.000Z',
    ]) {
      expect(at(iso).allow).toBe(false)
      expect(at(iso).reason).toBe('not-work-day')
    }
  })
})

describe('holidays, overnight shifts, and equal bounds', () => {
  it('makes a listed weekday a full day off in the plugin zone', () => {
    const morning = at('2026-06-15T00:00:00.000Z', { holidays: ['2026-06-15'] })
    const evening = at('2026-06-15T14:59:00.000Z', { holidays: ['2026-06-15'] })
    expect(morning).toMatchObject({ allow: false, reason: 'holiday', localDate: '2026-06-15' })
    expect(evening).toMatchObject({ allow: false, reason: 'holiday', localTime: '23:59:00' })
    expect(at('2026-06-16T00:00:00.000Z', { holidays: ['2026-06-15'] }).allow).toBe(true)
  })

  it('covers an overnight window, including the tail after midnight', () => {
    const night = { workStart: '22:00', workEnd: '06:00' }
    expect(at('2026-06-15T13:00:00.000Z', night)).toMatchObject({ allow: true, localTime: '22:00:00' })
    expect(at('2026-06-15T17:00:00.000Z', night)).toMatchObject({ allow: true, localDate: '2026-06-16', localTime: '02:00:00' })
    expect(at('2026-06-15T03:00:00.000Z', night)).toMatchObject({ allow: false, reason: 'outside-hours', localTime: '12:00:00' })
    expect(at('2026-06-12T17:00:00.000Z', night)).toMatchObject({ allow: true, localDate: '2026-06-13', localTime: '02:00:00' })
    expect(at('2026-06-13T13:00:00.000Z', night)).toMatchObject({ allow: false, reason: 'not-work-day' })
  })

  it('treats equal start and end as no working window', () => {
    expect(at('2026-06-15T03:00:00.000Z', { workStart: '09:00', workEnd: '09:00' })).toMatchObject({
      allow: false,
      reason: 'equal-window',
    })
  })
})

describe('time zones', () => {
  it('can disagree about the same instant in two zones', () => {
    const now = new Date('2026-06-15T00:00:00.000Z')
    const tokyoDecision = decideAvailability({ ...tokyo, now })
    const newYork = decideAvailability({ ...tokyo, now, timezone: 'America/New_York' })
    expect(tokyoDecision).toMatchObject({ allow: true, localDate: '2026-06-15', localTime: '09:00:00' })
    expect(newYork.allow).toBe(false)
    expect(newYork.localDate).toBe('2026-06-14')
  })

  it('keeps the America/New_York spring-forward and fall-back boundaries on the civil clock', () => {
    const window = {
      ...tokyo,
      timezone: 'America/New_York',
      workDays: [7],
      workStart: '01:00',
      workEnd: '02:00',
    }
    const spring = decideAvailability({ ...window, now: new Date('2026-03-08T06:30:00.000Z') })
    expect(spring).toMatchObject({ allow: true, localTime: '01:30:00', localDate: '2026-03-08' })
    expect(zonedParts(new Date('2026-03-08T07:30:00.000Z'), 'America/New_York').time).toBe('03:30:00')
    const beforeFallback = decideAvailability({ ...window, now: new Date('2026-11-01T05:30:00.000Z') })
    expect(beforeFallback).toMatchObject({ allow: true, localTime: '01:30:00' })
    const fixedEastern = new Date('2026-11-01T05:30:00.000Z').getTime() - 5 * 60 * 60 * 1000
    expect(new Date(fixedEastern).toISOString().slice(11, 19)).toBe('00:30:00')
  })

  it('resolves config, then TZ, then the operating system', () => {
    expect(resolveTimeZone({
      configured: 'Asia/Tokyo',
      envTz: 'America/New_York',
      operatingSystemTimeZone: 'Europe/Berlin',
    })).toBe('Asia/Tokyo')
    expect(resolveTimeZone({
      configured: '  ',
      envTz: 'America/New_York',
      operatingSystemTimeZone: 'Europe/Berlin',
    })).toBe('America/New_York')
    expect(resolveTimeZone({
      configured: '',
      envTz: 'UTC+9',
      operatingSystemTimeZone: 'Europe/Berlin',
    })).toBe('Europe/Berlin')
    expect(resolveTimeZone({
      envTz: '',
      operatingSystemTimeZone: 'Asia/Shanghai',
    })).toBe('Asia/Shanghai')
  })

  it('fails when every source is missing or not an IANA name', () => {
    expect(() => resolveTimeZone({ configured: 'UTC+9', operatingSystemTimeZone: 'UTC+8' })).toThrow(/IANA/)
    expect(() => resolveTimeZone({ configured: '', envTz: 'UTC+9', operatingSystemTimeZone: '' })).toThrow(/不会悄悄改用协调世界时/)
    expect(isIanaTimeZone('UTC+9')).toBe(false)
    expect(isIanaTimeZone('Asia/Tokyo')).toBe(true)
  })
})

describe('force state', () => {
  it('overrides the schedule in both directions', () => {
    expect(at('2026-06-14T00:00:00.000Z', { forceState: 'force-awake' }).allow).toBe(true)
    expect(at('2026-06-15T00:00:00.000Z', { forceState: 'force-sleep' })).toMatchObject({
      allow: false,
      reason: 'force-sleep',
    })
    expect(at('2026-06-15T00:00:00.000Z', { forceState: 'auto' }).allow).toBe(true)
  })
})
