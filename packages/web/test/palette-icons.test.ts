// WUX-35: palette rows carry an icon per result type, not one shared ⌘ glyph.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

test('palette icons differ by result type', { skip: dependencyAvailable('lucide-react') ? false : 'lucide-react not installed' }, async () => {
  const { paletteIcon } = await import('../src/section-icons.ts');
  const { Command } = await import('lucide-react');
  const section = paletteIcon({ kind: 'section', id: 'tasks', label: 'Tasks' } as never);
  const task = paletteIcon({ kind: 'task', id: 't-1', label: 'x' } as never);
  const file = paletteIcon({ kind: 'search', id: 'f', label: 'a.ts', searchKind: 'files' } as never);
  const agent = paletteIcon({ kind: 'search', id: 'a', label: 'opencode', searchKind: 'agents' } as never);
  assert.notEqual(section, Command, 'a section uses its sidebar icon');
  assert.equal(new Set([section, task, file, agent]).size, 4);
});
