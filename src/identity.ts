/**
 * Identifiers a host can paste into `allowIds`. Matching is exact.
 * The local window is not special: a thin `{ kind: 'user' }` source only
 * contributes that kind plus the session id.
 */

const MAX_ID_LENGTH = 200
const SECRET_KEY = /(token|secret|password|passwd|authorization|cookie|api[_-]?key|credential|private[_-]?key)/i
const SECRET_VALUE = /^(?:sk-|ghp_|github_pat_|xox[baprs]-|Bearer\s+|eyJ)/

export interface IdentityMessage {
  source?: unknown
}

export function collectIdentifiers(input: {
  sessionId?: unknown
  messages?: ReadonlyArray<IdentityMessage | null | undefined>
}): string[] {
  const ids: string[] = []
  const seen = new Set<string>()
  const add = (value: string) => {
    const text = value.trim()
    if (!text || text.length > MAX_ID_LENGTH || seen.has(text) || looksSecret(text)) return
    seen.add(text)
    ids.push(text)
  }
  if (typeof input.sessionId === 'string' || (typeof input.sessionId === 'number' && Number.isFinite(input.sessionId))) {
    add(String(input.sessionId))
  }
  for (const message of input.messages ?? []) {
    if (!message?.source || typeof message.source !== 'object') continue
    collectSource(message.source as Record<string, unknown>, add, 0)
  }
  return ids
}

export function matchesAllowList(ids: readonly string[], allowIds: readonly string[]): boolean {
  if (allowIds.length === 0 || ids.length === 0) return false
  const allowed = new Set(allowIds)
  return ids.some(id => allowed.has(id))
}

function collectSource(source: Record<string, unknown>, add: (value: string) => void, depth: number): void {
  if (typeof source.kind === 'string') add(source.kind)
  for (const [key, value] of Object.entries(source)) {
    if (key === 'kind' || key === 'form' || key === 'summary' || key === 'sections') continue
    if (SECRET_KEY.test(key)) continue
    if (typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))) {
      addPair(add, key, String(value))
    } else if (depth < 1 && value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [childKey, child] of Object.entries(value as Record<string, unknown>)) {
        if (SECRET_KEY.test(childKey) || childKey === 'form' || childKey === 'summary') continue
        if (typeof child === 'string' || (typeof child === 'number' && Number.isFinite(child))) {
          addPair(add, `${key}.${childKey}`, String(child))
        }
      }
    }
  }
}

function addPair(add: (value: string) => void, key: string, text: string): void {
  if (looksSecret(text)) return
  add(text)
  add(`${key}=${text}`)
}

function looksSecret(value: string): boolean {
  if (SECRET_VALUE.test(value)) return true
  return value.length >= 40 && /^[A-Za-z0-9+/=_-]+$/.test(value) && !value.includes('=')
}
