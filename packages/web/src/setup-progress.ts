// Wizard progress storage (M10-03): localStorage seam over the pure
// parse/serialize in setup-model.ts. The stored shape has no secret
// member by construction (SetupProgress), so a key can never persist
// here — only its provider id and last-4 fingerprint.
import { parseProgress, serializeProgress, type SetupProgress } from './setup-model.ts';

export const SETUP_PROGRESS_KEY = 'devweft-setup-progress';

export function loadProgress(): SetupProgress {
  try {
    return parseProgress(typeof localStorage === 'undefined' ? null : localStorage.getItem(SETUP_PROGRESS_KEY));
  } catch {
    return parseProgress(null);
  }
}

export function saveProgress(progress: SetupProgress): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SETUP_PROGRESS_KEY, serializeProgress(progress));
    }
  } catch {
    // Private mode / quota: progress still applies for the session.
  }
}

export function clearProgress(): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(SETUP_PROGRESS_KEY);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}
