import path from 'node:path';

import type { BunPlugin } from 'bun';

import {
    DEFAULT_ENTRY_FILE,
    DEFAULT_OUT_DIR,
    DEFAULT_SOURCE_ROOT,
} from '../constants';
import { BunestError } from '../errors';
import type { Asset, BuildOptions } from '../types';
import {
    assertSafeOutputDir,
    isFile,
    isWithin,
    physicalPath,
} from '../utils/fs';
import { loadBunestConfig, loadNestCliConfig } from './load';
import {
    bunestConfigSchema,
    parseWith,
    type NestCliConfig,
    type NestProject,
} from './schema';

export interface ResolvedAssetRule {
    /** Glob, file or directory relative to the source root. */
    include: string;
    exclude?: string;
    /** Absolute destination root. */
    outDir: string;
}

/** Fully validated build settings with absolute paths. */
export interface ResolvedConfig {
    cwd: string;
    sourceRoot: string;
    entry: string;
    outDir: string;
    /** Where bundled code lands: `outDir` mirrored by the source root's path, e.g. `dist/src`. */
    bundleDir: string;
    assets: ResolvedAssetRule[];
    external: string[];
    plugins: BunPlugin[];
    clean: boolean;
    tsconfig?: string;
}

const SCRIPT_EXTENSION = /\.[cm]?[jt]sx?$/;

/**
 * Merges settings by precedence: build options, then `bunest.config.ts`, then
 * the Nest CLI project, then the Nest CLI workspace root, then defaults.
 * Validates everything that could make a build unsafe before anything is written.
 */
export async function resolveConfig(
    options: BuildOptions = {},
): Promise<ResolvedConfig> {
    const { cwd: directory, config: configFile, ...overrides } = options;
    const cwd = path.resolve(directory ?? '.');
    const settings = {
        ...(await loadBunestConfig(cwd, configFile)),
        ...parseWith(
            bunestConfigSchema,
            definedEntries(overrides),
            'Invalid build options',
        ),
    };

    const nest = await loadNestCliConfig(cwd, settings.nestConfig);
    const project = selectProject(nest, settings.project);
    const compiler = { ...nest.compilerOptions, ...project?.compilerOptions };

    const sourceRoot = path.resolve(
        cwd,
        settings.sourceRoot ??
            project?.sourceRoot ??
            nest.sourceRoot ??
            DEFAULT_SOURCE_ROOT,
    );
    if (!isWithin(cwd, sourceRoot)) {
        throw new BunestError(
            'sourceRoot must be inside the project directory',
        );
    }

    const entry = resolveEntry(
        sourceRoot,
        settings.entryFile ??
            project?.entryFile ??
            nest.entryFile ??
            DEFAULT_ENTRY_FILE,
    );
    const outDir = path.resolve(cwd, settings.outDir ?? DEFAULT_OUT_DIR);
    const assets = resolveAssetRules(
        settings.assets ?? compiler.assets ?? [],
        cwd,
        outDir,
    );
    await assertSafeDestinations(
        [outDir, ...assets.map((rule) => rule.outDir)],
        cwd,
        sourceRoot,
    );

    return {
        cwd,
        sourceRoot,
        entry,
        outDir,
        bundleDir: path.join(outDir, path.relative(cwd, sourceRoot)),
        assets,
        external: [...(settings.external ?? [])],
        plugins: [...(settings.plugins ?? [])],
        clean: settings.clean ?? compiler.deleteOutDir ?? false,
        tsconfig: await resolveTsconfig(
            cwd,
            settings.tsconfig ?? compiler.tsConfigPath,
        ),
    };
}

/** Drops `undefined` values so unset options do not mask configuration-file values. */
function definedEntries(object: object): Record<string, unknown> {
    return Object.fromEntries(
        Object.entries(object).filter(([, value]) => value !== undefined),
    );
}

function selectProject(
    nest: NestCliConfig,
    name: string | undefined,
): NestProject | undefined {
    if (name === undefined) {
        return undefined;
    }
    const project = nest.projects?.[name];
    if (!project) {
        throw new BunestError(`Unknown Nest project: ${name}`);
    }
    return project;
}

function resolveEntry(sourceRoot: string, name: string): string {
    const entry = path.resolve(
        sourceRoot,
        SCRIPT_EXTENSION.test(name) ? name : `${name}.ts`,
    );
    if (!isWithin(sourceRoot, entry)) {
        throw new BunestError('entryFile must be inside sourceRoot');
    }
    return entry;
}

function resolveAssetRules(
    assets: ReadonlyArray<Asset>,
    cwd: string,
    outDir: string,
): ResolvedAssetRule[] {
    return assets.map((asset) => {
        const {
            include,
            exclude,
            outDir: ruleOutDir,
        } = typeof asset === 'string' ? { include: asset } : asset;
        if (path.isAbsolute(include) || include.split(/[\\/]/).includes('..')) {
            throw new BunestError(
                `Asset include must be relative to sourceRoot: ${include}`,
            );
        }
        return {
            include,
            exclude,
            outDir: path.resolve(cwd, ruleOutDir ?? outDir),
        };
    });
}

/** Checks destinations both as written and through any links in their paths. */
async function assertSafeDestinations(
    destinations: string[],
    cwd: string,
    sourceRoot: string,
): Promise<void> {
    const [physicalCwd, physicalSource] = await Promise.all([
        physicalPath(cwd),
        physicalPath(sourceRoot),
    ]);
    for (const dir of new Set(destinations)) {
        assertSafeOutputDir(dir, cwd, sourceRoot);
        assertSafeOutputDir(
            await physicalPath(dir),
            physicalCwd,
            physicalSource,
        );
    }
}

async function resolveTsconfig(
    cwd: string,
    file: string | undefined,
): Promise<string | undefined> {
    if (!file) {
        return undefined;
    }
    const tsconfig = path.resolve(cwd, file);
    if (!(await isFile(tsconfig))) {
        throw new BunestError(`Missing tsconfig: ${file}`);
    }
    return tsconfig;
}
