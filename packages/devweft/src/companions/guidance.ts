// Owner-run install guidance (DW-025; ADR-021, ADR-028, ADR-035; change
// design-companions task 2.3, R-P01c): plain text the user runs herself when
// a companion is missing. This module only builds strings — it never
// downloads, spawns an installer, or writes global agent configuration
// (`od mcp install` is never run). OpenDesign steps point only to the
// source and Docker routes, which send no telemetry; its Local AI step
// preselects a paid CLI and tests it immediately, so the guidance warns
// about that default (register task 1.5, OA-28 PoC).
import { DESIGN_COMPANIONS } from './catalogue.ts';
import type { DesignCompanion } from './catalogue.ts';
import type { InstallGuidance } from './types.ts';

function entryFor(companionId: string): DesignCompanion {
  const entry = DESIGN_COMPANIONS.find((c) => c.id === companionId);
  if (entry === undefined) throw new Error(`unknown design companion: ${companionId}`);
  return entry;
}

/**
 * Build the owner-run install guidance for one companion: ordered plain-text
 * steps, the licence line, the canonical source URL and any warnings the
 * user must see first. Pure value construction — building it spawns nothing.
 */
export function companionInstallGuidance(companionId: string): InstallGuidance {
  const entry = entryFor(companionId);
  const steps: string[] = [];
  const warnings: string[] = [];

  switch (entry.id) {
    case 'opendesign':
      steps.push(
        'Get the source from the canonical repository: https://github.com/nexu-io/open-design',
        'Build and run it from a checkout you control (source or Docker; both send no telemetry).',
        'Point it at loopback only (127.0.0.1) and use "Local AI → OpenCode" or BYOK on a verified free route.',
      );
      warnings.push(
        'The official macOS/Windows desktop builds send safety and reliability telemetry that cannot be turned off; the source and Docker routes send none.',
        'OpenDesign "Local AI" preselects a paid CLI and tests it immediately — choose "Local AI → OpenCode" or a free BYOK route explicitly before continuing.',
        'Never run `od mcp install`: it writes into global agent configuration.',
      );
      break;
    case 'excalidraw':
      steps.push(
        'Get the source from https://github.com/excalidraw/excalidraw and run your own copy, or use a self-hosted instance you control.',
        'Excalidraw calls no model and needs no account; .excalidraw files stay on your machine.',
      );
      warnings.push('The hosted excalidraw.com site is shown only as a user-chosen option; DevWeft defaults to local or self-hosted copies.');
      break;
    case 'penpot':
      steps.push(
        'Get the source from https://github.com/penpot/penpot and self-host it (for example with Docker) on your own machine or server.',
        'Self-hosted Penpot is free and designs stay on your server; the hosted service would receive them instead.',
      );
      warnings.push('Penpot MCP connects only through the specialist approval gate, per task; it is off by default.');
      break;
    case 'open-codesign':
      steps.push(
        'Get the canonical build from https://github.com/OpenCoworkAI/open-codesign (same-name forks exist — use the canonical release artefacts or a path you chose).',
        'Bring your own model: connect only a key or subscription you already hold.',
      );
      warnings.push('Your own key or subscription drives cost; unknown or paid model routes are refused before dispatch.');
      break;
    case 'pencil':
      steps.push(
        'Get Pencil.dev (pen.dev) from https://www.pen.dev/ yourself; DevWeft never bundles it and never signs you in.',
        'Install it where you choose and point DevWeft at the install path you confirmed.',
      );
      warnings.push('Proprietary terms; cost unknown and treated as paid — check the current pricing before use.');
      break;
    default:
      steps.push(
        `Get ${entry.name} from its canonical source: ${entry.sourceUrl}`,
        'Install it yourself, outside DevWeft; DevWeft only detects and explains it.',
      );
      break;
  }

  return {
    companionId: entry.id,
    title: `Install ${entry.name} yourself`,
    steps,
    licenceLine: `${entry.name} — ${entry.licence}`,
    sourceUrl: entry.sourceUrl,
    warnings,
  };
}
