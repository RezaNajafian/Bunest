import { lstat, realpath, stat } from 'node:fs/promises';
import path from 'node:path';

import { BunestError } from '../errors';

function isNotFound(error: unknown): boolean {
    return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

/** Whether `child` is `parent` itself or a path beneath it (lexically). */
export function isWithin(parent: string, child: string): boolean {
    const relative = path.relative(parent, child);

    return (
        relative !== '..' &&
        !relative.startsWith(`..${path.sep}`) &&
        !path.isAbsolute(relative)
    );
}

/** `Bun.file().exists()` is false for directories, so this only matches files. */
export function isFile(file: string): Promise<boolean> {
    return Bun.file(file).exists();
}

/** Bun recommends `node:fs` for directories; `Bun.file` models files only. */
export async function isDirectory(file: string): Promise<boolean> {
    const stats = await stat(file, { throwIfNoEntry: false });

    return stats?.isDirectory() ?? false;
}

/**
 * Resolves symlinks and junctions, including those in ancestors of a path that
 * does not exist yet: a first build can write through a linked parent directory.
 */
export async function physicalPath(file: string): Promise<string> {
    try {
        return await realpath(file);
    } catch (error) {
        const parent = path.dirname(file);

        if (parent === file || !isNotFound(error)) {
            throw error;
        }

        const stats = await lstat(file, { throwIfNoEntry: false });

        if (stats?.isSymbolicLink()) {
            throw new BunestError(`Dangling output link: ${file}`, {
                cause: error,
            });
        }

        return path.join(await physicalPath(parent), path.basename(file));
    }
}

/** Rejects output directories that would let cleaning delete the project or its sources. */
export function assertSafeOutputDir(
    dir: string,
    projectRoot: string,
    sourceRoot: string,
): void {
    if (
        isWithin(dir, projectRoot) ||
        isWithin(dir, sourceRoot) ||
        isWithin(sourceRoot, dir)
    ) {
        throw new BunestError(
            `Unsafe output directory (overlaps the project root or source tree): ${dir}`,
        );
    }
}

/**
 * Normalizes Windows separators so glob patterns, matches and log output are
 * consistent. Extended-length paths (`\\?\…`) must keep their backslashes.
 */
export function toPosix(file: string): string {
    if (file.startsWith('\\\\?\\')) {
        return file;
    }

    return file.replaceAll('\\', '/');
}

/** A forward-slash relative path for display. */
export function displayPath(from: string, to: string): string {
    return toPosix(path.relative(from, to));
}
