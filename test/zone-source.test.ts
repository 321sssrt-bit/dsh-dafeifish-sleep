import { describe, expect, it } from 'vitest'
import { operatingSystemTimeZone } from '../src/zone-source.ts'

describe('operating system time zone', () => {
  it('uses Intl when TZ is unset', () => {
    const fromIntl = Intl.DateTimeFormat().resolvedOptions().timeZone
    expect(operatingSystemTimeZone({})).toBe(fromIntl)
  })

  it('does not treat a bare offset in TZ as the operating system zone', () => {
    const zone = operatingSystemTimeZone({ TZ: 'UTC+9' })
    expect(zone === undefined || zone !== 'UTC+9').toBe(true)
    if (zone) expect(zone.includes('/')).toBe(true)
  })
})
