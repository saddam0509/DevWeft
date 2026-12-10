// Shared presentation (DW-003, DW-021; ADR-019/020): the one labelled shape
// the web UI and the TUI render identically. There is no separate learning
// surface — both surfaces consume these presented records, so the generated
// label and the task/diff link are the same everywhere an aid appears.
import type { ExplanationRecord } from './learning.ts';
import type { GitAid, DebugChecklist } from './aids.ts';

/** One surface's rendering sink (web UI view or TUI view). */
export interface PresentationSink {
  readonly surface: 'web-ui' | 'tui';
  showExplanation(record: PresentedExplanation): void;
  showAids(aids: PresentedAids): void;
}

/** The labelled explanation as presented beside its diff. */
export interface PresentedExplanation {
  taskId: string;
  diffRef: string;
  model: string;
  generatedAt: number;
  text: string;
  label: 'generated';
  linkText: string;
}

/** Non-model aids as presented (command equivalents, checklist entry point). */
export interface PresentedAids {
  git: GitAid[];
  checklist: DebugChecklist | null;
}

export function presentExplanation(record: ExplanationRecord, sink: PresentationSink): PresentedExplanation {
  const presented: PresentedExplanation = {
    taskId: record.taskId,
    diffRef: record.diffRef,
    model: record.model,
    generatedAt: record.generatedAt,
    text: record.text,
    label: 'generated',
    linkText: `Generated explanation for task ${record.taskId} (${record.diffRef}) by ${record.model}`,
  };
  sink.showExplanation(presented);
  return presented;
}

export function presentAids(aids: PresentedAids, sink: PresentationSink): PresentedAids {
  sink.showAids(aids);
  return aids;
}
