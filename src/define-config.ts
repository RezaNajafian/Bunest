import type { BunestConfig } from './types';

/**
 * Types a `bunest.config.ts` default export, with editor completion and
 * checking. Returns the configuration unchanged.
 *
 * @example
 * import { defineConfig } from 'bunest';
 *
 * export default defineConfig({
 *     clean: true,
 *     assets: ['i18n/**\/*'],
 * });
 */
export function defineConfig(config: BunestConfig): BunestConfig {
    return config;
}
