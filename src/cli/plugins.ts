import type { BunPlugin } from 'bun';

import { isBunPlugin } from '../config/schema';
import { BunestError } from '../errors';
import { importDefault } from '../utils/module';

/** The default export may be a plugin or a zero-argument (optionally async) factory. */
async function instantiate(exported: unknown): Promise<unknown> {
    if (typeof exported !== 'function') {
        return exported;
    }

    const created: unknown = await Reflect.apply(exported, undefined, []);

    return created;
}

/** Imports each plugin module, resolved from `cwd`, and validates its plugin. */
export async function loadPlugins(
    specifiers: ReadonlyArray<string>,
    cwd: string,
): Promise<BunPlugin[]> {
    const plugins: BunPlugin[] = [];

    for (const specifier of specifiers) {
        const file = Bun.resolveSync(specifier, cwd);
        const plugin = await instantiate(await importDefault(file));

        if (!isBunPlugin(plugin)) {
            throw new BunestError(`Invalid Bun plugin: ${specifier}`);
        }

        plugins.push(plugin);
    }

    return plugins;
}
