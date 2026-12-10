import { rm } from 'node:fs/promises';
import path from 'node:path';

import type { BuildArtifact } from 'bun';

import type { ResolvedConfig } from '../config/resolve';
import { BunestError } from '../errors';
import { isWithin, physicalPath } from '../utils/fs';

export interface OutputPlan {
    /** Absolute path of the bundled entrypoint. */
    entrypoint: string;
    /** Absolute target path mapped to its contents. */
    files: Map<string, Blob>;
}

/** Maps bundle artifacts and assets to their destinations, rejecting collisions. */
export function planOutput(
    config: ResolvedConfig,
    artifacts: ReadonlyArray<BuildArtifact>,
    assets: ReadonlyMap<string, string>,
): OutputPlan {
    const files = new Map<string, Blob>();
    let entrypoint: string | undefined;
    for (const artifact of artifacts) {
        const target = path.resolve(config.bundleDir, artifact.path);
        if (!isWithin(config.bundleDir, target)) {
            throw new BunestError(`Unexpected artifact path: ${artifact.path}`);
        }
        files.set(target, artifact);
        if (artifact.kind === 'entry-point') {
            entrypoint = target;
        }
    }
    if (!entrypoint) {
        throw new BunestError(`Bun produced no entrypoint for ${config.entry}`);
    }
    for (const [target, source] of assets) {
        if (files.has(target)) {
            throw new BunestError(
                `Asset would overwrite bundle output: ${target}`,
            );
        }
        files.set(target, Bun.file(source));
    }
    return { entrypoint, files };
}

/**
 * Ensures no write follows a link out of its output root. A root directory may
 * itself be a link; links nested inside it must stay within its real location.
 */
export async function assertContained(
    config: ResolvedConfig,
    targets: Iterable<string>,
): Promise<void> {
    const dirs = new Set([
        config.outDir,
        ...config.assets.map((rule) => rule.outDir),
    ]);
    const roots = await Promise.all(
        [...dirs].map(async (dir) => ({ dir, real: await physicalPath(dir) })),
    );
    for (const target of targets) {
        const real = await physicalPath(target);
        const contained = roots.some(
            (root) => isWithin(root.dir, target) && isWithin(root.real, real),
        );
        if (!contained) {
            throw new BunestError(`Output escapes its destination: ${target}`);
        }
    }
}

/** Optionally clears the main output directory, then writes every planned file. */
export async function writeOutput(
    config: ResolvedConfig,
    plan: OutputPlan,
): Promise<void> {
    if (config.clean) {
        await rm(config.outDir, { recursive: true, force: true });
    }
    // Targets are distinct, and Bun.write creates missing parent directories.
    await Promise.all(
        [...plan.files].map(([target, contents]) =>
            Bun.write(target, contents),
        ),
    );
}
