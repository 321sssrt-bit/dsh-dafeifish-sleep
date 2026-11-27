/**
 * Operating-system zone for the third resolution step.
 * `Intl` follows `TZ`, so a bad `TZ` such as `UTC+9` would poison it.
 * In that case read the Linux zoneinfo symlink instead of pretending UTC.
 */
export declare function operatingSystemTimeZone(env?: NodeJS.ProcessEnv): string | undefined;
//# sourceMappingURL=zone-source.d.ts.map