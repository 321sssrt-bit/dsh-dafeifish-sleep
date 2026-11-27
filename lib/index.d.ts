import { type PlainConfig } from './config.js';
import { type PreStepPayload } from './intercept.js';
export { Config } from './config.js';
/** Display name used in diagnostics. The package and the patch id stay `dsh-dafeifish-sleep`. */
export declare const name = "DSH \u5927\u80A5\u9C7C sleep";
/**
 * `agents` is the host service the agent loop registers its factory on
 * (`ctx.agents` in `@deepseek-ai/dsh-agent-loop`). Waiting for it keeps this
 * row behind the agent registry. The pre-step listener itself is global.
 */
export declare const inject: string[];
interface HostContext {
    on(name: 'agent/pre-step', listener: (payload: PreStepPayload, next: () => Promise<unknown>) => Promise<unknown>): () => void;
    logger?: {
        warn?: (...args: unknown[]) => void;
    };
}
export declare function apply(ctx: HostContext, config: PlainConfig | Record<string, unknown>): void;
//# sourceMappingURL=index.d.ts.map