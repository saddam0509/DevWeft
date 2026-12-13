// Product screenshots captured from the current Control Center build
// (Overview, Tasks, palette recaptured 2026-12-14, R-J04, from real agent runs)
// (R-J02, 2026-12-13) on seeded local data — disposable repo + CLI
// tasks, served on loopback. Earlier packs (first-10-minutes / ui-m9-01)
// predate the R-H01 redesign and the R-G01 brand. Later page workers
// import these paths:
export const PRODUCT_ASSETS = {
  dashboardDark: '/product/dashboard-1440-dark.png',
  setupDetectDark: '/product/setup-detect-1440-dark.png',
  tasksDark: '/product/tasks-1440-dark.png',
  providersDark: '/product/providers-1440-dark.png',
  settingsDark: '/product/settings-1440-dark.png',
  commandPaletteDark: '/product/command-palette-1440-dark.png',
} as const;

export type ProductAssetKey = keyof typeof PRODUCT_ASSETS;
