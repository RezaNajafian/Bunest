import path from 'node:path';

import type { BunFile } from 'bun';

import { DEFAULT_CONFIG_FILE, DEFAULT_NEST_CONFIG_FILE } from '../constants';
import { BunestError } from '../errors';
import { importDefault } from '../utils/module';
import {
    parseWith,
    nestCliSchema,
    bunestConfigSchema,
    type NestCliConfig,
    type ParsedBunestConfig,
} from './schema';

async function readJson(file: BunFile, filename: string): Promise<unknown> {
    try {
        return (await file.json()) as unknown;
    } catch (error) {
        throw new BunestError(`Cannot read ${filename}: ${String(error)}`, {
            cause: error,
        });
    }
}

/**
 * Loads the default export of the Bunest configuration module.
 * An explicitly named file must exist; the default file is optional.
 */
export async function loadBunestConfig(
    cwd: string,
    file?: string,
): Promise<ParsedBunestConfig> {
    const modulePath = path.resolve(cwd, file ?? DEFAULT_CONFIG_FILE);

    if (!file && !(await Bun.file(modulePath).exists())) {
        return {};
    }

    const config = await importDefault(modulePath);

    return parseWith(bunestConfigSchema, config, modulePath);
}

/**
 * Reads the Nest CLI configuration.
 * An explicitly named file must exist; the default file is optional.
 */
export async function loadNestCliConfig(
    cwd: string,
    file?: string,
): Promise<NestCliConfig> {
    const filename = path.resolve(cwd, file ?? DEFAULT_NEST_CONFIG_FILE);
    const handle = Bun.file(filename);

    if (!file && !(await handle.exists())) {
        return {};
    }

    const json = await readJson(handle, filename);

    return parseWith(nestCliSchema, json, filename);
}
