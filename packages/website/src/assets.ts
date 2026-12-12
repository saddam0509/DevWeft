// Verified product screenshots (M14 task 1.4; M16 task 1.2; DESIGN.md
// Visuals). Copied unchanged from repository evidence packs into
// public/product/ — later page workers import these paths:
//   dashboardDark, setupDetectDark — first-10-minutes-2026-12-11/
//   tasksDark, providersDark, settingsDark, commandPaletteDark — ui-m9-01/
export const PRODUCT_ASSETS = {
  dashboardDark: '/product/dashboard-1440-dark.png',
  setupDetectDark: '/product/setup-detect-1440-dark.png',
  tasksDark: '/product/tasks-1440-dark.png',
  providersDark: '/product/providers-1440-dark.png',
  settingsDark: '/product/settings-1440-dark.png',
  commandPaletteDark: '/product/command-palette-1440-dark.png',
} as const;

export type ProductAssetKey = keyof typeof PRODUCT_ASSETS;
