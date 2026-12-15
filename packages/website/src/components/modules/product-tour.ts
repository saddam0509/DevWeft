// Product tour chapter data (M4, R-J09; openspec/changes/
// website-v2-story tasks.md 4.3 + design.md module table M4;
// DW-001/DW-003/DW-021/DW-024; ADR-028/035). Pure data + navigation
// helpers (not in the .tsx) so the node test runner can import and
// exercise them without a DOM or JSX transform; ProductTour.tsx
// renders from this module.
//
// The chapters mirror the R-J08 recording plan verbatim
// (packages/website/media/record/plan.mjs: same ids, titles and
// notes) — the encoded media those scripts produce lands in task
// 4.2, so every chapter here is wired as a planned slot. When 4.2
// encodes a chapter it flips that chapter's media status to
// 'recorded' and ProductTourTabs swaps the labelled slot for the
// real <TourVideo>. Nothing in this file invents media.
//
// Still captures: Overview, Tasks and Providers have verified
// screenshots already shipped in public/product (assets.ts); the
// other two chapters honestly have none yet — their recorded
// posters arrive with 4.2.

import type { ProductAssetKey } from '../../assets.ts';

export type TourChapterId = 'overview' | 'tasks' | 'review' | 'agents' | 'providers';

export type MediaStatus = 'planned' | 'recorded';

/** Paths of the encoded media a chapter will use once recorded (4.2). */
export interface TourMedia {
  /** Honest availability word — planned until the media lands in 4.2. */
  status: MediaStatus;
  /** WebM (AV1) source. */
  webm: string;
  /** MP4 (H.264) fallback source. */
  mp4: string;
  /** Poster image shown before playback. */
  poster: string;
  /** WebVTT captions track. */
  captions: string;
}

export interface TourChapter {
  id: TourChapterId;
  title: string;
  /** Recording-plan note, verbatim from packages/website/media/record/plan.mjs. */
  note: string;
  /** Two-line caption saying what to notice in the recording. */
  notice: string;
  /** Accessible alternative: what the recording shows, in words. */
  alt: string;
  /** Verified still capture shipped today, or null (poster arrives in 4.2). */
  screenshot: ProductAssetKey | null;
  /** Caption under the still capture. */
  screenshotCaption: string;
  media: TourMedia;
}

export const TOUR_CHAPTERS: readonly TourChapter[] = [
  {
    id: 'overview',
    title: 'Overview',
    note: 'Landing dashboard: project health at a glance.',
    notice:
      'The landing dashboard: one controller for plan, build and review, with project health at a glance.',
    alt: 'Recorded walkthrough of the Overview area — the landing dashboard summarising project health, the orchestration flow and the review queue.',
    screenshot: 'dashboardDark',
    screenshotCaption:
      'Still capture from the current build on a local test project. The recorded Overview walkthrough replaces this still when the media lands.',
    media: {
      status: 'planned',
      webm: '/product/tour/overview.webm',
      mp4: '/product/tour/overview.mp4',
      poster: '/product/tour/overview.jpg',
      captions: '/product/tour/overview.vtt',
    },
  },
  {
    id: 'tasks',
    title: 'Tasks',
    note: 'Task list with lifecycle states from the seeded demo project.',
    notice:
      'The task list and its lifecycle states — planned work, workers running, finished work awaiting your review.',
    alt: 'Recorded walkthrough of the Tasks tab — the task list with lifecycle states from the seeded demo project.',
    screenshot: 'tasksDark',
    screenshotCaption:
      'Still capture from the current build. The recorded Tasks walkthrough replaces this still when the media lands.',
    media: {
      status: 'planned',
      webm: '/product/tour/tasks.webm',
      mp4: '/product/tour/tasks.mp4',
      poster: '/product/tour/tasks.jpg',
      captions: '/product/tour/tasks.vtt',
    },
  },
  {
    id: 'review',
    title: 'Review',
    note: 'Approvals (review queue) tab of the Tasks & reviews area.',
    notice:
      'The Approvals tab: finished work waits here until you review it — nothing merges without you.',
    alt: 'Recorded walkthrough of the Approvals tab — the review queue where completed work awaits human approval.',
    screenshot: null,
    screenshotCaption: 'No verified still capture yet; the recorded Review walkthrough arrives with the media task.',
    media: {
      status: 'planned',
      webm: '/product/tour/review.webm',
      mp4: '/product/tour/review.mp4',
      poster: '/product/tour/review.jpg',
      captions: '/product/tour/review.vtt',
    },
  },
  {
    id: 'agents',
    title: 'Agents',
    note: 'Workers tab (agents section) of the Agents area.',
    notice:
      'The Workers tab: who is building what right now, on which branch, under which lease.',
    alt: 'Recorded walkthrough of the Workers tab — the agents building tasks in parallel on their own checkouts.',
    screenshot: null,
    screenshotCaption: 'No verified still capture yet; the recorded Agents walkthrough arrives with the media task.',
    media: {
      status: 'planned',
      webm: '/product/tour/agents.webm',
      mp4: '/product/tour/agents.mp4',
      poster: '/product/tour/agents.jpg',
      captions: '/product/tour/agents.vtt',
    },
  },
  {
    id: 'providers',
    title: 'Providers',
    note: 'Connections tab (providers section) of the Providers area.',
    notice:
      'The Connections tab: the providers and local models this controller can hand work to.',
    alt: 'Recorded walkthrough of the Connections tab — the provider connections available to the controller.',
    screenshot: 'providersDark',
    screenshotCaption:
      'Still capture from the current build. The recorded Providers walkthrough replaces this still when the media lands.',
    media: {
      status: 'planned',
      webm: '/product/tour/providers.webm',
      mp4: '/product/tour/providers.mp4',
      poster: '/product/tour/providers.jpg',
      captions: '/product/tour/providers.vtt',
    },
  },
];

/** Clamp a tab index into [0, count-1]; empty counts clamp to 0. */
export function clampTourIndex(index: number, count: number): number {
  if (!Number.isFinite(index) || count <= 0) return 0;
  const floored = Math.floor(index);
  if (floored < 0) return 0;
  if (floored > count - 1) return count - 1;
  return floored;
}

export function nextTourChapter(index: number, count: number): number {
  return clampTourIndex(index + 1, count);
}

export function prevTourChapter(index: number, count: number): number {
  return clampTourIndex(index - 1, count);
}
