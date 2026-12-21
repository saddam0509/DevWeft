// Guided walkthrough data (OpenSpec change website-guided-walkthroughs;
// DW-001, DW-021, DW-024; ADR-028, ADR-035). Each step points at a real
// region of a real screenshot from public/product. The rectangles were
// measured in the live Web UI at 1920×1080 (the capture size), over the
// seeded 42-task demo. The site only adds the ring, cursor and caption;
// the picture itself is never edited. Pure data and helpers: no DOM,
// no network, so node --test can check them.
import type { ProductAssetKey } from '../assets.ts';

/** Capture size of every screenshot in public/product. */
export const SHOT_SIZE = { width: 1920, height: 1080 } as const;

export interface ShotRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WalkthroughStep {
  id: string;
  image: ProductAssetKey;
  rect: ShotRect;
  title: string;
  text: string;
}

export interface Walkthrough {
  id: string;
  label: string;
  intro: string;
  steps: readonly WalkthroughStep[];
}

/** What each screenshot really shows, used as the image alt text. */
export const SHOT_ALT: Readonly<Record<string, string>> = {
  dashboardDark:
    'DevWeft Overview of a seeded demo project: 10 of 42 tasks verified, 4 running, 5 awaiting review, then a list of blocked, cancelled, failed and rejected tasks',
  tasksDark:
    'DevWeft Tasks table of the seeded demo project with a search box, a New task button and one row per task showing its state, owner and attempt',
  taskDetailDark:
    'DevWeft task detail panel for a task that is awaiting review: lifecycle timeline, task contract, conversation and a box to steer the task',
  setupDetectDark:
    'DevWeft guided setup, Detect step, listing the agent tools it looked for on this machine; none are installed on the demo machine',
  providersDark:
    'DevWeft Providers table listing OmniRoute, Magpie, Ollama and LM Studio; on the demo machine none are reachable',
  commandPaletteDark:
    'DevWeft command palette open over the app, with a search box and a list of places to jump to',
};

export const WALKTHROUGHS: readonly Walkthrough[] = [
  {
    id: 'overview',
    label: 'See the whole project',
    intro: 'One screen tells you what is done, what is running and what needs you.',
    steps: [
      {
        id: 'verified',
        image: 'dashboardDark',
        rect: { x: 252, y: 87, w: 431, h: 82 },
        title: 'How much is verified',
        text: 'Verified counts tasks that passed review. Here 10 of 42 tasks are verified.',
      },
      {
        id: 'review',
        image: 'dashboardDark',
        rect: { x: 1130, y: 87, w: 431, h: 82 },
        title: 'What waits for you',
        text: 'Review shows work that is finished but not yet checked. Five tasks wait for a human decision.',
      },
      {
        id: 'flow',
        image: 'dashboardDark',
        rect: { x: 252, y: 299, w: 1309, h: 119 },
        title: 'The flow of work',
        text: 'The dependency flow shows the stages a task moves through: plan, implement, review.',
      },
      {
        id: 'tasks',
        image: 'dashboardDark',
        rect: { x: 252, y: 473, w: 1309, h: 490 },
        title: 'Every state, in plain words',
        text: 'Blocked, cancelled, failed, rejected, awaiting review and reviewed each have their own label and symbol, not colour alone.',
      },
      {
        id: 'all',
        image: 'dashboardDark',
        rect: { x: 252, y: 962, w: 121, h: 40 },
        title: 'Go deeper',
        text: 'View all tasks opens the full Tasks table.',
      },
    ],
  },
  {
    id: 'review',
    label: 'Review a task',
    intro: 'Find a task, read what it was asked to do, then decide.',
    steps: [
      {
        id: 'find',
        image: 'tasksDark',
        rect: { x: 1458, y: 199, w: 331, h: 40 },
        title: 'Find a task',
        text: 'Search by id, title or owner. New task starts a new piece of work.',
      },
      {
        id: 'row',
        image: 'tasksDark',
        rect: { x: 248, y: 542, w: 1633, h: 61 },
        title: 'Spot the one that waits',
        text: 'This row is alpha-05, Search relevance tuning. Its state says Awaiting review.',
      },
      {
        id: 'timeline',
        image: 'taskDetailDark',
        rect: { x: 1438, y: 205, w: 450, h: 150 },
        title: 'See where it is',
        text: 'The lifecycle timeline shows the task is planned, awaiting review and on attempt 1.',
      },
      {
        id: 'contract',
        image: 'taskDetailDark',
        rect: { x: 1438, y: 395, w: 450, h: 140 },
        title: 'Read what was asked',
        text: 'The task contract holds the objective and the acceptance criteria the work is checked against.',
      },
      {
        id: 'steer',
        image: 'taskDetailDark',
        rect: { x: 1438, y: 535, w: 450, h: 520 },
        title: 'Follow and steer',
        text: 'The conversation records every state change. The box below lets you send a note to the agent.',
      },
    ],
  },
  {
    id: 'setup',
    label: 'Connect a model',
    intro: 'Setup looks at your machine first, then helps you connect a free or paid model.',
    steps: [
      {
        id: 'steps',
        image: 'setupDetectDark',
        rect: { x: 248, y: 207, w: 700, h: 40 },
        title: 'Six short steps',
        text: 'Detect, Profile, Recipe, Add a key, Agent plugins, Done. You can stop after any step.',
      },
      {
        id: 'detect',
        image: 'setupDetectDark',
        rect: { x: 248, y: 504, w: 1633, h: 259 },
        title: 'Detect what is installed',
        text: 'Setup lists the agent tools it looked for. On this demo machine none are installed, and it says so.',
      },
      {
        id: 'providers',
        image: 'providersDark',
        rect: { x: 248, y: 255, w: 1648, h: 288 },
        title: 'See your providers',
        text: 'Gateways and local servers appear here with their status and quota. Not reachable is shown honestly.',
      },
      {
        id: 'keys',
        image: 'providersDark',
        rect: { x: 1027, y: 199, w: 103, h: 40 },
        title: 'Keys stay on your machine',
        text: 'Manage keys opens the local key vault. Keys are never put in a file or sent anywhere.',
      },
      {
        id: 'palette',
        image: 'commandPaletteDark',
        rect: { x: 665, y: 130, w: 576, h: 677 },
        title: 'Jump anywhere',
        text: 'Press Control or Command plus K to search every area and action from the keyboard.',
      },
    ],
  },
];

/** Convert a rectangle in screenshot pixels to CSS percentages. */
export function rectToPercent(rect: ShotRect): { left: string; top: string; width: string; height: string } {
  const pct = (value: number, total: number): string => `${((value / total) * 100).toFixed(3)}%`;
  return {
    left: pct(rect.x, SHOT_SIZE.width),
    top: pct(rect.y, SHOT_SIZE.height),
    width: pct(rect.w, SHOT_SIZE.width),
    height: pct(rect.h, SHOT_SIZE.height),
  };
}

/** Step to show after the current one; undefined after the last. */
export function nextIndex(index: number, count: number): number | undefined {
  return index + 1 < count ? index + 1 : undefined;
}

/** Keep an index inside 0..count-1. */
export function clampIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return Math.min(Math.max(index, 0), count - 1);
}

/** Time each step stays on screen while playing. */
export const STEP_MS = 5000;
