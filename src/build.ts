import { resolveConfig } from './config/resolve';
import { collectAssets } from './core/assets';
import { bundle } from './core/bundle';
import { assertContained, planOutput, writeOutput } from './core/output';
import type { BuildOptions, BuildResult } from './types';

const NANOSECONDS_PER_MILLISECOND = 1e6;

/**
 * Builds a Nest application for Bun.
 *
 * Every step that can fail (configuration, compilation, asset matching and
 * path safety) runs before the output directory is cleaned or written.
 */
export async function build(options: BuildOptions = {}): Promise<BuildResult> {
    const start = Bun.nanoseconds();
    const config = await resolveConfig(options);
    const { artifacts, diagnostics } = await bundle(config);
    const assets = await collectAssets(config);
    const plan = planOutput(config, artifacts, assets.files);

    await assertContained(config, plan.files.keys());
    await writeOutput(config, plan);

    const size = artifacts
        .filter((artifact) => artifact.kind !== 'sourcemap')
        .reduce((total, artifact) => total + artifact.size, 0);

    return {
        entrypoint: plan.entrypoint,
        assets: assets.files.size,
        warnings: [...diagnostics, ...assets.warnings],
        size,
        duration: (Bun.nanoseconds() - start) / NANOSECONDS_PER_MILLISECOND,
    };
}
