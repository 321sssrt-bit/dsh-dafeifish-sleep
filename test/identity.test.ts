import { describe, expect, it } from 'vitest'
import { collectIdentifiers, matchesAllowList } from '../src/identity.ts'

describe('identifier collection', () => {
  it('keeps a thin local source to the session id and kind', () => {
    const ids = collectIdentifiers({
      sessionId: 'sess-local',
      messages: [{ source: { kind: 'user' } }],
    })
    expect(ids).toEqual(['sess-local', 'user'])
    expect(matchesAllowList(ids, [])).toBe(false)
    expect(matchesAllowList(ids, ['user'])).toBe(true)
    expect(matchesAllowList(ids, ['sess-local'])).toBe(true)
    expect(matchesAllowList(ids, ['someone-else'])).toBe(false)
  })

  it('collects visible sender fields and skips secret-looking values', () => {
    const ids = collectIdentifiers({
      sessionId: 'chat-9',
      messages: [{
        source: {
          kind: 'bridge',
          qq: 10086,
          userId: 'alice',
          sender: { id: 'bridge-7' },
          token: 'sk-live-secret',
          password: 'hunter2',
        },
      }],
    })
    expect(ids).toContain('chat-9')
    expect(ids).toContain('bridge')
    expect(ids).toContain('10086')
    expect(ids).toContain('qq=10086')
    expect(ids).toContain('alice')
    expect(ids).toContain('userId=alice')
    expect(ids).toContain('bridge-7')
    expect(ids).toContain('sender.id=bridge-7')
    expect(ids.join('\n')).not.toContain('sk-live-secret')
    expect(ids.join('\n')).not.toContain('hunter2')
  })
})
