import path from 'node:path';
import { parseArgs } from 'node:util';

import { BunestError } from '../errors';
import type { BuildOptions } from '../types';

export const HELP = `Usage: bunest [build] [options]

  -w, --watch             Rebuild on source and asset changes
      --cwd <dir>         Application directory (default: current directory)
  -c, --config <file>     Bunest configuration (default: bunest.config.ts)
  -p, --project <name>    Application in a Nest CLI workspace
      --entry <file>      Entry file relative to sourceRoot
  -o, --out-dir <dir>     Output directory (default: dist)
      --tsconfig <file>   Override TypeScript configuration
      --external <spec>   Additional external package (repeatable)
      --plugin <module>   Bun plugin or zero-argument factory (repeatable)
      --clean             Remove old output after compilation succeeds
      --no-clean          Keep existing output
  -v, --version           Print the installed version
  -h, --help              Show this help`;

export type CliCommand =
    | { kind: 'help' }
    | { kind: 'version' }
    | {
          kind: 'build';
          watch: boolean;
          /** Build options without plugins, which are loaded separately. */
          options: Omit<BuildOptions, 'plugins'> & { cwd: string };
          /** Plugin module specifiers, or `undefined` when none were given. */
          plugins: string[] | undefined;
      };

export function parseCliArgs(argv: string[]): CliCommand {
    const { values, positionals } = parseArgs({
        args: argv,
        allowPositionals: true,
        options: {
            help: { type: 'boolean', short: 'h' },
            version: { type: 'boolean', short: 'v' },
            watch: { type: 'boolean', short: 'w' },
            cwd: { type: 'string' },
            config: { type: 'string', short: 'c' },
            project: { type: 'string', short: 'p' },
            entry: { type: 'string' },
            'out-dir': { type: 'string', short: 'o' },
            tsconfig: { type: 'string' },
            external: { type: 'string', multiple: true },
            plugin: { type: 'string', multiple: true },
            clean: { type: 'boolean' },
            'no-clean': { type: 'boolean' },
        },
    });

    if (values.help) {
        return { kind: 'help' };
    }
    if (values.version) {
        return { kind: 'version' };
    }
    if (
        positionals.length > 0 &&
        !(positionals.length === 1 && positionals[0] === 'build')
    ) {
        throw new BunestError(`Unknown command: ${positionals.join(' ')}`);
    }
    if (values.clean && values['no-clean']) {
        throw new BunestError('Choose either --clean or --no-clean');
    }

    return {
        kind: 'build',
        watch: values.watch ?? false,
        plugins: values.plugin,
        options: {
            cwd: path.resolve(values.cwd ?? '.'),
            config: values.config,
            project: values.project,
            entryFile: values.entry,
            outDir: values['out-dir'],
            tsconfig: values.tsconfig,
            external: values.external,
            clean: values['no-clean'] ? false : values.clean,
        },
    };
}
