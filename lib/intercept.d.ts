import { type PlainConfig } from './config.js';
import { type SleepLogRecord } from './log.js';
/**
 * A new user turn is step 1 (or earlier) with a claimed batch.
 * Official `interception.spec.ts` records `{ step: 1, messages: 1 }` for the
 * opening prompt and `{ step: 2, messages: 0 }` for the tool continuation.
 * Any later step, and any empty claimed batch, is allowed through.
 */
export declare function isContinuationStep(step: number, messageCount: number): boolean;
export interface PreStepMessage {
    source?: unknown;
    content?: unknown;
}
export interface PreStepPayload {
    agent?: {
        id?: unknown;
    };
    messages?: readonly PreStepMessage[];
    turn?: number;
    step: number;
}
export interface InterceptEnvironment {
    now?: () => Date;
    envTz?: string;
    operatingSystemTimeZone?: string;
    sleepDir?: string;
    writeLog?: (record: SleepLogRecord) => void | Promise<void>;
    onLogError?: (error: unknown) => void;
}
export type AllowDecision = {
    kind: 'enter';
    messages: PreStepMessage[];
};
export type RejectDecision = {
    kind: 'reject';
};
export declare function interceptPreStep(payload: PreStepPayload, next: () => Promise<unknown>, config: PlainConfig, environment?: InterceptEnvironment): Promise<unknown>;
export declare function snapshotConfig(config: PlainConfig | Record<string, unknown>): PlainConfig;
export declare function assertResolvableZone(config: PlainConfig, envTz: string | undefined, operatingSystemTimeZone: string | undefined): string;
//# sourceMappingURL=intercept.d.ts.map