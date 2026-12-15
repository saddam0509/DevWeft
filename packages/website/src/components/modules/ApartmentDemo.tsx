// Browser-only apartment-maintenance demo (M9, R-J07;
// openspec/changes/website-v2-story tasks.md 3.4, brief WEB-03 +
// §4 flagship mission, QA-20; DW-001/DW-003/DW-021/DW-026;
// ADR-035). A deterministic, in-memory exercise: simulated building
// chat → spot the problems → choose an MVP scope → inspect a sample
// OpenSpec → compare architectures → preview test evidence — with
// Reset and Replay controls. Labelled "Illustrative learning demo"
// until missions ship.
//
// Accessibility: every control is a real <button> (44px targets),
// the problem picker uses real labelled checkboxes, MVP choices are
// real radios, progress is announced via aria-live, arrow keys move
// between stages, and the full simulation is rendered as a static
// ordered summary (always in the DOM) so reduced-motion and no-JS
// readers lose nothing. No network requests, no storage, no forms,
// no personal input — state lives only in React memory and resets
// on Replay/Reset.
//
// Data and state helpers live in ./apartment-demo.ts (pure,
// node-testable); styles live in ./modules.css.
import { useState } from 'react';
import './modules.css';
import {
  APARTMENT_CHAT,
  APARTMENT_CHECKS,
  APARTMENT_DEMO_LABEL,
  APARTMENT_MVP_OPTIONS,
  APARTMENT_PROBLEMS,
  APARTMENT_STAGES,
  advanceApartmentStage,
  apartmentProgress,
  initialApartmentState,
  replayApartmentState,
  resetApartmentState,
  selectApartmentMvp,
  toggleApartmentProblem,
} from './apartment-demo.ts';
import type { ApartmentDemoState } from './apartment-demo.ts';

export {
  APARTMENT_CHAT,
  APARTMENT_CHECKS,
  APARTMENT_DEMO_LABEL,
  APARTMENT_MVP_OPTIONS,
  APARTMENT_PROBLEMS,
  APARTMENT_STAGES,
  advanceApartmentStage,
  apartmentProgress,
  initialApartmentState,
  replayApartmentState,
  resetApartmentState,
  selectApartmentMvp,
  toggleApartmentProblem,
};
export type { ApartmentDemoState } from './apartment-demo.ts';

export function ApartmentDemo() {
  const [state, setState] = useState<ApartmentDemoState>(initialApartmentState);
  const progress = apartmentProgress(state);
  const stage = APARTMENT_STAGES[progress.stageIndex]!;
  const isLast = progress.stageIndex === APARTMENT_STAGES.length - 1;

  const onStageKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setState((current) => advanceApartmentStage(current));
    }
  };

  return (
    <figure
      className="apartment-demo app-frame"
      data-apartment-demo
      data-module="m9-demo"
      aria-label="Apartment maintenance learning demo: from building chat to test evidence"
    >
      <div className="apartment-demo-bar" aria-hidden="true">
        <span className="apartment-demo-title">A Better Place to Live — try the first steps</span>
        <span className="apartment-demo-swatch" data-illustration-label>
          {APARTMENT_DEMO_LABEL}
        </span>
      </div>

      <p className="apartment-demo-label" data-apartment-label>
        {APARTMENT_DEMO_LABEL} — fictional residents and synthetic data; nothing you
        tick or choose leaves this page, and nothing is stored.
      </p>

      <div className="apartment-demo-controls">
        <button
          type="button"
          className="apartment-demo-btn"
          data-apartment-reset
          aria-label="Reset the demo to its starting point"
          onClick={() => setState((current) => resetApartmentState(current))}
        >
          Reset
        </button>
        <p className="apartment-demo-progress" data-apartment-progress aria-live="polite">
          Stage {progress.stageIndex + 1} of {APARTMENT_STAGES.length}: {stage.title}
        </p>
        <button
          type="button"
          className="apartment-demo-btn"
          data-apartment-replay
          aria-label="Replay the demo from stage one"
          onClick={() => setState((current) => replayApartmentState(current))}
        >
          Replay
        </button>
      </div>

      <div
        className="apartment-demo-stage"
        data-apartment-stage={stage.id}
        tabIndex={0}
        role="group"
        aria-label={`Demo stage: ${stage.title}. Use the Next button or the right arrow key to advance.`}
        onKeyDown={onStageKeyDown}
      >
        <h3>{stage.title}</h3>
        <p>{stage.body}</p>

        {stage.id === 'chat' && (
          <ol className="apartment-demo-chat" data-apartment-chat>
            {APARTMENT_CHAT.map((message) => (
              <li key={message.id}>
                <strong>{message.speaker}:</strong> {message.text}
              </li>
            ))}
          </ol>
        )}

        {stage.id === 'problems' && (
          <>
            <p className="apartment-demo-score" aria-live="polite">
              Problems found: {progress.problemsFound} of {progress.problemsSeeded}
            </p>
            <ul className="apartment-demo-problems">
              {APARTMENT_PROBLEMS.map((problem) => {
                const checked = state.selectedProblems.has(problem.id);
                return (
                  <li key={problem.id}>
                    <label className="apartment-demo-problem">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setState((current) => toggleApartmentProblem(current, problem.id))
                        }
                      />
                      <span>{problem.label}</span>
                    </label>
                    {checked && (
                      <p className="apartment-demo-feedback" data-apartment-feedback={problem.id}>
                        {problem.feedback}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {stage.id === 'mvp' && (
          <>
            <fieldset className="apartment-demo-mvp">
              <legend>Choose the scope for a first version</legend>
              {APARTMENT_MVP_OPTIONS.map((option) => (
                <label key={option.id} className="apartment-demo-mvp-option">
                  <input
                    type="radio"
                    name="apartment-mvp"
                    value={option.id}
                    checked={state.mvpId === option.id}
                    onChange={() =>
                      setState((current) => selectApartmentMvp(current, option.id))
                    }
                  />
                  <span>
                    <strong>{option.label}.</strong> {option.detail}
                  </span>
                </label>
              ))}
            </fieldset>
            <p className="apartment-demo-note">
              Excluded from every option above: automatic WhatsApp ingestion and
              payment processing. Urgent hazards use the building&rsquo;s emergency
              procedure — never an experimental app.
            </p>
          </>
        )}

        {stage.id === 'spec' && (
          <figure className="apartment-demo-specimen">
            <figcaption>Sample OpenSpec excerpt (illustrative — not a shipped mission)</figcaption>
            <pre tabIndex={0}>
              <code>{`### Requirement: Complaint lifecycle has explicit transitions
A resident complaint SHALL move submitted -> acknowledged -> assigned ->
in-progress -> resolved -> closed, with overdue/no-show as explicit rules.

#### Scenario: Missed visit surfaces a follow-up
- WHEN the due time passes with no attendance recorded
- THEN the complaint shows overdue/no-show and a follow-up can be recorded`}</code>
            </pre>
          </figure>
        )}

        {stage.id === 'architecture' && (
          <ul className="apartment-demo-architecture">
            <li>
              <strong>Local-first:</strong> a reviewed local service with synthetic
              data on your own machine. No account, no hosting bill; roles still
              enforced by the server.
            </li>
            <li>
              <strong>Hosted pilot:</strong> a static page plus a database with
              server-side authorisation and row-level isolation. Terms, limits and
              restore behaviour must be verified before launch — a copied export
              is not a tested restore.
            </li>
          </ul>
        )}

        {stage.id === 'evidence' && (
          <ul className="apartment-demo-checks" data-apartment-checks>
            {APARTMENT_CHECKS.map((check) => (
              <li key={check.id}>
                <strong>{check.label}.</strong> {check.detail}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="apartment-demo-actions">
        <button
          type="button"
          className="apartment-demo-btn apartment-demo-btn-primary"
          data-apartment-next
          disabled={isLast}
          onClick={() => setState((current) => advanceApartmentStage(current))}
        >
          Next stage
        </button>
        {isLast && (
          <span className="apartment-demo-done" aria-live="polite">
            Demo complete — Replay runs it again from stage one.
          </span>
        )}
      </div>

      <ol className="apartment-demo-summary" data-apartment-summary>
        {APARTMENT_STAGES.map((entry) => (
          <li key={entry.id}>
            <strong>{entry.title}</strong> — {entry.body}
          </li>
        ))}
      </ol>

      <figcaption>
        {APARTMENT_DEMO_LABEL}: a simulated building chat, a problem-spotting
        exercise, an MVP choice, a sample spec, architecture options and a preview
        of test evidence. Missions have not shipped — this demo invents no results
        and claims no live model calls.
      </figcaption>
    </figure>
  );
}
