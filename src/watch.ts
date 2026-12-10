import { watch as watchFiles } from 'node:fs';

import { build } from './build';
import { resolveConfig } from './config/resolve';
import { WATCH_DEBOUNCE_MS } from './constants';
import type { BuildResult, WatchOptions } from './types';

/**
 * Builds immediately, then again after each burst of changes under the source root.
 * Builds run one at a time; resolves after the signal aborts and the active build finishes.
 */
export async function watch(options: WatchOptions): Promise<void> {
    const { signal, onBuild, onError, ...buildOptions } = options;
    if (signal.aborted) {
        return;
    }
    const { sourceRoot } = await resolveConfig(buildOptions);

    let dirty = true;
    let watcherError: Error | undefined;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    let wake: (() => void) | undefined;
    const notify = () => wake?.();

    const watcher = watchFiles(sourceRoot, { recursive: true }, () => {
        clearTimeout(debounce);
        debounce = setTimeout(() => {
            dirty = true;
            notify();
        }, WATCH_DEBOUNCE_MS);
    });
    watcher.on('error', (error) => {
        watcherError = error;
        notify();
    });
    signal.addEventListener('abort', notify);

    try {
        while (!signal.aborted) {
            if (watcherError) {
                throw watcherError;
            }
            if (!dirty) {
                await new Promise<void>((resolve) => (wake = resolve));
                wake = undefined;
                continue;
            }
            dirty = false;
            let result: BuildResult;
            try {
                result = await build(buildOptions);
            } catch (error) {
                if (!onError) {
                    throw error;
                }
                onError(error);
                continue;
            }
            onBuild?.(result);
        }
    } finally {
        clearTimeout(debounce);
        watcher.close();
        signal.removeEventListener('abort', notify);
    }
}
