#!/usr/bin/env bun
import { run } from './cli/run';

process.exitCode = await run(Bun.argv.slice(2));
