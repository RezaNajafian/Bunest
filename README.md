# Bunest

[![npm](https://img.shields.io/npm/v/bunest)](https://www.npmjs.com/package/bunest)
[![CI](https://github.com/RezaNajafian/Bunest/actions/workflows/ci.yml/badge.svg)](https://github.com/RezaNajafian/Bunest/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Bunest builds NestJS applications for the Bun runtime. It reads Nest CLI settings, bundles TypeScript with `Bun.build()`, and copies application assets. Requires Bun 1.4.3 or later.

## Installation

```sh
bun add -D bunest
bunx bunest build
bun dist/src/main.js
```

## Configuration

A standard app can use its existing `nest-cli.json` and `tsconfig.json`. Enable `experimentalDecorators` and `emitDecoratorMetadata`, import `reflect-metadata` before bootstrapping Nest, and use value imports for classes injected through constructors. Keep Nest, RxJS, reflection support, and any additional externals installed in the deployed application.

Use `bunest.config.ts` for overrides. Paths are relative to the application directory unless noted. Programmatic options and explicit CLI flags override this file, which overrides Nest settings. Array overrides replace the configured list.

```ts
import { defineConfig } from 'bunest';

export default defineConfig({
    sourceRoot: 'src',
    entryFile: 'main', // relative to sourceRoot
    outDir: 'dist',
    clean: true,
    external: ['sharp'],
    assets: [{ include: 'i18n/**/*', exclude: '**/*.bak' }],
});
```

`defineConfig` only adds types; `satisfies BunestConfig` with a type-only import works too.

- **Nest workspaces** support `project`, `sourceRoot`, `entryFile`, and compiler options `assets`, `deleteOutDir`, and `tsConfigPath`. Set `nestConfig` to read another Nest CLI JSON file.
- **Output** uses ESM, splitting, linked source maps and preserved identifiers. A source at `src/server/main.ts` produces `dist/src/server/main.js`. Syntax and whitespace are minified. Runtime environment variables stay runtime values.
- **Assets** support files, directories, globs, and per-rule exclusions and output directories. Matches retain their path relative to the source root, so `src/i18n/en.json` becomes `dist/i18n/en.json`. Output directories must be separate from the source tree. With `clean: true`, Bunest clears the main output after compilation and validation succeed. Custom asset output directories are never recursively cleaned.
- **Externals and plugins** keep `@nestjs/*`, `reflect-metadata`, `rxjs`, and `rxjs/*` external by default. Add native modules or packages loaded dynamically to `external`. Pass Bun plugin instances to `plugins`. Nest CLI compiler transformers require a corresponding Bun plugin.
- **Watch** rebuilds on edits, additions and removals throughout the selected source tree, including assets. Rebuilds run serially and the CLI resumes after compiler errors. Enable cleaning to drop deleted outputs. Restart watch after changing configuration or dependencies outside the source tree.
- **Types** are checked separately with your application's `tsc --noEmit`. Install `@types/bun` for a typed configuration and Bun plugin definitions.

## CLI and API

```sh
bunx bunest build --watch
bunx bunest build --cwd apps/api --config ../../bunest.config.ts
bunx bunest build --project jobs --out-dir build --external sharp
bunx bunest --help
```

```ts
import { build, watch } from 'bunest';

const result = await build({ cwd: './apps/api' });
console.log(result.entrypoint, result.assets, result.warnings, result.duration);

const controller = new AbortController();
process.once('SIGINT', () => controller.abort());
await watch({
    cwd: './apps/api',
    signal: controller.signal,
    onBuild: ({ entrypoint }) => console.log(entrypoint),
    onError: console.error,
});
```

Build errors reject with a `BunestError` carrying compiler or configuration diagnostics; the previous output is left intact. The CLI exits with status 1 on a failed one-shot build.

## Docker

```dockerfile
# syntax=docker/dockerfile:1
FROM oven/bun:1.4.5 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bunx bunest build
```

## Development

```sh
bun install --frozen-lockfile
bun run typecheck
bun run lint
bun run format
bun run build
bun pm pack --ignore-scripts --filename bunest.tgz
bun run test:package bunest.tgz
```

To try local changes in an application, run `bun link` here, then `bun link bunest` in the application. Rebuild Bunest after editing its source.

| Path              | Responsibility                                                            |
| ----------------- | ------------------------------------------------------------------------- |
| `src/index.ts`    | Public API: `build`, `watch`, `BunestError` and the types                 |
| `src/types.ts`    | Public option and result types                                            |
| `src/build.ts`    | Build pipeline: resolve → bundle → collect assets → plan → verify → write |
| `src/watch.ts`    | Debounced, serial rebuilds on source-tree changes                         |
| `src/config/`     | Zod schemas, `bunest.config.ts` and `nest-cli.json` loading, resolution   |
| `src/core/`       | `Bun.build` invocation, asset globbing, output planning and writing       |
| `src/cli/`        | Argument parsing, plugin loading and the command runner                   |
| `src/utils/fs.ts` | Path containment and link-aware path resolution                           |

The package check (`scripts/test-package.ts`) inspects the tarball, installs it in a generated Nest app, checks its declarations, and runs both the CLI-built and API-built application with constructor injection. CI runs it on every pull request and push.

## Releasing

Releases are staged on npm from GitHub Actions with [trusted publishing](https://docs.npmjs.com/trusted-publishers) and go live only after a maintainer approves them with 2FA. No npm token is stored, and npm attaches signed [provenance](https://docs.npmjs.com/generating-provenance-statements) linking each version to the commit and workflow that built it.

One-time setup:

1. Make the GitHub repository public. Provenance is only generated for public repositories, and `repository.url` in `package.json` must match it exactly.
2. If the package does not exist on npm yet, stage its first version from your machine with `npm stage publish --access public` (npm 11.15.0 or later), then approve it on npmjs.com.
3. On npmjs.com, open the package's **Settings → Trusted publishing**, choose **GitHub Actions**, and enter the repository owner, the repository name, the workflow file `release.yml` and the environment `npm`. Leave **Allow npm publish** unchecked so every release needs approval. Complete a release through it within two days, or the configuration expires.
4. Under **Settings → Publishing access**, choose **Require two-factor authentication and disallow tokens**, then revoke any automation tokens.
5. Optionally, protect the `npm` environment in the GitHub repository settings, for example with required reviewers or tag-only deployment.

For each release, update `version` in `package.json` and `CHANGELOG.md`, commit, then push a matching tag:

```sh
git tag -a v0.1.1 -m "v0.1.1"
git push origin v0.1.1
```

The release workflow re-runs CI, stages the exact tarball CI validated, and creates a GitHub Release with that tarball attached. Approve the staged version on npmjs.com with 2FA to make it live. A pre-release tag such as `v0.2.0-rc.1` is staged under the `next` dist-tag.

## License

[MIT](LICENSE)
