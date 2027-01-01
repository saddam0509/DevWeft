// Update-check port public surface: re-export the version check module.
export { checkForUpdate, readCachedUpdate, CACHE_TTL_MS, type UpdateCheckResult, type UpdateCheckOptions } from './check.ts';
