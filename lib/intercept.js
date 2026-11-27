import { readPlain } from './config.js';
import { collectIdentifiers, matchesAllowList } from './identity.js';
import { appendSleepLog, createSleepRecord, resolveSleepDir } from './log.js';
import { decideAvailability, isIanaTimeZone, resolveTimeZone } from './schedule.js';
/**
 * A new user turn is step 1 (or earlier) with a claimed batch.
 * Official `interception.spec.ts` records `{ step: 1, messages: 1 }` for the
 * opening prompt and `{ step: 2, messages: 0 }` for the tool continuation.
 * Any later step, and any empty claimed batch, is allowed through.
 */
export function isContinuationStep(step, messageCount) {
    return step > 1 || messageCount === 0;
}
export async function interceptPreStep(payload, next, config, environment = {}) {
    const messages = payload.messages ?? [];
    if (!config.enabled || isContinuationStep(payload.step, messages.length)) {
        return next();
    }
    const now = (environment.now ?? (() => new Date()))();
    const timezone = resolveTimeZone({
        configured: config.timezone,
        envTz: environment.envTz,
        operatingSystemTimeZone: environment.operatingSystemTimeZone,
    });
    const availability = decideAvailability({
        now,
        timezone,
        workDays: config.workDays,
        workStart: config.workStart,
        workEnd: config.workEnd,
        holidays: config.holidays,
        forceState: config.forceState,
    });
    const sessionId = typeof payload.agent?.id === 'string' ? payload.agent.id : '';
    const ids = collectIdentifiers({ sessionId, messages });
    if (availability.allow || matchesAllowList(ids, config.allowIds)) {
        return next();
    }
    const record = createSleepRecord({
        now,
        timezone,
        reason: availability.reason,
        detail: availability.detail,
        sessionId,
        ids,
        turn: payload.turn ?? 0,
        step: payload.step,
    });
    try {
        if (environment.writeLog)
            await environment.writeLog(record);
        else
            await appendSleepLog(environment.sleepDir ?? resolveSleepDir(), record);
    }
    catch (error) {
        try {
            environment.onLogError?.(error);
        }
        catch {
            // A broken logger must not turn a silent reject into a crash.
        }
    }
    return { kind: 'reject' };
}
export function snapshotConfig(config) {
    return readPlain(config);
}
export function assertResolvableZone(config, envTz, operatingSystemTimeZone) {
    if (config.timezone.trim() && !isIanaTimeZone(config.timezone)) {
        throw new Error(`时区「${config.timezone}」不是有效的 IANA 时区名。`);
    }
    return resolveTimeZone({
        configured: config.timezone,
        envTz,
        operatingSystemTimeZone,
    });
}
//# sourceMappingURL=intercept.js.map