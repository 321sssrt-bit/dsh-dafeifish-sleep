/**
 * Schemastery config. Every field is volatile so the generated settings page
 * can edit it, and each pre-step reads the current value with `.get()`.
 */
import Schema from '@deepseek-ai/schemastery';
import { type ForceState } from './schedule.js';
export interface PlainConfig {
    enabled: boolean;
    timezone: string;
    workDays: number[];
    workStart: string;
    workEnd: string;
    holidays: string[];
    allowIds: string[];
    forceState: ForceState;
}
export declare const Config: Schema<Schemastery.ObjectS<NoInfer<{
    enabled: Schema<boolean, boolean, "volatile-defined">;
    timezone: Schema<string, string, "volatile-defined">;
    workDays: Schema<NoInfer<number[]>, NoInfer<number[]>, "volatile-defined">;
    workStart: Schema<string, string, "volatile-defined">;
    workEnd: Schema<string, string, "volatile-defined">;
    holidays: Schema<NoInfer<string[]>, NoInfer<string[]>, "volatile-defined">;
    allowIds: Schema<NoInfer<string[]>, NoInfer<string[]>, "volatile-defined">;
    forceState: Schema<"auto" | "force-awake" | "force-sleep", "auto" | "force-awake" | "force-sleep", "volatile-defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    enabled: Schema<boolean, boolean, "volatile-defined">;
    timezone: Schema<string, string, "volatile-defined">;
    workDays: Schema<NoInfer<number[]>, NoInfer<number[]>, "volatile-defined">;
    workStart: Schema<string, string, "volatile-defined">;
    workEnd: Schema<string, string, "volatile-defined">;
    holidays: Schema<NoInfer<string[]>, NoInfer<string[]>, "volatile-defined">;
    allowIds: Schema<NoInfer<string[]>, NoInfer<string[]>, "volatile-defined">;
    forceState: Schema<"auto" | "force-awake" | "force-sleep", "auto" | "force-awake" | "force-sleep", "volatile-defined">;
}>>, "plain">;
export interface VolatileValue<T> {
    get(): T;
}
export declare function readPlain(config: PlainConfig | Record<string, unknown>): PlainConfig;
/**
 * Run the schema and the extra checks that must fail while the plugin loads.
 * Cordis already runs the schema before `apply`; tests and `apply` both use
 * `assertLoaded` so a bad zone or calendar date cannot start quietly.
 */
export declare function loadConfig(input?: unknown): PlainConfig;
export declare function assertLoaded(config: PlainConfig): void;
export declare function isRealCalendarDate(value: string): boolean;
//# sourceMappingURL=config.d.ts.map