/** Configuration module looked up in the application directory. */
export const DEFAULT_CONFIG_FILE = 'bunest.config.ts';

/** Nest CLI configuration looked up in the application directory. */
export const DEFAULT_NEST_CONFIG_FILE = 'nest-cli.json';

export const DEFAULT_SOURCE_ROOT = 'src';
export const DEFAULT_ENTRY_FILE = 'main';
export const DEFAULT_OUT_DIR = 'dist';

/**
 * Packages that must be resolved at runtime rather than bundled. Nest relies on
 * singleton metadata registries, so bundling a second copy breaks injection.
 */
export const DEFAULT_EXTERNALS: ReadonlyArray<string> = [
    '@nestjs/*',
    'reflect-metadata',
    'rxjs',
    'rxjs/*',
];

/** Quiet period that coalesces bursts of file-system events into one rebuild. */
export const WATCH_DEBOUNCE_MS = 60;
