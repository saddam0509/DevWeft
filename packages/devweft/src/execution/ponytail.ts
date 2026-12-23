// Ponytail rule text shipped with DevWeft (default-quality-stack). Condensed from
// https://github.com/dietrichgebert/ponytail v5.3.3 (skills/ponytail/SKILL.md).
//
// MIT License, Copyright (c) 2026 DietrichGebert
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
//
// Writes files only; never installs hooks.

import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const PONYTAIL_LEVELS = ['off', 'lite', 'full', 'ultra'] as const;
export type PonytailLevel = (typeof PONYTAIL_LEVELS)[number];
export const isPonytailLevel = (v: unknown): v is PonytailLevel => (PONYTAIL_LEVELS as readonly unknown[]).includes(v);

const CORE = 'do the smallest complete change that solves the task; reuse existing code, the standard library and installed dependencies first; no unrequested abstraction or scope; never cut input validation, data-loss handling, security or accessibility.';

/** The one-line rule a worker prompt carries for a level ('' for off). */
export function ponytailRule(level: PonytailLevel): string {
  switch (level) {
    case 'off': return '';
    case 'lite': return `Ponytail lite: build what was asked; name the smaller option in one line and let the person pick. Otherwise ${CORE}`;
    case 'full': return `Ponytail full: ${CORE}`;
    case 'ultra': return `Ponytail ultra: question the request first and push back on any part the need does not justify; then ${CORE}`;
  }
}

const START = '<!-- devweft:ponytail start -->';
const END = '<!-- devweft:ponytail end -->';
const BLOCK = /<!-- devweft:ponytail start -->[\s\S]*?<!-- devweft:ponytail end -->\n?/;
const CREDIT = 'Ponytail by DietrichGebert (MIT, https://github.com/dietrichgebert/ponytail), shipped by DevWeft. Copyright (c) 2026 DietrichGebert.';
const SKILLS = ['.claude/skills/ponytail/SKILL.md', '.opencode/skills/ponytail/SKILL.md'] as const;

/** Read a project file, refusing symlinks on any segment so writes stay in the project. */
function readInside(root: string, rel: string): string | null {
  let path = root;
  for (const part of rel.split('/')) {
    path = join(path, part);
    let stat;
    try {
      stat = lstatSync(path);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw err;
    }
    if (stat.isSymbolicLink()) throw new Error(`refusing to write through symlink: ${rel}`);
  }
  return readFileSync(path, 'utf8');
}

function put(root: string, rel: string, before: string | null, after: string): void {
  if (before === after) return;
  const path = join(root, rel);
  if (after === '') { if (before !== null) unlinkSync(path); return; }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, after);
}

/**
 * Write (or, for off, remove) the credited rules in a project's AGENTS.md block
 * and skill files. Idempotent; a skill file DevWeft did not write is left alone.
 */
export function writePonytail(root: string, level: PonytailLevel): void {
  const rule = ponytailRule(level);
  const block = rule === '' ? '' : `${START}\n## Ponytail\n\n${rule}\n\n${CREDIT}\n${END}\n`;

  const agents = readInside(root, 'AGENTS.md');
  const text = agents ?? '';
  const next = BLOCK.test(text)
    ? text.replace(BLOCK, () => block)
    : block === '' ? text : `${text}${text === '' ? '' : text.endsWith('\n') ? '\n' : '\n\n'}${block}`;
  put(root, 'AGENTS.md', agents, next);

  const skill = rule === '' ? '' : `---\nname: ponytail\ndescription: Smallest change that fully solves the task. Use on any coding task.\nlicense: MIT\n---\n\n${block}`;
  for (const rel of SKILLS) {
    const before = readInside(root, rel);
    if (before !== null && !before.includes(START)) continue;
    put(root, rel, before, skill);
  }
}

/** True when AGENTS.md differs from HEAD only by the DevWeft block (not unrelated work). */
export function onlyPonytailEdit(root: string): boolean {
  try {
    const head = execFileSync('git', ['-C', root, 'show', 'HEAD:AGENTS.md'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const strip = (text: string): string => text.replace(BLOCK, '').trimEnd();
    return strip(head) === strip(readInside(root, 'AGENTS.md') ?? '');
  } catch {
    return false;
  }
}

export function ponytailInstalled(root: string): boolean {
  try {
    return readInside(root, 'AGENTS.md')?.includes(START) ?? false;
  } catch {
    return false;
  }
}
