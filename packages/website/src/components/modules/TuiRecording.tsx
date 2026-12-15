// TUI recording slot (M5, R-J09; website-v2-story task 4.3 +
// design.md module table M5; DW-001/DW-021/DW-024; ADR-028/035).
// A real PTY session at 120x30, rendered by TourVideo once task
// 4.2 encodes it. Until then the slot is labelled Planned for the
// recording, and additionally shows the genuine one-shot terminal
// capture (tui-capture.ts, 2026-12-16) verbatim — real output, not
// a mock and not invented. No network calls.
import { useState } from 'react';
import './modules.css';
import { TUI_RECORDING } from './tui-recording.ts';
import { TUI_CAPTURE_INTRO, TUI_CAPTURE_LINES } from './tui-capture.ts';
import type { MediaStatus, TourMedia } from './product-tour.ts';
import { TourVideo } from './TourVideo.tsx';

export { TUI_RECORDING };
export { TUI_CAPTURE_INTRO, TUI_CAPTURE_LINES };
export type { TuiRecordingDescriptor } from './tui-recording.ts';

const TRANSCRIPT_LINES: readonly string[] = [
  'A real PTY session of the DevWeft terminal UI, captured at 120 columns by 30 rows.',
  TUI_RECORDING.notice,
  'The recording itself arrives with task 4.2; this transcript names only what it will show.',
];

export function TuiRecording() {
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const mediaStatus: MediaStatus = TUI_RECORDING.media.status;
  const media: TourMedia = TUI_RECORDING.media;

  return (
    <figure className="tui-recording app-frame" data-tui-recording-module="true" data-module="m5">
      <div className="tui-recording-bar" aria-hidden="true">
        <span className="tui-recording-title">
          Terminal (TUI) — {TUI_RECORDING.columns}x{TUI_RECORDING.rows}
        </span>
        <span className="tui-recording-swatch" data-tour-status={TUI_RECORDING.id}>
          {mediaStatus === 'recorded' ? 'Recorded' : 'Planned'}
        </span>
      </div>

      <div className="tui-recording-body">
        <p className="tui-recording-notice">{TUI_RECORDING.notice}</p>

        <figure className="tui-capture" data-tui-capture="true">
          <p className="tui-recording-notice">{TUI_CAPTURE_INTRO}</p>
          <pre aria-label="Captured DevWeft terminal output: Learn mission progress for apartment-maintenance-001, 1 of 10 chapters completed">{TUI_CAPTURE_LINES.join('\n')}</pre>
          <figcaption>
            Verbatim capture, not a recording and not a mock: the one-shot
            text surface (`devweft tui --mission`). The animated PTY
            recording above remains Planned pending task 4.2 tooling.
          </figcaption>
        </figure>

        {mediaStatus === 'recorded' ? (
          <TourVideo
            id={TUI_RECORDING.id}
            title={TUI_RECORDING.title}
            media={media}
            alt={TUI_RECORDING.alt}
            transcript={TRANSCRIPT_LINES}
          />
        ) : (
          <div className="tui-recording-slot" data-tui-recording-slot="terminal">
            <p className="tui-recording-label">
              Planned — a real PTY session at {TUI_RECORDING.columns}x{TUI_RECORDING.rows} is
              not yet encoded. It arrives with task 4.2; no terminal output is invented
              here.
            </p>
            <div className="tui-recording-controls" role="group" aria-label="TUI recording controls">
              <button
                type="button"
                className="tui-recording-tab"
                data-tui-transcript-toggle="terminal"
                aria-expanded={transcriptOpen}
                aria-controls="tui-recording-transcript"
                onClick={() => setTranscriptOpen((open) => !open)}
              >
                {transcriptOpen ? 'Hide transcript' : 'Show transcript'}
              </button>
            </div>
            {transcriptOpen ? (
              <div
                id="tui-recording-transcript"
                className="tui-transcript"
                data-tui-transcript="terminal"
              >
                <h4>Transcript — {TUI_RECORDING.title}</h4>
                <ul>
                  {TRANSCRIPT_LINES.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                <p>{TUI_RECORDING.alt}</p>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <figcaption>
        {TUI_RECORDING.alt} Real recording only — the terminal is shown from a real PTY
        session (task 4.2), never from invented output.
      </figcaption>
    </figure>
  );
}
