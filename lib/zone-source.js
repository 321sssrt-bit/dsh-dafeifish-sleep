import { realpathSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isIanaTimeZone } from './schedule.js';
/**
 * Operating-system zone for the third resolution step.
 * `Intl` follows `TZ`, so a bad `TZ` such as `UTC+9` would poison it.
 * In that case read the Linux zoneinfo symlink instead of pretending UTC.
 */
export function operatingSystemTimeZone(env = process.env) {
    const tz = env.TZ?.trim() ?? '';
    if (tz && !isIanaTimeZone(tz))
        return readLinuxZone();
    return intlTimeZone();
}
function intlTimeZone() {
    try {
        const name = Intl.DateTimeFormat().resolvedOptions().timeZone;
        return name && isIanaTimeZone(name) ? name : undefined;
    }
    catch {
        return undefined;
    }
}
function readLinuxZone() {
    try {
        const target = realpathSync('/etc/localtime');
        const marker = `${path.sep}zoneinfo${path.sep}`;
        const index = target.lastIndexOf(marker);
        if (index >= 0) {
            const name = target.slice(index + marker.length);
            if (isIanaTimeZone(name))
                return name;
        }
    }
    catch {
        // The host may not be Linux, or localtime may be a copied file.
    }
    try {
        const text = readFileSync('/etc/timezone', 'utf8').trim();
        if (isIanaTimeZone(text))
            return text;
    }
    catch {
        // Optional on many images.
    }
    return undefined;
}
//# sourceMappingURL=zone-source.js.map