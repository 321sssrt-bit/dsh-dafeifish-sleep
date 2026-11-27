import { assertLoaded, readPlain, type PlainConfig } from './config.js'
import { interceptPreStep, type PreStepPayload } from './intercept.js'
import { resolveTimeZone } from './schedule.js'
import { operatingSystemTimeZone } from './zone-source.js'

export { Config } from './config.js'

/** Display name used in diagnostics. The package and the patch id stay `dsh-dafeifish-sleep`. */
export const name = 'DSH 大肥鱼 sleep'

/**
 * `agents` is the host service the agent loop registers its factory on
 * (`ctx.agents` in `@deepseek-ai/dsh-agent-loop`). Waiting for it keeps this
 * row behind the agent registry. The pre-step listener itself is global.
 */
export const inject = ['agents']

interface HostContext {
  on(
    name: 'agent/pre-step',
    listener: (payload: PreStepPayload, next: () => Promise<unknown>) => Promise<unknown>,
  ): () => void
  logger?: {
    warn?: (...args: unknown[]) => void
  }
}

export function apply(ctx: HostContext, config: PlainConfig | Record<string, unknown>): void {
  const initial = readPlain(config)
  assertLoaded(initial)
  resolveTimeZone({
    configured: initial.timezone,
    envTz: process.env.TZ,
    operatingSystemTimeZone: operatingSystemTimeZone(),
  })

  ctx.on('agent/pre-step', async (payload, next) => {
    const current = readPlain(config)
    try {
      return await interceptPreStep(payload, next, current, {
        envTz: process.env.TZ,
        operatingSystemTimeZone: operatingSystemTimeZone(),
        onLogError(error) {
          ctx.logger?.warn?.('[dsh-dafeifish-sleep] 睡眠日志没有写成，这次仍然拒绝回复。', error)
        },
      })
    } catch (error) {
      const messages = payload.messages ?? []
      if (!current.enabled || payload.step > 1 || messages.length === 0) return next()
      ctx.logger?.warn?.('[dsh-dafeifish-sleep] 作息判定失败，这次新轮次被拒绝。', error)
      return { kind: 'reject' }
    }
  })
}
