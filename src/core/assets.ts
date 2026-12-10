import path from 'node:path';

import type { ResolvedAssetRule, ResolvedConfig } from '../config/resolve';
import { BunestError } from '../errors';
import { isDirectory, isWithin, toPosix } from '../utils/fs';

export interface CollectedAssets {
    /** Absolute target path mapped to its absolute source path. */
    files: Map<string, string>;
    /** Rules that matched no files. */
    warnings: string[];
}

const GLOB_SYNTAX = /[!*?[\]{}]/;

/** Expands every asset rule against the source root, keeping paths relative to it. */
export async function collectAssets(
    config: ResolvedConfig,
): Promise<CollectedAssets> {
    const files = new Map<string, string>();
    const warnings: string[] = [];
    for (const rule of config.assets) {
        let matched = false;
        for await (const name of matchRule(config.sourceRoot, rule)) {
            const source = path.resolve(config.sourceRoot, name);
            const target = path.resolve(rule.outDir, name);
            if (
                !isWithin(config.sourceRoot, source) ||
                !isWithin(rule.outDir, target)
            ) {
                throw new BunestError(`Asset escapes its directory: ${name}`);
            }
            const previous = files.get(target);
            if (previous !== undefined && previous !== source) {
                throw new BunestError(`Conflicting assets: ${target}`);
            }
            files.set(target, source);
            matched = true;
        }
        if (!matched) {
            warnings.push(`No assets matched ${rule.include}`);
        }
    }
    return { files, warnings };
}

/** Yields matching file names relative to the source root. */
async function* matchRule(
    sourceRoot: string,
    rule: ResolvedAssetRule,
): AsyncGenerator<string> {
    const pattern = await toGlob(sourceRoot, toPosix(rule.include));
    const exclude = rule.exclude ? new Bun.Glob(rule.exclude) : undefined;
    const matches = new Bun.Glob(pattern).scan({
        cwd: sourceRoot,
        dot: true,
        onlyFiles: true,
    });
    for await (const name of matches) {
        if (!exclude?.match(toPosix(name))) {
            yield name;
        }
    }
}

/** A plain directory name means "everything inside it", as in the Nest CLI. */
async function toGlob(sourceRoot: string, include: string): Promise<string> {
    if (
        !GLOB_SYNTAX.test(include) &&
        (await isDirectory(path.join(sourceRoot, include)))
    ) {
        return path.posix.join(include, '**/*');
    }
    return include;
}
