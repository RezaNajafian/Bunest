import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

/**
 * End-to-end check of a packed tarball: verifies its contents, installs it into a
 * fresh Nest application, typechecks the public declarations, then builds the app
 * through both the CLI and the API and runs the results.
 *
 * Usage: bun scripts/test-package.ts bunest.tgz
 */
import { $ } from 'bun';

import manifest from '../package.json';

const EXPECTED_OUTPUT = 'hello from Nest';
const CONSUMER_DEPENDENCIES = new Set([
    '@types/bun',
    'typescript',
    '@nestjs/common',
    '@nestjs/core',
    'reflect-metadata',
    'rxjs',
]);

/** A minimal Nest app exercising constructor injection, decorator metadata and assets. */
const consumerApp: Record<string, string> = {
    'src/main.ts': `import 'reflect-metadata';
import { Injectable, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

@Injectable()
class Catalog {
  async message(): Promise<string> {
    return (await Bun.file(new URL('../messages.txt', import.meta.url)).text()).trim();
  }
}

@Injectable()
class Greeting {
  constructor(readonly catalog: Catalog) {}
}

@Module({ providers: [Greeting, Catalog] })
class AppModule {}

const context = await NestFactory.createApplicationContext(AppModule, { logger: false });
try {
  console.log(await context.get(Greeting).catalog.message());
} finally {
  await context.close();
}
`,
    'src/messages.txt': `${EXPECTED_OUTPUT}\n`,
    'bunest.config.ts': `import { defineConfig } from '${manifest.name}';

export default defineConfig({
  clean: true,
  assets: ['messages.txt'],
});
`,
    'check.ts': `import { build, type BuildOptions } from '${manifest.name}';

const options = { outDir: 'api-output' } satisfies BuildOptions;
const { entrypoint } = await build(options);
if (!(await Bun.file(entrypoint).exists())) throw new Error('Missing API output');
`,
    'tsconfig.json': JSON.stringify({
        compilerOptions: {
            target: 'ESNext',
            module: 'Preserve',
            moduleResolution: 'Bundler',
            types: ['bun'],
            strict: true,
            experimentalDecorators: true,
            emitDecoratorMetadata: true,
            noEmit: true,
            skipLibCheck: false,
        },
        include: ['src', 'bunest.config.ts', 'check.ts'],
    }),
};

const argument = Bun.argv[2];
if (!argument) throw new Error('Pass the packed .tgz file to test');
const tarball = path.resolve(argument);

await verifyContents(tarball);

const cwd = await mkdtemp(path.join(tmpdir(), 'bunest-consumer-'));
try {
    await createConsumer(cwd, tarball);
    await $`bun install --ignore-scripts`.cwd(cwd);
    await $`bun run tsc --noEmit`.cwd(cwd);
    await $`bunx bunest build`.cwd(cwd);
    await $`bun check.ts`.cwd(cwd);
    for (const outDir of ['dist', 'api-output']) {
        const output = await $`bun ${path.join(outDir, 'src/main.js')}`
            .cwd(cwd)
            .text();
        if (output.trim() !== EXPECTED_OUTPUT) {
            throw new Error(
                `Unexpected application output from ${outDir}: ${output}`,
            );
        }
    }
    console.log(
        'Installed CLI, API, declarations, decorator injection and assets passed.',
    );
} finally {
    await rm(cwd, { recursive: true, force: true });
}

/** Bun.Archive reads the gzipped tarball natively: no dependency on the platform's tar. */
async function verifyContents(file: string): Promise<void> {
    const archive = new Bun.Archive(await Bun.file(file).bytes());
    const listing = [...(await archive.files()).keys()];
    const declarations = [
        'index',
        'define-config',
        'errors',
        'types',
        'build',
        'watch',
    ].map((name) => `${name}.d.ts`);
    const allowed = new RegExp(
        String.raw`^package/(?:package\.json|README\.md|LICENSE|dist/(?:[\w-]+\.js|(?:index|define-config|errors|types|build|watch)\.d\.ts))$`,
    );
    for (const name of listing) {
        if (!allowed.test(name))
            throw new Error(`Unexpected packaged file: ${name}`);
    }
    for (const name of ['index.js', 'cli.js', ...declarations]) {
        if (!listing.includes(`package/dist/${name}`)) {
            throw new Error(`Missing packaged file: ${name}`);
        }
    }
}

async function createConsumer(dir: string, packageFile: string): Promise<void> {
    const dependencies = Object.fromEntries(
        Object.entries(manifest.devDependencies).filter(([name]) =>
            CONSUMER_DEPENDENCIES.has(name),
        ),
    );
    const files: Record<string, string | Blob> = {
        ...consumerApp,
        'package.json': JSON.stringify({
            name: 'bunest-consumer-test',
            private: true,
            type: 'module',
            dependencies: {
                ...dependencies,
                [manifest.name]: 'file:./bunest.tgz',
            },
        }),
        'bunest.tgz': Bun.file(packageFile),
    };
    await Promise.all(
        Object.entries(files).map(([name, contents]) =>
            Bun.write(path.join(dir, name), contents),
        ),
    );
}
