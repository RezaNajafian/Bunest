import { chmod, rm } from 'node:fs/promises';
import path from 'node:path';

import { $ } from 'bun';

const root = path.resolve(import.meta.dir, '..');
const sourceDir = path.join(root, 'src');
const outDir = path.join(root, 'dist');

/** Relative specifiers without an extension, e.g. `from './types'`. */
const EXTENSIONLESS_SPECIFIER =
    /(from\s+['"])(\.\.?\/[^'"]+?)(?<!\.js)(['"])/gu;

/**
 * Sources import without extensions (bundler resolution). Published ESM
 * declarations need explicit `.js` specifiers so that consumers using
 * `node16`/`nodenext` resolution can follow them too.
 */
async function addDeclarationExtensions(): Promise<void> {
    const glob = new Bun.Glob('**/*.d.ts');

    for await (const name of glob.scan({ cwd: outDir })) {
        const file = Bun.file(path.join(outDir, name));
        const source = await file.text();
        const rewritten = source.replaceAll(
            EXTENSIONLESS_SPECIFIER,
            '$1$2.js$3',
        );

        if (rewritten !== source) {
            await Bun.write(file, rewritten);
        }
    }
}

await rm(outDir, { force: true, recursive: true });

// Bun.build throws on failure by default, so nothing partial is left behind.
await Bun.build({
    entrypoints: ['index.ts', 'cli.ts'].map((name) =>
        path.join(sourceDir, name),
    ),
    root: sourceDir,
    outdir: outDir,
    target: 'bun',
    format: 'esm',
    packages: 'external',
    splitting: true,
});
await chmod(path.join(outDir, 'cli.js'), 0o755);

await $`tsc -p tsconfig.build.json`.cwd(root);
await addDeclarationExtensions();
