// Locale overlays keyed by stable primitive id
// (learning-primitives-and-progress task 3.3, DW-026; ADR-013/017/041;
// design D8; brief §7 Translation primitive). A translation maps stable
// primitive ids to localized bodies — ids, rubric versions and progress are
// identical across locales because the overlay never redefines the base
// pack: it only supplies replacement text bodies, keyed by the ids the base
// pack already declared. Fallback to the base locale is explicit and visible
// per primitive (`source: 'fallback'` with the base-locale label), never
// silently mixed; `missingTranslationIds` names every primitive that lacks
// a translation in the requested locale.
//
// Locale switching follows the assistance-level precedent exactly: the
// switch lives in the instance's recovery checkpoint (`displayLocale`), the
// creation pin (including its `locale`) is untouched, and no evidence,
// attempt, hint or primitive row is written — progress cannot reset and no
// second copy of the base pack is ever installed (AC-30). Ref-carrying
// primitives (validator-ref/action-ref/artefact-ref/rubric-ref/dependency)
// are locale-neutral by construction: an overlay entry for one refuses, and
// a question/playground overlay must restate the base behavioural fields
// unchanged, so a locale switch can change words but never behaviour.
//
// Offline (AC-15): the view resolves purely from local content — deterministic
// validators run at every posture, cached metadata is labelled stale when the
// registry is unreachable, and only network activities show unavailable.
import type { CheckResult, CheckRunContext, RegisteredCheckParams } from './checks.ts';
import type {
  LearningInstanceOutcome,
  LearningInstanceSnapshot,
  LearningInstances,
} from './instances.ts';
import {
  validateBody,
  isStableId,
  isPlainObject,
  type Primitive,
  type PrimitiveBody,
  type PrimitiveIssue,
  type PrimitivePack,
  type QuestionBody,
  type PlaygroundBody,
} from './primitives.ts';
import { resolveValidatorRef } from './primitives-exec.ts';

/** Visible label for a primitive shown in the base locale because its
 *  translation is missing (design D8: explicit, never silently mixed). */
export const BASE_LOCALE_FALLBACK_LABEL = 'fallback: base locale (no translation)' as const;

/** Visible label for a primitive shown from the requested locale overlay. */
export const LOCALIZED_LABEL = 'localized' as const;

/** Visible label for cached metadata served while the registry is unreachable. */
export const STALE_CACHE_LABEL = 'stale cache (registry unreachable)' as const;

// Pack-manifest language-tag grammar (packs/manifest.ts), restated here so the
// learning runtime does not invert its layering: `en`, `bn`, `en-US`, …
const LANGUAGE_TAG_RE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
const MAX_LOCALE_ENTRIES = 1024;
const MAX_LOCALE_TAG = 64;

/** Primitive kinds whose bodies name executable/host behaviour: locale-neutral,
 *  an overlay entry for one refuses (design D8 — words change, behaviour never does). */
const REF_CARRYING_KINDS: ReadonlySet<string> = new Set([
  'validator-ref',
  'action-ref',
  'artefact-ref',
  'rubric-ref',
  'dependency',
]);

export interface LocaleOverlayEntry {
  /** Stable primitive id the localized body is keyed by (base pack id). */
  primitiveId: string;
  /** Localized body, validated against the base primitive's kind and (for
   *  question/playground) its behavioural fields restated unchanged. */
  body: PrimitiveBody;
}

export interface LocaleOverlay {
  schemaVersion: 1;
  /** Namespaced id of the base pack this overlay localises. */
  baseId: string;
  /** Language tag of this overlay (e.g. `bn`). */
  locale: string;
  entries: LocaleOverlayEntry[];
}

export type LocaleOverlayValidation =
  | { ok: true; overlay: LocaleOverlay }
  | { ok: false; issues: PrimitiveIssue[] };

function refusal(issues: PrimitiveIssue[], path: string, reason: string): void {
  issues.push({ path, reason });
}

/**
 * Validate parsed locale-overlay JSON as data (design D8). Entries are keyed
 * by stable primitive id; every body is validated against the base
 * primitive's kind through the 2.1 loader's own body validator, so an
 * overlay body is exactly as constrained as a base body. When the base pack
 * is supplied, unknown ids, ref-carrying targets and behavioural drift
 * (a question's `responseType`/`validatorRef`, a playground's `component`)
 * refuse at their field paths.
 */
export function validateLocaleOverlay(input: unknown, basePack?: PrimitivePack): LocaleOverlayValidation {
  const issues: PrimitiveIssue[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, issues: [{ path: '$', reason: 'locale overlay must be a JSON object' }] };
  }
  for (const key of Object.keys(input)) {
    if (!['schemaVersion', 'baseId', 'locale', 'entries'].includes(key)) {
      refusal(issues, key, `unknown field "${key}"`);
    }
  }
  if (input['schemaVersion'] !== 1) {
    refusal(issues, 'schemaVersion', `unsupported locale overlay schemaVersion ${JSON.stringify(input['schemaVersion'])} (this validator reads 1)`);
  }
  const baseId = input['baseId'];
  if (!isStableId(baseId)) {
    refusal(issues, 'baseId', 'baseId must be the namespaced id of the base pack this overlay localises');
  } else if (basePack !== undefined && baseId !== basePack.id) {
    refusal(issues, 'baseId', `overlay localises "${baseId}" but the base pack is "${basePack.id}"`);
  }
  const locale = input['locale'];
  if (typeof locale !== 'string' || locale.length > MAX_LOCALE_TAG || !LANGUAGE_TAG_RE.test(locale)) {
    refusal(issues, 'locale', 'locale must be a language tag (e.g. "bn", "en-US")');
  }
  const rawEntries = input['entries'];
  if (!Array.isArray(rawEntries)) {
    refusal(issues, 'entries', 'entries must be an array of { primitiveId, body } keyed by stable primitive id');
    return { ok: false, issues };
  }
  if (rawEntries.length > MAX_LOCALE_ENTRIES) {
    refusal(issues, 'entries', `entries exceeds the cap ${MAX_LOCALE_ENTRIES}`);
    return { ok: false, issues };
  }

  const byId = basePack !== undefined ? new Map(basePack.primitives.map((p) => [p.id, p] as const)) : undefined;
  const seen = new Set<string>();
  const entries: LocaleOverlayEntry[] = [];
  rawEntries.forEach((raw, i) => {
    const where = `entries[${i}]`;
    if (!isPlainObject(raw)) {
      refusal(issues, where, 'overlay entry must be an object');
      return;
    }
    for (const key of Object.keys(raw)) {
      if (!['primitiveId', 'body'].includes(key)) refusal(issues, `${where}.${key}`, `unknown field "${key}"`);
    }
    const primitiveId = raw['primitiveId'];
    if (!isStableId(primitiveId)) {
      refusal(issues, `${where}.primitiveId`, 'primitiveId must be a stable namespaced primitive id (keyed on the base pack ids, design D8)');
      return;
    }
    if (seen.has(primitiveId)) {
      refusal(issues, `${where}.primitiveId`, `duplicate overlay entry for primitive "${primitiveId}"`);
      return;
    }
    seen.add(primitiveId);
    const bodyRaw = raw['body'];
    if (!isPlainObject(bodyRaw)) {
      refusal(issues, `${where}.body`, 'body must be an object');
      return;
    }
    const target = byId?.get(primitiveId);
    if (basePack !== undefined && target === undefined) {
      refusal(issues, `${where}.primitiveId`, `overlay entry names unknown primitive "${primitiveId}" in base pack "${basePack.id}"`);
      return;
    }
    if (target !== undefined && REF_CARRYING_KINDS.has(target.kind)) {
      refusal(issues, `${where}.primitiveId`, `primitive "${primitiveId}" is a ${target.kind}: ref-carrying primitives are locale-neutral and cannot be overlaid (design D8)`);
      return;
    }
    if (target === undefined) {
      // No base pack supplied: only generic labelled bodies can validate
      // (kind-specific shapes need the base primitive's kind). Callers with
      // the base pack get the full kind/behaviour checks above.
      const title = bodyRaw['title'];
      if (typeof bodyRaw['responseType'] === 'string' || typeof bodyRaw['ref'] === 'string' || typeof bodyRaw['component'] === 'string') {
        refusal(issues, `${where}.body`, 'cannot validate this overlay body without the base pack (kind-specific shape); pass the base pack to validateLocaleOverlay');
        return;
      }
      if (typeof title !== 'string' || title.trim() === '') {
        refusal(issues, `${where}.body.title`, 'body.title must be a bounded non-empty string');
        return;
      }
      const body = validateBody('content-block', bodyRaw, `${where}.body`, issues);
      if (body === null) return;
      entries.push({ primitiveId, body });
      return;
    }
    const body = validateBody(target.kind, bodyRaw, `${where}.body`, issues);
    if (body === null) return;
    // Behavioural fields are restated, never changed: a locale switch changes
    // words, never what the primitive does (design D8).
    if (target !== undefined && target.kind === 'question') {
      const base = target.body as QuestionBody;
      const over = body as QuestionBody;
      if (over.responseType !== base.responseType) {
        refusal(issues, `${where}.body.responseType`, `overlay changes responseType from "${base.responseType}" to "${over.responseType}": locales change words, never behaviour (design D8)`);
        return;
      }
      if (over.validatorRef !== base.validatorRef) {
        refusal(issues, `${where}.body.validatorRef`, `overlay changes validatorRef from ${JSON.stringify(base.validatorRef)} to ${JSON.stringify(over.validatorRef)}: locales change words, never behaviour (design D8)`);
        return;
      }
    }
    if (target !== undefined && target.kind === 'playground') {
      const base = target.body as PlaygroundBody;
      const over = body as PlaygroundBody;
      if (over.component !== base.component) {
        refusal(issues, `${where}.body.component`, `overlay changes playground component from "${base.component}" to "${over.component}": locales change words, never behaviour (design D8)`);
        return;
      }
    }
    entries.push({ primitiveId, body });
  });
  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, overlay: { schemaVersion: 1, baseId: baseId as string, locale: locale as string, entries } };
}

/** Where a resolved primitive's body came from — closed set, stable for callers. */
export type LocalePrimitiveSource = 'localized' | 'fallback' | 'base';

/** Offline availability of one resolved primitive (AC-15). */
export type LocalePrimitiveAvailability = 'available' | 'unavailable';

export interface ResolvedLocalePrimitive {
  /** The base pack's stable id — identical in every locale. */
  id: string;
  kind: Primitive['kind'];
  body: PrimitiveBody;
  source: LocalePrimitiveSource;
  /** Visible per-primitive label: `localized`, the labelled base fallback, or
   *  `null` when showing the base locale itself (nothing to hide or reveal). */
  label: string | null;
  /** Base locale tag on a `fallback` row; `null` otherwise. */
  fallbackLocale: string | null;
  availability: LocalePrimitiveAvailability;
  unavailableReason: string | null;
}

export interface LocaleViewOptions {
  /** Registry reachable: `false` labels cached metadata stale and marks
   *  network activities unavailable (AC-15). Default `true`. */
  online?: boolean;
  /** Cache timestamp (epoch ms) carried through when stale; informational. */
  cachedAt?: number;
  /** Base locale tag the pack ships in; fallback rows name it. Default `en`. */
  baseLocale?: string;
}

export interface LocaleView {
  locale: string;
  /** True when an overlay for `locale` resolved any.localized body. */
  overlaid: boolean;
  stale: boolean;
  staleLabel: string | null;
  cachedAt: number | null;
  /** Every primitive lacking a translation in `locale`, in pack order.
   *  Empty at the base locale; never hidden (design D8). */
  missingTranslationIds: string[];
  primitives: ResolvedLocalePrimitive[];
}

function networkActivity(primitive: Primitive): boolean {
  // Network activities are pack-authored labs/events whose body declares
  // network use (`network: 'true'` — pack bodies are string-valued data).
  // Everything else — reading, questions, deterministic checks — is local.
  const body = primitive.body as unknown as Record<string, unknown>;
  return primitive.kind === 'lab' && (body['network'] === true || body['network'] === 'true');
}

/**
 * Resolve the base pack under `locale` with `overlays` applied (design D8).
 * Pure: installs nothing, mutates nothing. At the base locale (or when no
 * overlay is installed for `locale`) every primitive is `base` with no label;
 * under an installed overlay, translated primitives are `localized` and the
 * rest are `fallback` — the base body, labelled — so missing translations
 * are reported per primitive, never silently mixed.
 */
export function resolveLocaleView(
  pack: PrimitivePack,
  overlays: readonly LocaleOverlay[],
  locale: string,
  options: LocaleViewOptions = {},
): LocaleView {
  const online = options.online !== false;
  const overlay = overlays.find((o) => o.locale === locale && o.baseId === pack.id);
  const byId = new Map((overlay?.entries ?? []).map((e) => [e.primitiveId, e.body] as const));
  const overlaid = overlay !== undefined && overlay.entries.length > 0;
  const missingTranslationIds: string[] = [];
  const primitives: ResolvedLocalePrimitive[] = pack.primitives.map((primitive) => {
    const localizedBody = byId.get(primitive.id);
    let source: LocalePrimitiveSource;
    let label: string | null;
    let body: PrimitiveBody;
    let fallbackLocale: string | null = null;
    if (localizedBody !== undefined) {
      source = 'localized';
      label = LOCALIZED_LABEL;
      body = localizedBody;
    } else if (overlaid) {
      source = 'fallback';
      label = BASE_LOCALE_FALLBACK_LABEL;
      fallbackLocale = options.baseLocale ?? 'en';
      body = primitive.body;
      missingTranslationIds.push(primitive.id);
    } else {
      source = 'base';
      label = null;
      body = primitive.body;
    }
    const needsNetwork = networkActivity(primitive);
    const available = online || !needsNetwork;
    return {
      id: primitive.id,
      kind: primitive.kind,
      body,
      source,
      label,
      fallbackLocale,
      availability: available ? 'available' : 'unavailable',
      unavailableReason: available ? null : `network activity "${primitive.id}" is unavailable offline (registry unreachable)`,
    };
  });
  return {
    locale,
    overlaid,
    stale: !online,
    staleLabel: online ? null : STALE_CACHE_LABEL,
    cachedAt: options.cachedAt ?? null,
    missingTranslationIds,
    primitives,
  };
}

export type LocaleOverlayRefusalReason =
  | 'invalid-input'
  | 'no-instance'
  | 'invalid-transition';

export type LocaleSwitchOutcome = LearningInstanceOutcome<LocaleSwitchResult>;

export interface LocaleSwitchResult {
  instanceId: string;
  previousLocale: string;
  locale: string;
  /** Evidence-derived progress at the moment of the switch (unchanged by it). */
  progress: LearningInstanceSnapshot['derived']['progress'];
}

export interface LocaleRunValidatorInput {
  instanceId: string;
  primitiveId: string;
  ref: string;
  /** Host-supplied check params, never pack data (same rule as the seam). */
  params?: RegisteredCheckParams;
  checkContext?: CheckRunContext;
}

export type LocaleRunValidatorRefusalReason =
  | LocaleOverlayRefusalReason
  | 'unknown-primitive'
  | 'unregistered-validator'
  | 'invalid-ref'
  | 'arbitrary-code';

export type LocaleRunValidatorOutcome =
  | {
      status: 'ok';
      /** True when the deterministic check passed (evidence recorded). */
      verified: boolean;
      check: CheckResult;
      derived: LearningInstanceSnapshot['derived'];
    }
  | { status: 'refused'; reason: LocaleRunValidatorRefusalReason; detail: string };

/** Checkpoint writer for locale switches: hosts inject the store's
 *  `setLearningInstanceCheckpoint` (the patch merges into the recovery
 *  checkpoint JSON; the pin columns are never touched). */
export type LocaleCheckpointWriter = (instanceId: string, patch: Record<string, unknown>) => void;

export interface LocaleOverlayDeps {
  instances: LearningInstances;
  /** The single installed base pack the overlays localise. */
  pack: PrimitivePack;
  /** Installed locale overlays for that pack (keyed by stable primitive id). */
  overlays: readonly LocaleOverlay[];
  /** Base locale tag the pack ships in; fallback rows name it. Default `en`. */
  baseLocale?: string;
  /** Locale-switch persistence. Absent means `switchLocale` refuses honestly. */
  checkpoint?: LocaleCheckpointWriter;
  /** Deterministic-check deps the host injects; a run may override per call. */
  checkContext?: CheckRunContext;
}

export interface LocaleOverlays {
  /** The locale in force for an instance: the checkpoint switch if present,
   *  else the creation pin (`instance.locale`). Throws when the instance
   *  does not exist (a caller bug, mirroring `effectiveLevel`). */
  effectiveLocale(instanceId: string): string;
  /** Switch the instance's display locale. Mutates only the recovery
   *  checkpoint: the pin (including its `locale`), rubric version, evidence,
   *  attempts and pinned primitives are untouched — progress cannot reset
   *  and no duplicate base pack is installed (AC-30). */
  switchLocale(instanceId: string, locale: string): LocaleSwitchOutcome;
  /** The resolved locale view of the base pack at the instance's effective
   *  locale (or an explicit `locale`), purely from local content (AC-15). */
  viewFor(
    instanceId: string,
    options?: LocaleViewOptions & { locale?: string },
  ): LearningInstanceOutcome<LocaleView>;
  /** Run a host validator-ref through the execution seam — deterministic
   *  checks run identically in every locale and offline, and record the
   *  outcome through the instance store (AC-15). */
  runDeterministicValidator(
    input: LocaleRunValidatorInput,
  ): Promise<LocaleRunValidatorOutcome>;
}

const CHECKPOINT_LOCALE_KEY = 'displayLocale';

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Create the locale-overlay port over the landed instance store and pack. */
export function createLocaleOverlays(deps: LocaleOverlayDeps): LocaleOverlays {
  const { instances, pack, overlays } = deps;
  const baseLocale = deps.baseLocale ?? 'en';

  function snapshot(instanceId: string): LearningInstanceSnapshot | null {
    const outcome = instances.getInstance(instanceId);
    return outcome.status === 'ok' ? outcome.value : null;
  }

  function installedLocale(locale: string): boolean {
    return locale === baseLocale || overlays.some((o) => o.locale === locale && o.baseId === pack.id);
  }

  function effectiveLocaleOf(snap: LearningInstanceSnapshot): string {
    const switched = snap.instance.recoveryCheckpoint[CHECKPOINT_LOCALE_KEY];
    return typeof switched === 'string' && switched.trim() !== '' ? switched : snap.instance.locale;
  }

  function effectiveLocale(instanceId: string): string {
    const snap = snapshot(instanceId);
    if (!snap) throw new Error(`no learning instance "${instanceId}"`);
    return effectiveLocaleOf(snap);
  }

  function switchLocale(instanceId: string, locale: string): LocaleSwitchOutcome {
    if (!nonEmpty(instanceId)) {
      return { status: 'refused', reason: 'invalid-input', detail: 'switchLocale needs an instance id' };
    }
    if (typeof locale !== 'string' || locale.length > MAX_LOCALE_TAG || !LANGUAGE_TAG_RE.test(locale)) {
      return { status: 'refused', reason: 'invalid-input', detail: `switchLocale: "${String(locale)}" is not a language tag (e.g. "bn", "en-US")` };
    }
    const before = snapshot(instanceId);
    if (!before) {
      return { status: 'refused', reason: 'no-instance', detail: `no learning instance "${instanceId}"` };
    }
    if (before.instance.lifecycleOverlay === 'archived') {
      return {
        status: 'refused',
        reason: 'invalid-transition',
        detail: `instance "${instanceId}" is archived and read-only`,
      };
    }
    if (!installedLocale(locale)) {
      return {
        status: 'refused',
        reason: 'invalid-input',
        detail: `locale "${locale}" is not installed for pack "${pack.id}" (installed: ${[baseLocale, ...overlays.map((o) => o.locale)].join(', ')})`,
      };
    }
    if (!deps.checkpoint) {
      return {
        status: 'refused',
        reason: 'invalid-input',
        detail: 'switchLocale needs a checkpoint writer (inject the store checkpoint seam)',
      };
    }
    const previousLocale = effectiveLocaleOf(before);
    try {
      deps.checkpoint(instanceId, { [CHECKPOINT_LOCALE_KEY]: locale });
    } catch (err) {
      return { status: 'refused', reason: 'invalid-input', detail: `switchLocale failed: ${errText(err)}` };
    }
    return {
      status: 'ok',
      value: { instanceId, previousLocale, locale, progress: before.derived.progress },
    };
  }

  function viewFor(
    instanceId: string,
    options: LocaleViewOptions & { locale?: string } = {},
  ): LearningInstanceOutcome<LocaleView> {
    if (!nonEmpty(instanceId)) {
      return { status: 'refused', reason: 'invalid-input', detail: 'viewFor needs an instance id' };
    }
    const snap = snapshot(instanceId);
    if (!snap) {
      return { status: 'refused', reason: 'no-instance', detail: `no learning instance "${instanceId}"` };
    }
    const locale = options.locale ?? effectiveLocaleOf(snap);
    const view = resolveLocaleView(pack, overlays, locale, { ...options, baseLocale: options.baseLocale ?? baseLocale });
    return { status: 'ok', value: view };
  }

  async function runDeterministicValidator(
    input: LocaleRunValidatorInput,
  ): Promise<LocaleRunValidatorOutcome> {
    if (!input || !nonEmpty(input.instanceId) || !nonEmpty(input.primitiveId) || !nonEmpty(input.ref)) {
      return { status: 'refused', reason: 'invalid-input', detail: 'runDeterministicValidator needs an instance id, a primitive id and a validator ref' };
    }
    const snap = snapshot(input.instanceId);
    if (!snap) return { status: 'refused', reason: 'no-instance', detail: `no learning instance "${input.instanceId}"` };
    if (!snap.primitives.some((p) => p.primitiveId === input.primitiveId)) {
      return {
        status: 'refused',
        reason: 'unknown-primitive',
        detail: `primitive "${input.primitiveId}" is not pinned in instance "${input.instanceId}"`,
      };
    }
    const checkContext = input.checkContext ?? deps.checkContext;
    if (!checkContext) {
      return { status: 'refused', reason: 'invalid-input', detail: 'runDeterministicValidator needs a check context (host-injected)' };
    }
    // Deterministic checks run identically in every locale and offline —
    // the locale never reaches the seam, and the outcome is recorded
    // through the instance store as evidence (AC-15).
    const resolved = await resolveValidatorRef({ ref: input.ref }, {
      checkContext,
      params: input.params,
    });
    if (!resolved.ok) {
      const reason: LocaleRunValidatorRefusalReason =
        resolved.reason === 'unregistered-validator' ? 'unregistered-validator'
        : resolved.reason === 'arbitrary-code' ? 'arbitrary-code'
        : 'invalid-ref';
      return { status: 'refused', reason, detail: resolved.detail };
    }
    const check = resolved.result;
    if (!check.passed) {
      return { status: 'ok', verified: false, check, derived: snap.derived };
    }
    const verified = instances.recordPrimitiveVerification({
      instanceId: input.instanceId,
      primitiveId: input.primitiveId,
      evidenceRefs: [`validator:${resolved.ref}`],
      verified: true,
    });
    if (verified.status === 'refused') {
      return { status: 'refused', reason: 'invalid-input', detail: verified.detail };
    }
    return { status: 'ok', verified: true, check, derived: verified.value.derived };
  }

  return { effectiveLocale, switchLocale, viewFor, runDeterministicValidator };
}
