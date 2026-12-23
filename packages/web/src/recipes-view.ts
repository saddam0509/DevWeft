// Recipes gallery view markup (M10-04, DW-003/DW-005; ADR-041
// decisions 3–4): pure functions returning React elements WITHOUT JSX
// syntax — this file carries a `.ts` extension so Node's test runner
// can import it directly (the render test server-renders it; `.tsx`
// imports fail under `node --test` with ERR_UNKNOWN_FILE_EXTENSION,
// as plugins-view.ts documents). React escapes every text child, so
// all server-supplied text stays inert data. State, fetches and event
// wiring live in the container (main.tsx); formatting and import-parsing
// logic lives in recipes.ts.
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { FailureState } from './failure.ts';
import {
  RECIPES_EMPTY_HINT,
  RECIPES_EMPTY_MESSAGE,
  planChangeLine,
  planMissingLine,
  recipeCardLines,
  type Recipe,
  type RecipeImportPreview,
  type RecipePlan,
  type RecipeSummary,
} from './recipes.ts';
import { PageHeader, ModalDialog, EmptyStateView, btnClass } from './primitives-view.ts';

export interface RecipesViewProps {
  recipes: RecipeSummary[] | null;
  /** Requirement labels per recipe id, loaded from details (cards). */
  requiresById?: Record<string, string>;
  failure: FailureState | null;
  scopes: readonly string[];
  /** Detail of the opened recipe (null while closed / loading). */
  detail: Recipe | null;
  detailFailure: FailureState | null;
  detailLoading?: boolean;
  openedId: string | null;
  /** The shown plan (diff before apply) and whether applying is in flight. */
  plan: RecipePlan | null;
  planFailure: string | null;
  planning?: boolean;
  confirmOpen?: boolean;
  confirmOverlay?: boolean;
  applying?: boolean;
  applied: RecipePlan | null;
  applyFailure: string | null;
  /** Import: chosen file name, preview, parse/import failures. */
  importFileName?: string | null;
  importPreview: RecipeImportPreview | { ok: false; error: string } | null;
  importFailure: string | null;
  importing?: boolean;
  notice?: string | null;
  onRetry?: () => void;
  onOpen?: (id: string) => void;
  onCloseDetail?: () => void;
  onPlan?: (id: string) => void;
  onBeginApply?: () => void;
  onCancelApply?: () => void;
  onConfirmOverlay?: (value: boolean) => void;
  onConfirmApply?: () => void;
  onFile?: (file: { name: string; text: string }) => void;
  onImport?: () => void;
  onDismissImport?: () => void;
  /** Import modal open state (container-owned). */
  importOpen?: boolean;
  onOpenImport?: () => void;
  onCloseImport?: () => void;
}

const h = createElement;

function failurePanel(failure: FailureState, onRetry?: () => void): ReactElement {
  const heading = failure.kind === 'unreachable' ? 'Controller unreachable' : failure.kind === 'not-admitted' ? 'Not admitted' : failure.kind === 'empty' ? 'Empty' : 'Request failed';
  const children: ReactNode[] = [
    h('h2', { key: 'h' }, heading),
    h('p', { key: 'm' }, failure.message),
  ];
  if (failure.retryable && onRetry) {
    children.push(h('button', { key: 'r', type: 'button', className: btnClass('secondary'), onClick: onRetry }, 'Retry'));
  }
  return h('section', { className: 'panel', role: 'status', 'aria-label': 'Request state' }, children);
}

function planDiff(plan: RecipePlan): ReactElement[] {
  const out: ReactElement[] = [];
  out.push(h('h3', { key: 'h' }, `Plan for ${plan.recipeId}`));
  if (plan.changes.length === 0) {
    out.push(h('p', { key: 'no-changes' }, 'This plan changes nothing.'));
  } else {
    out.push(
      h('ul', { key: 'changes', className: 'plan-changes' }, plan.changes.map((c, i) => h('li', { key: i }, planChangeLine(c)))),
    );
  }
  if (plan.missing.length > 0) {
    out.push(
      h('h4', { key: 'missing-h' }, 'Missing requirements'),
      h('ul', { key: 'missing', className: 'plan-missing' }, plan.missing.map((m, i) => h('li', { key: i }, planMissingLine(m)))),
    );
  }
  if (plan.unverifiedFree.length > 0) {
    out.push(
      h('h4', { key: 'unverified-h' }, 'Unverified free claims (treated as paid)'),
      h('ul', { key: 'unverified', className: 'plan-unverified' }, plan.unverifiedFree.map((m, i) => h('li', { key: i }, m))),
    );
  }
  for (const [i, hint] of (plan.hints ?? []).entries()) {
    out.push(h('p', { key: `hint-${i}`, className: 'note' }, hint));
  }
  return out;
}

function detailBlock(detail: Recipe, props: RecipesViewProps): ReactElement {
  const children: ReactNode[] = [
    h('h3', { key: 'name' }, `${detail.name} — ${detail.tagline}`),
    h('p', { key: 'desc' }, detail.description),
    h('p', { key: 'meta' }, `For ${detail.audience} · ${detail.costClass} · evidence ${detail.evidenceDate}`),
  ];
  if (detail.requires.length > 0) {
    children.push(
      h('p', { key: 'req-h' }, 'Requires'),
      h('ul', { key: 'req', className: 'recipe-requires' }, detail.requires.map((r, i) =>
        h('li', { key: i }, `${r.kind} ${r.id}${r.optional ? ' (optional)' : ''}`))),
    );
  }
  const configKeys = Object.keys(detail.config ?? {});
  if (configKeys.length > 0) {
    children.push(h('p', { key: 'config' }, `Sets config: ${configKeys.join(', ')}`));
  }
  if (detail.overlayEntries.length > 0) {
    children.push(
      h('p', { key: 'overlay-h' }, 'Reviewed overlay entries'),
      h('ul', { key: 'overlay', className: 'recipe-overlay' }, detail.overlayEntries.map((e, i) =>
        h('li', { key: i }, `${e.provider}/${e.model} — access ${e.access}${e.claimedFree ? ' — claimed free' : ''} — ${e.evidence}`))),
    );
  }
  if (props.scopes.includes('local')) {
    children.push(
      h('button', { key: 'plan', type: 'button', className: btnClass('primary'), disabled: props.planning === true, onClick: () => props.onPlan?.(detail.id) },
        props.planning ? 'Planning…' : `Plan changes for ${detail.id}`),
    );
  } else {
    children.push(h('p', { key: 'scope-note' }, 'Your session cannot apply recipes (needs local scope). The plan is shown for review only.'));
  }
  if (props.planFailure) {
    children.push(h('p', { key: 'plan-failure', role: 'alert', className: 'save-refusal' }, props.planFailure));
  }
  if (props.plan) {
    children.push(h('div', { key: 'diff', className: 'recipe-plan' }, planDiff(props.plan)));
  }
  if (props.plan && props.confirmOpen) {
    const confirmChildren: ReactNode[] = [
      h('span', { key: 'prompt' }, `Apply this plan for ${detail.id}? `),
      h('label', { key: 'overlay-label' },
        h('input', { type: 'checkbox', checked: props.confirmOverlay === true, disabled: props.applying === true, onChange: (e: { target: { checked: boolean } }) => props.onConfirmOverlay?.(e.target.checked) }),
        ' Also write the reviewed overlay entries (your explicit confirmation)'),
      h('button', { key: 'confirm', type: 'button', className: btnClass('primary'), autoFocus: true, disabled: props.applying === true, onClick: () => props.onConfirmApply?.() },
        props.applying ? 'Applying…' : 'Confirm apply'),
      h('button', { className: 'btn btn-secondary', key: 'cancel', type: 'button', disabled: props.applying === true, onClick: () => props.onCancelApply?.() }, 'Cancel'),
    ];
    children.push(h('div', { key: 'confirm', className: 'apply-confirm' }, confirmChildren));
  } else if (props.plan && props.scopes.includes('local')) {
    children.push(h('button', { key: 'begin', type: 'button', className: btnClass('primary'), onClick: () => props.onBeginApply?.() }, `Apply ${detail.id}`));
  }
  if (props.applyFailure) {
    children.push(h('p', { key: 'apply-failure', role: 'alert', className: 'save-refusal' }, props.applyFailure));
  }
  if (props.applied) {
    children.push(
      h('div', { key: 'applied', className: 'recipe-applied' },
        h('p', { role: 'status' }, `Applied ${detail.id}. The written changes:`),
        planDiff(props.applied),
      ),
    );
  }
  children.push(h('button', { className: 'btn btn-secondary', key: 'close', type: 'button', onClick: () => props.onCloseDetail?.() }, 'Close details'));
  return h('div', { className: 'recipe-detail', role: 'group', 'aria-label': `Details for ${detail.id}` }, children);
}

function importBlock(props: RecipesViewProps): ReactElement {
  const preview = props.importPreview;
  const children: ReactNode[] = [
    h('div', { key: 'row', className: 'field' },
    h('label', { key: 'label', htmlFor: 'recipe-import-file', className: 'field-label' }, 'Recipe JSON file'),
    h('input', {
      key: 'file',
      id: 'recipe-import-file',
      type: 'file',
      accept: 'application/json,.json',
      'aria-describedby': 'recipe-import-note',
      onChange: (e: { target: { files?: FileList | null } }) => {
        const file = e.target.files?.[0];
        if (!file) return;
        void file.text().then((text) => props.onFile?.({ name: file.name, text }));
      },
    })),
    h('p', { key: 'note', id: 'recipe-import-note', className: 'field-hint' }, 'The file is previewed here first; nothing is sent until you confirm the import. The server validates the full schema on import.'),
  ];
  if (props.importFileName) {
    children.push(h('p', { key: 'file-name' }, `File: ${props.importFileName}`));
  }
  if (preview && preview.ok === false) {
    children.push(h('p', { key: 'parse-error', role: 'alert', className: 'save-refusal' }, preview.error));
  } else if (preview && preview.ok) {
    children.push(
      h('div', { key: 'preview', className: 'import-preview' },
        h('p', null, `${preview.name || '(unnamed recipe)'} — ${preview.tagline}`),
        h('p', null, `id ${preview.id || '(missing)'} · for ${preview.audience || '(unknown)'} · ${preview.costClass || '(unknown)'} · evidence ${preview.evidenceDate || '(none)'}`),
        h('p', null, `Requires ${preview.requiresCount} item(s) · sets config keys: ${preview.configKeys.length > 0 ? preview.configKeys.join(', ') : '(none)'} · ${preview.rolesAssignments} role assignment(s) · ${preview.overlayEntries} overlay entr${preview.overlayEntries === 1 ? 'y' : 'ies'}`),
      ),
      h('button', { key: 'import', type: 'button', className: btnClass('primary'), disabled: props.importing === true, onClick: () => props.onImport?.() },
        props.importing ? 'Importing…' : 'Import this recipe'),
      h('button', { className: 'btn btn-secondary', key: 'dismiss', type: 'button', disabled: props.importing === true, onClick: () => props.onDismissImport?.() }, 'Dismiss'),
    );
  }
  if (props.importFailure) {
    children.push(h('p', { key: 'import-failure', role: 'alert', className: 'save-refusal' }, props.importFailure));
  }
  children.push(h('div', { key: 'acts', className: 'modal-actions' },
    h('button', { key: 'cancel', type: 'button', className: btnClass('secondary'), onClick: () => props.onCloseImport?.() }, 'Cancel')));
  return h(ModalDialog, {
    labelledBy: 'recipes-import-heading',
    title: 'Import a recipe',
    onClose: () => props.onCloseImport?.(),
  }, h('div', null, children));
}

export function RecipesView(props: RecipesViewProps): ReactElement {
  const { recipes, failure, notice = null, detail, detailFailure, detailLoading = false, openedId } = props;
  const heading = h(PageHeader, {
    id: 'recipes-heading',
    title: 'Recipes',
    primary: { label: 'Import recipe', onClick: () => props.onOpenImport?.() },
  });

  if (failure) {
    return h('div', null, heading, failurePanel(failure, props.onRetry));
  }
  if (recipes === null) {
    return h('section', { className: 'panel', 'aria-labelledby': 'recipes-heading' },
      heading,
      h('p', { role: 'status' }, 'Loading recipes…'),
    );
  }

  const body: ReactNode[] = [];
  if (notice) body.push(h('p', { key: 'notice', role: 'status' }, notice));
  if (recipes.length === 0) {
    body.push(h(EmptyStateView, {
      key: 'empty',
      message: RECIPES_EMPTY_MESSAGE,
      hint: RECIPES_EMPTY_HINT,
    }));
  } else {
    body.push(
      h('div', { key: 'grid', className: 'recipes-grid' },
        recipes.map((r) => {
          const lines = recipeCardLines(r);
          const requiresLabel = props.requiresById?.[r.id] ?? 'see details';
          const cardChildren: ReactNode[] = [
            h('h3', { key: 'name', className: 'recipe-title' }, lines[0]),
            h('p', { key: 'meta', className: 'recipe-meta' }, lines[1]),
            h('p', { key: 'req', className: 'recipe-meta' }, `Requires: ${requiresLabel}`),
            h('button', { key: 'open', type: 'button', className: btnClass('ghost'), 'aria-label': `Details for ${r.id}`, 'aria-expanded': openedId === r.id, onClick: () => props.onOpen?.(r.id) }, openedId === r.id ? 'Close details' : 'Details'),
          ];
          return h('article', { key: r.id, className: 'recipe-card', onClick: () => props.onOpen?.(r.id) }, cardChildren);
        }),
      ),
    );
  }

  if (detailLoading) {
    body.push(h('p', { key: 'detail-loading', role: 'status' }, 'Loading recipe details…'));
  }
  if (detailFailure) {
    body.push(
      h('div', { key: 'detail-failure', role: 'status' },
        h('span', null, `${detailFailure.message} `),
        detailFailure.retryable && props.onRetry ? h('button', { type: 'button', className: btnClass('secondary'), onClick: props.onRetry }, 'Retry') : null,
      ),
    );
  }
  if (detail) body.push(h('div', { key: 'detail' }, detailBlock(detail, props)));

  if (props.importOpen === true) body.push(importBlock(props));

  return h('section', { className: 'panel', 'aria-labelledby': 'recipes-heading' },
    heading,
    body,
  );
}
