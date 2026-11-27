import { appendFile, mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { formatZonedStamp } from './schedule.js';
export function resolveSleepDir(env = process.env, homeDir = os.homedir()) {
    const configured = env.DSH_HOME;
    const root = configured && configured.trim() ? configured.trim() : path.join(homeDir, '.dsh');
    return path.join(root, 'dafeifish-sleep');
}
export function createSleepRecord(input) {
    return {
        time: formatZonedStamp(input.now, input.timezone),
        timezone: input.timezone,
        reason: input.reason,
        detail: input.detail,
        sessionId: input.sessionId,
        ids: [...input.ids],
        turn: input.turn,
        step: input.step,
    };
}
/** Append one JSON line. The caller must catch failures; this function may throw. */
export async function appendSleepLog(directory, record) {
    await mkdir(directory, { recursive: true });
    await appendFile(path.join(directory, 'sleep.jsonl'), `${JSON.stringify(record)}\n`, 'utf8');
}
//# sourceMappingURL=log.js.map