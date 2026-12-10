import type { BuildArtifact } from 'bun';

import type { ResolvedConfig } from '../config/resolve';
import { DEFAULT_EXTERNALS } from '../constants';
import { BunestError } from '../errors';
import { isFile } from '../utils/fs';

export interface BundleOutput {
    artifacts: BuildArtifact[];
    /** Formatted bundler warnings. */
    diagnostics: string[];
}

/**
 * Bundles the application in memory. Nothing is written here, so a compiler
 * error leaves the previous output untouched.
 */
export async function bundle(config: ResolvedConfig): Promise<BundleOutput> {
    if (!(await isFile(config.entry))) {
        throw new BunestError(`Missing entryFile: ${config.entry}`);
    }
    const result = await Bun.build({
        entrypoints: [config.entry],
        root: config.sourceRoot,
        tsconfig: config.tsconfig,
        target: 'bun',
        format: 'esm',
        splitting: true,
        sourcemap: 'linked',
        // Keep `process.env` reads as runtime lookups; never bake build-time secrets in.
        env: 'disable',
        external: [...DEFAULT_EXTERNALS, ...config.external],
        plugins: config.plugins,
        // Nest resolves providers and reflects metadata by class name, so names must survive.
        minify: {
            whitespace: true,
            syntax: true,
            identifiers: false,
            keepNames: true,
        },
        drop: ['debugger'],
        throw: false,
    });
    const diagnostics = result.logs.map((log) => Bun.inspect(log));
    if (!result.success) {
        throw new BunestError(
            diagnostics.join('\n') || `Bundling failed: ${config.entry}`,
        );
    }
    return { artifacts: result.outputs, diagnostics };
}
