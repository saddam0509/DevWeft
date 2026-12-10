// Test helper: is a named package resolvable from this file? Used to skip
// dependency-backed tests with a clear message when the workspace has no
// installed packages (root `npm run check` runs on Node 24 built-ins only).
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export function dependencyAvailable(name: string): boolean {
  try {
    require.resolve(name);
    return true;
  } catch {
    return false;
  }
}
