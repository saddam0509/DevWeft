export interface UpdateInfo {
  current: string;
  latest: string;
  updateAvailable: boolean;
  url: string;
}

export function updateBannerText(info: UpdateInfo) {
  return `DevWeft ${info.latest} is available (you have ${info.current}).`;
}

const DISMISSED_KEY = 'devweft:update-dismissed';

export function bannerDismissed(latest: string): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === latest;
  } catch {
    return false;
  }
}

export function dismissBanner(latest: string): void {
  try {
    localStorage.setItem(DISMISSED_KEY, latest);
  } catch {
    // Ignore storage errors
  }
}
