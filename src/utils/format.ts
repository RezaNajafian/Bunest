const BYTE_UNITS = ['B', 'kB', 'MB', 'GB'] as const;
const KILO = 1000;

/** Formats a byte count with SI units, e.g. `42.3 kB`. */
export function formatBytes(bytes: number): string {
    let value = bytes;
    let unit = 0;

    while (value >= KILO && unit < BYTE_UNITS.length - 1) {
        value /= KILO;
        unit += 1;
    }

    const digits = unit === 0 ? 0 : 1;

    return `${value.toFixed(digits)} ${BYTE_UNITS[unit] ?? 'B'}`;
}

/** Formats a duration in milliseconds, e.g. `13ms` or `1.42s`. */
export function formatDuration(milliseconds: number): string {
    if (milliseconds < KILO) {
        return `${Math.round(milliseconds)}ms`;
    }

    return `${(milliseconds / KILO).toFixed(2)}s`;
}
