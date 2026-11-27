/**
 * Pure working-hours decision. Callers inject the instant, the resolved IANA
 * zone, and the schedule. Nothing here reads the real clock or a DSH process.
 */
export declare const DEFAULT_WORK_DAYS: readonly [1, 2, 3, 4, 5];
export declare const DEFAULT_WORK_START = "09:00";
export declare const DEFAULT_WORK_END = "18:00";
export type ForceState = 'auto' | 'force-awake' | 'force-sleep';
export interface ScheduleInput {
    /** Instant to judge. Tests pass a fixed Date. */
    now: Date;
    /** Already resolved IANA time zone. */
    timezone: string;
    /** ISO weekdays, Monday is 1 and Sunday is 7. */
    workDays: readonly number[];
    /** Inclusive start, `HH:mm`. */
    workStart: string;
    /** Exclusive end, `HH:mm`. 18:00:00 is already off. */
    workEnd: string;
    /** Calendar dates `YYYY-MM-DD` in `timezone`. The whole local day is off. */
    holidays: readonly string[];
    forceState: ForceState;
}
export interface ZonedParts {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
    /** ISO weekday, Monday is 1 and Sunday is 7. */
    weekday: number;
    /** `YYYY-MM-DD` in the plugin zone. */
    date: string;
    /** `HH:mm:ss` in the plugin zone. */
    time: string;
}
export interface Availability {
    /** Whether a new user turn may be answered. */
    allow: boolean;
    /** Stable reason code written to the sleep log. */
    reason: string;
    /** One sentence a person can read in the sleep log. */
    detail: string;
    timezone: string;
    localDate: string;
    localTime: string;
    weekday: number;
}
export declare function isIanaTimeZone(name: string): boolean;
export interface TimeZoneSources {
    /** Configured IANA name. Empty means "not set". */
    configured?: string;
    /** `TZ` environment value. Invalid offsets fall through. */
    envTz?: string;
    /** Operating-system IANA zone, used only after the two steps above miss. */
    operatingSystemTimeZone?: string;
}
/**
 * Resolve the zone in the required order: config, then `TZ`, then the OS.
 * A configured name that is not a real IANA zone fails. A bad `TZ` does not
 * fail by itself; the next source is tried. Nothing silently becomes UTC.
 */
export declare function resolveTimeZone(sources: TimeZoneSources): string;
export declare function zonedParts(instant: Date, timeZone: string): ZonedParts;
export declare function formatZonedStamp(instant: Date, timeZone: string): string;
export declare function decideAvailability(input: ScheduleInput): Availability;
//# sourceMappingURL=schedule.d.ts.map