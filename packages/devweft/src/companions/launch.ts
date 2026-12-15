// Explicit-action companion launch (DW-025; ADR-017/018/021; change
// design-companions task 3.1, R-P01h; design D3): a companion is launched
// only from an explicit user action, and only after the R-P01e fail-closed
// dispatch gate (dispatch.ts) allows it. Detect/list/import never reach
// this seam — probes, catalogue reads and manual import launch nothing.
// The opener is injected (production opener bound by serve; tests stub
// it): this module spawns nothing itself, downloads nothing, runs no
// installer, and only ever hands the opener a catalogue launch target
// (loopback URL, PATH binary, desktop install path, or the built-in).
import { BUILT_IN_MERMAID, DESIGN_COMPANIONS, listDesignCompanions } from './catalogue.ts';
import type { DesignCompanion } from './catalogue.ts';
import { checkCompanionDispatch } from './dispatch.ts';
import type { CompanionDispatchBlockReason, CompanionRouteClass } from './dispatch.ts';
import { homedir } from 'node:os';
import { expandHome } from './probes.ts';
import type { CompanionPlatform } from './types.ts';

/** What an explicit launch asks the opener to open. */
export type CompanionLaunchTarget =
  | { kind: 'loopback-url'; target: string }
  | { kind: 'path-binary'; target: string }
  | { kind: 'install-path'; target: string }
  | { kind: 'built-in'; target: string };

/** One explicit launch request. `explicitAction` must be literally true. */
export interface CompanionLaunchInput {
  companionId: string;
  /** True only when the user explicitly asked to launch (CLI/API action). */
  explicitAction?: boolean | undefined;
  /** Verified route class for the gate; omit = unverifiable = refused. */
  routeClass?: CompanionRouteClass | undefined;
  /** Explicit config permission for a paid route (bound by serve from
   *  config, never from a request body). Defaults false. */
  allowPaidRoute?: boolean | undefined;
  /** Override for companions that make no model call; Excalidraw (and the
   *  built-in Mermaid) default to no-model-call, matching the serve gate. */
  modelCall?: boolean | undefined;
  /** Injected opener (path/URL only, no shell string). Absent ⇒ refused
   *  as `opener-failed` for non-built-in companions. */
  opener?: ((target: CompanionLaunchTarget) => Promise<void> | void) | undefined;
}

export type CompanionLaunchRefusalReason =
  | 'no-explicit-action'
  | 'not-detected-target'
  | 'opener-failed'
  | CompanionDispatchBlockReason;

/** Launch outcome: launched (with the target opened) or refused before opening. */
export type CompanionLaunchResult =
  | { launched: true; companionId: string; target: CompanionLaunchTarget }
  | {
      launched: false;
      companionId: string;
      reason: CompanionLaunchRefusalReason;
      detail: string;
      alternatives: string[];
    };

function launchAlternatives(excludeId: string): string[] {
  const names = listDesignCompanions(DESIGN_COMPANIONS)
    .filter((view) => !view.mayBePaid && view.id !== excludeId)
    .map((view) => view.name);
  const out = [
    ...names.map((name) => `Use ${name}, a free companion`),
    `Use ${BUILT_IN_MERMAID.name}, the built-in free diagram route`,
    'Import exported design files (PNG, SVG, .excalidraw, .penpot) manually',
  ];
  return [...new Set(out)];
}

function refused(
  companionId: string,
  reason: CompanionLaunchRefusalReason,
  detail: string,
): CompanionLaunchResult {
  return { launched: false, companionId, reason, detail, alternatives: launchAlternatives(companionId) };
}

function entryFor(companionId: string): DesignCompanion {
  if (companionId === BUILT_IN_MERMAID.id) return BUILT_IN_MERMAID;
  const entry = DESIGN_COMPANIONS.find((c) => c.id === companionId && c.status === 'approved');
  if (entry === undefined) throw new Error(`unknown design companion: ${companionId}`);
  return entry;
}

function hostPlatform(): CompanionPlatform {
  const p = process.platform;
  return p === 'darwin' || p === 'win32' ? p : 'linux';
}

function isLoopbackUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.hostname === '::1';
  } catch {
    return false;
  }
}

/** The catalogue launch target for an entry, or undefined when the
 *  catalogue names nothing launchable (no loopback URL, PATH binary or
 *  install path on this platform). Loopback URLs are re-validated here:
 *  only a loopback target is ever handed to the opener as a URL. */
export function companionLaunchTarget(entry: DesignCompanion, homeDir: string = homedir()): CompanionLaunchTarget | undefined {
  if (entry.builtIn === true || entry.id === BUILT_IN_MERMAID.id) {
    return { kind: 'built-in', target: entry.id };
  }
  const loopback = entry.probe.loopbackUrls.find((u) => isLoopbackUrl(u));
  if (loopback !== undefined) return { kind: 'loopback-url', target: loopback };
  const binary = entry.probe.pathBinaries?.find((b) => b.trim() !== '');
  if (binary !== undefined) return { kind: 'path-binary', target: binary };
  const install = entry.probe.installPaths[hostPlatform()]?.find((p) => p.trim() !== '');
  if (install !== undefined) return { kind: 'install-path', target: expandHome(install, homeDir) };
  return undefined;
}

/**
 * Launch a companion on explicit action only, gate-first:
 *  1. unknown/candidate id ⇒ throws `unknown design companion: <id>`
 *     (the api layer words 404), opener never runs;
 *  2. `explicitAction !== true` ⇒ refused `no-explicit-action`;
 *  3. the built-in Mermaid reports launched (already available) and
 *     spawns nothing;
 *  4. the R-P01e `checkCompanionDispatch` gate decides before any
 *     opener call — a refusal carries its reason and alternatives;
 *  5. only then is the injected opener called once with the catalogue
 *     target. An opener failure is reported, never claimed launched.
 */
export async function launchCompanion(input: CompanionLaunchInput): Promise<CompanionLaunchResult> {
  const entry = entryFor(input.companionId);
  if (input.explicitAction !== true) {
    return refused(
      input.companionId,
      'no-explicit-action',
      'launch requires an explicit user action; nothing was launched',
    );
  }
  if (entry.builtIn === true || entry.id === BUILT_IN_MERMAID.id) {
    return { launched: true, companionId: entry.id, target: { kind: 'built-in', target: entry.id } };
  }
  const modelCall = input.modelCall ?? entry.id !== 'excalidraw';
  const gate = checkCompanionDispatch({
    companionId: entry.id,
    costClass: entry.costClass,
    ...(input.routeClass !== undefined ? { routeClass: input.routeClass } : {}),
    modelCall,
    allowPaidRoute: input.allowPaidRoute === true,
  });
  if (!gate.allowed) {
    return refused(input.companionId, gate.reason ?? 'route-unknown', gate.detail);
  }
  const target = companionLaunchTarget(entry);
  if (target === undefined) {
    return refused(
      input.companionId,
      'not-detected-target',
      'this companion has no launchable local target in the catalogue; nothing was launched',
    );
  }
  if (input.opener === undefined) {
    return refused(input.companionId, 'opener-failed', 'no companion opener is configured; nothing was launched');
  }
  try {
    await input.opener(target);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return refused(input.companionId, 'opener-failed', `failed to open the companion: ${message}`);
  }
  return { launched: true, companionId: entry.id, target };
}
