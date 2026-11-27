export interface SleepLogRecord {
    time: string;
    timezone: string;
    reason: string;
    detail: string;
    sessionId: string;
    ids: string[];
    turn: number;
    step: number;
}
export declare function resolveSleepDir(env?: NodeJS.ProcessEnv, homeDir?: string): string;
export declare function createSleepRecord(input: {
    now: Date;
    timezone: string;
    reason: string;
    detail: string;
    sessionId: string;
    ids: readonly string[];
    turn: number;
    step: number;
}): SleepLogRecord;
/** Append one JSON line. The caller must catch failures; this function may throw. */
export declare function appendSleepLog(directory: string, record: SleepLogRecord): Promise<void>;
//# sourceMappingURL=log.d.ts.map