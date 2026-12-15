// Terminal (TUI) recording descriptor (M5, R-J09;
// openspec/changes/website-v2-story tasks.md 4.3 + design.md module
// table M5; DW-001/DW-021/DW-024; ADR-028/035). Pure data module so
// the node test runner can import it without a DOM; TuiRecording.tsx
// renders from it.
//
// Honesty rule (design M5): real recordings only. A real PTY session
// at 120x30 — never invented terminal output. The R-J08 prep found
// no asciinema/ffmpeg on the record machine, so this slot is planned
// until task 4.2 captures and encodes a real PTY session and flips
// the status to 'recorded'. The CSS terminal mock on the home page
// stays labelled as a mock; it is never passed off as this capture.

import type { MediaStatus, TourMedia } from './product-tour.ts';

export interface TuiRecordingDescriptor {
  id: 'terminal';
  title: string;
  /** Two-line caption saying what to notice in the recording. */
  notice: string;
  /** Accessible alternative: what the recording shows, in words. */
  alt: string;
  /** Console size of the real PTY session (columns x rows). */
  columns: 120;
  rows: 30;
  media: TourMedia;
}

export const TUI_RECORDING: TuiRecordingDescriptor = {
  id: 'terminal',
  title: 'Terminal (TUI)',
  notice:
    'The same loop in the terminal: a keyboard-first board showing the controller running, a worker leased, and finished work awaiting your review.',
  alt: 'Recorded walkthrough of the DevWeft terminal UI at 120 columns by 30 rows — the mission-control board over a real PTY session.',
  columns: 120,
  rows: 30,
  media: {
    status: 'planned',
    webm: '/product/tour/terminal.webm',
    mp4: '/product/tour/terminal.mp4',
    poster: '/product/tour/terminal.jpg',
    captions: '/product/tour/terminal.vtt',
  },
};

export type { MediaStatus };
