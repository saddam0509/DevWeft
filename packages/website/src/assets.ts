// Product screenshots at 1920×1080 (filenames keep the historical 1440
// token), dark theme. Eight were recaptured 2026-12-21 from a loopback
// `devweft serve` over a SEEDED demo project: 42 synthetic tasks in
// mixed states (media/record/seed-demo.mjs), so no real agent ran.
// mission-progress is the 2026-12-16 capture of a real mission
// enrolment (enrolling needs a model call). Captions must say "seeded
// demo" wherever they quote counts.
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
