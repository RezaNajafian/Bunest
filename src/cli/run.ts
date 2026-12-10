import { engines, version } from '../../package.json';
import { build } from '../build';
import { BunestError } from '../errors';
import type { BuildOptions, BuildResult } from '../types';
import { formatBytes, formatDuration } from '../utils/format';
import { displayPath } from '../utils/fs';
import { watch } from '../watch';
import { HELP, parseCliArgs, type CliCommand } from './args';
import { loadPlugins } from './plugins';

type BuildCommand = Extract<CliCommand, { kind: 'build' }>;

/** Package managers only warn about `engines`; fail early with a clear message instead. */
function assertSupportedRuntime(): void {
    if (!Bun.semver.satisfies(Bun.version, engines.bun)) {
        throw new BunestError(
            `Bun ${engines.bun} is required; found ${Bun.version}`,
        );
    }
}

function report(result: BuildResult): void {
    for (const warning of result.warnings) {
        console.warn(warning);
    }

    const entrypoint = displayPath(process.cwd(), result.entrypoint);
    const details = [
        formatBytes(result.size),
        `${result.assets} assets`,
        formatDuration(result.duration),
    ];

    console.log(`Built ${entrypoint} · ${details.join(' · ')}`);
}

/** Watches until SIGINT or SIGTERM, reporting failed rebuilds without exiting. */
async function watchUntilSignalled(options: BuildOptions): Promise<void> {
    const controller = new AbortController();
    const stop = () => controller.abort();

    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);

    try {
        await watch({
            ...options,
            signal: controller.signal,
            onBuild: report,
            onError: (error) => console.error(String(error)),
        });
    } finally {
        process.off('SIGINT', stop);
        process.off('SIGTERM', stop);
    }
}

async function runBuild(command: BuildCommand): Promise<void> {
    assertSupportedRuntime();

    const plugins = command.plugins
        ? await loadPlugins(command.plugins, command.options.cwd)
        : undefined;
    const options: BuildOptions = { ...command.options, plugins };

    if (command.watch) {
        await watchUntilSignalled(options);
    } else {
        report(await build(options));
    }
}

/** Runs the CLI and returns its exit code. */
export async function run(argv: string[]): Promise<number> {
    try {
        const command = parseCliArgs(argv);

        switch (command.kind) {
            case 'help': {
                console.log(HELP);
                break;
            }
            case 'version': {
                console.log(version);
                break;
            }
            case 'build': {
                await runBuild(command);
                break;
            }
        }

        return 0;
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);

        console.error(`bunest: ${message}`);

        return 1;
    }
}
