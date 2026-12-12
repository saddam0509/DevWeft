// Verified product screenshots (M14 task 1.4; DESIGN.md D4).
// Copied unchanged from docs/research/evidence/first-10-minutes-2026-12-11/
// into public/product/ — later page workers import these paths.
export const PRODUCT_ASSETS = {
  dashboardDark: '/product/dashboard-1440-dark.png',
  setupDetectDark: '/product/setup-detect-1440-dark.png',
} as const;

export type ProductAssetKey = keyof typeof PRODUCT_ASSETS;
