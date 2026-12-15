// Product screenshots recaptured 2026-12-16 from the current build at
// 1920×1080 (filenames keep the historical 1440 token): a loopback
// `devweft serve` over a disposable demo repo with two CLI-planned
// tasks and the flagship mission enrolled with its first chapter
// verified through the real API. Playwright Chromium, dark theme.
// Later page workers import these paths:
export const PRODUCT_ASSETS = {
  dashboardDark: '/product/dashboard-1440-dark.png',
  setupDetectDark: '/product/setup-detect-1440-dark.png',
  tasksDark: '/product/tasks-1440-dark.png',
  providersDark: '/product/providers-1440-dark.png',
  settingsDark: '/product/settings-1440-dark.png',
  commandPaletteDark: '/product/command-palette-1440-dark.png',
  taskDetailDark: '/product/task-detail-1440-dark.png',
  learnDark: '/product/learn-1440-dark.png',
  missionProgressDark: '/product/mission-progress-1440-dark.png',
} as const;

export type ProductAssetKey = keyof typeof PRODUCT_ASSETS;
