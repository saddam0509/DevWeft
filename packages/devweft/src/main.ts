#!/usr/bin/env node
// Executable entry for the `devweft` command (package.json "bin"). Wires
// process stdio/argv/env into the cli module's `runCli` port and sets the
// exit code; all command behaviour lives in `src/cli/`.

import { createInterface } from 'node:readline';
import { runCli } from './cli/index.ts';
import type { CliIo } from './cli/index.ts';

const io: CliIo = {
  stdout: (text: string) => {
    process.stdout.write(text);
  },
  stderr: (text: string) => {
    process.stderr.write(text);
  },
  isTTY: process.stdout.isTTY === true,
  cwd: process.cwd(),
  env: process.env,
  prompt: (question: string) =>
    new Promise<string>((resolvePromise) => {
      const rl = createInterface({ input: process.stdin, output: process.stderr });
      let answered = false;
      const done = (value: string): void => {
        if (answered) return;
        answered = true;
        rl.close();
        resolvePromise(value);
      };
      rl.question(question, (answer) => done(answer));
      rl.on('close', () => done(''));
    }),
  // M9-02: hidden prompt for secrets — readline with output muted so the
  // secret never appears on the terminal; stdin stays the fallback when
  // there is no TTY (piped input).
  promptSecret: (question: string) =>
    new Promise<string>((resolvePromise) => {
      const mute = {
        write: (chunk: string) => {
          // Answer echo is suppressed; only the trailing newline is shown.
          if (/[\r\n]/.test(chunk)) process.stderr.write('\n');
          return true;
        },
      };
      const rl = createInterface({ input: process.stdin, output: mute as never });
      let answered = false;
      const done = (value: string): void => {
        if (answered) return;
        answered = true;
        rl.close();
        resolvePromise(value);
      };
      rl.question(question, (answer) => done(answer));
      rl.on('close', () => done(''));
    }),
};

async function main(): Promise<void> {
  const { code } = await runCli(process.argv.slice(2), io);
  process.exitCode = code;
}

void main().catch((err: unknown) => {
  process.stderr.write(`devweft: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
});
