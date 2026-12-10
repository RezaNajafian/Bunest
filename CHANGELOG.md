# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.1] - 2026-12-11

### Changed

- Releases are staged on npm and published only after 2FA approval; the README documents the flow.

## [0.1.0] - 2026-12-11

### Added

- `bunest build` CLI and `build()` / `watch()` API for bundling NestJS applications with `Bun.build()`.
- Reads `nest-cli.json`, including workspace projects, `sourceRoot`, `entryFile`, assets, `deleteOutDir` and `tsConfigPath`.
- `bunest.config.ts` overrides, Bun plugins, extra externals and watch mode.
- `defineConfig()` for a typed `bunest.config.ts`.
- `BunestError` for configuration, compilation and output-safety failures.
- `BuildResult` reports bundle `size` and `duration`.

[Unreleased]: https://github.com/RezaNajafian/Bunest/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/RezaNajafian/Bunest/releases/tag/v0.1.1
[0.1.0]: https://www.npmjs.com/package/bunest/v/0.1.0
