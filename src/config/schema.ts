import type { BunPlugin } from 'bun';
import * as z from 'zod';

import { BunestError } from '../errors';
import type { BunestConfig } from '../types';

const nonEmpty = z
    .string()
    .regex(/\S/u, 'Expected a non-empty path or pattern');

/** Nest CLI files may carry extra keys, so object schemas tolerate them. */
const assetSchema = z.union([
    nonEmpty,
    z.looseObject({
        include: nonEmpty,
        exclude: nonEmpty.optional(),
        outDir: nonEmpty.optional(),
        watchAssets: z.boolean().optional(),
    }),
]);

/** The subset of a Nest CLI project that affects bundling. */
const nestProjectSchema = z.looseObject({
    sourceRoot: nonEmpty.optional(),
    entryFile: nonEmpty.optional(),
    compilerOptions: z
        .looseObject({
            assets: z.array(assetSchema).optional(),
            deleteOutDir: z.boolean().optional(),
            tsConfigPath: nonEmpty.optional(),
            watchAssets: z.boolean().optional(),
        })
        .optional(),
});

export const nestCliSchema = nestProjectSchema.extend({
    projects: z.record(z.string(), nestProjectSchema).optional(),
});

export type NestCliConfig = z.output<typeof nestCliSchema>;
export type NestProject = z.output<typeof nestProjectSchema>;

export function isBunPlugin(value: unknown): value is BunPlugin {
    return (
        typeof value === 'object' &&
        value !== null &&
        'setup' in value &&
        typeof value.setup === 'function'
    );
}

/** Bunest settings. Strict, so typos fail instead of being silently ignored. */
export const bunestConfigSchema = z.strictObject({
    nestConfig: nonEmpty.optional(),
    sourceRoot: nonEmpty.optional(),
    assets: z.array(assetSchema).optional(),
    project: nonEmpty.optional(),
    entryFile: nonEmpty.optional(),
    outDir: nonEmpty.optional(),
    tsconfig: nonEmpty.optional(),
    clean: z.boolean().optional(),
    external: z.array(nonEmpty).optional(),
    plugins: z
        .array(z.custom<BunPlugin>(isBunPlugin, 'Expected a Bun plugin'))
        .optional(),
}) satisfies z.ZodType<BunestConfig>;

export type ParsedBunestConfig = z.output<typeof bunestConfigSchema>;

/** Validates `input`, reporting failures against `source` (a file name or description). */
export function parseWith<Output>(
    schema: z.ZodType<Output>,
    input: unknown,
    source: string,
): Output {
    const result = schema.safeParse(input);

    if (!result.success) {
        throw new BunestError(`${source}\n${z.prettifyError(result.error)}`);
    }

    return result.data;
}
