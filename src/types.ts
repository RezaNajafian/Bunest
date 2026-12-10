import type { BunPlugin } from 'bun';

/**
 * A Nest CLI asset rule. A string is shorthand for `{ include }`.
 * Paths and patterns are relative to `sourceRoot`; `outDir` is relative to the application.
 */
export type Asset =
    | string
    | {
          include: string;
          exclude?: string;
          outDir?: string;
          /** Accepted for Nest CLI compatibility; watch mode always tracks the whole source tree. */
          watchAssets?: boolean;
      };

/** Settings accepted by `bunest.config.ts`. Each overrides the matching Nest CLI setting. */
export interface BunestConfig {
    /** Nest CLI configuration file, relative to the application. Defaults to `nest-cli.json`. */
    nestConfig?: string;
    /** Source directory, relative to the application. Defaults to `src`. */
    sourceRoot?: string;
    /** Asset rules. Replaces the Nest CLI list. */
    assets?: ReadonlyArray<Asset>;
    /** Named application in a Nest CLI workspace. */
    project?: string;
    /** Entry file relative to `sourceRoot`. Defaults to `main`. */
    entryFile?: string;
    /** Output directory, relative to the application. Defaults to `dist`. */
    outDir?: string;
    /** TypeScript configuration, relative to the application. */
    tsconfig?: string;
    /** Remove previous output after compilation and validation succeed. */
    clean?: boolean;
    /** Additional package specifiers to leave for the runtime. */
    external?: ReadonlyArray<string>;
    /** Bun plugin instances applied to the bundle. */
    plugins?: ReadonlyArray<BunPlugin>;
}

/** Options for {@link build}. Defined values override `bunest.config.ts`. */
export interface BuildOptions extends BunestConfig {
    /** Application directory. Defaults to the current working directory. */
    cwd?: string;
    /** Configuration module relative to `cwd`. Defaults to `bunest.config.ts` when present. */
    config?: string;
}

export interface BuildResult {
    /** Absolute path of the bundled entrypoint. */
    entrypoint: string;
    /** Number of asset files copied. */
    assets: number;
    /** Bundler diagnostics and asset rules that matched nothing. */
    warnings: string[];
    /** Total bytes of bundled code, excluding source maps. */
    size: number;
    /** Wall-clock build time in milliseconds. */
    duration: number;
}

/** Options for {@link watch}. */
export interface WatchOptions extends BuildOptions {
    /** Stops watching. Any in-flight build completes before `watch` resolves. */
    signal: AbortSignal;
    onBuild?: (result: BuildResult) => void;
    /** Receives build errors. Without it, the first failed build rejects `watch`. */
    onError?: (error: unknown) => void;
}
