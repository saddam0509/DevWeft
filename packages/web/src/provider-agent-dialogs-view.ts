// Provider/agent registry dialog markup (R-U02b, UF-03/UF-07/UF-08;
// ADR-019/041): modal create/edit forms, the delete confirmation and
// the in-use reassignment offer — JSX-free like `task-dialog-view.ts`
// so `node --test` server-renders every state. Ported onto the shared
// primitives (web-ui-consistency 2.3/2.4): `ModalDialog` owns the
// sheet chrome (focus trap, Escape, return-focus, overlay click) and
// `Field` owns the label/hint/error pattern. The container
// (`provider-agent-dialogs.tsx`) owns fetches, the submit-in-flight
// close guard and the one-POST rule; these views are pure
// props → markup, EXCEPT the key-secret password input: `Field`
// renders a controlled value, so the secret keeps its bespoke
// uncontrolled rendering below (spec: no secret in any rendered
// attribute) — `Field`'s label/error chrome would force a `value`
// prop into state/DOM attributes, which the secret must never reach.
//
// Validation visibility (2.3 follow-up): field errors stay hidden
// until the owner has left the pristine form (touched via any field
// change, or a submit attempt via `showErrors`). The container owns a
// submit-attempt flag and passes errors already gated — see
// `ProviderDialogProps.showValidation` / `AgentDialogProps.showValidation`.
//
// Secrets: the key field posts ONCE to `POST /v1/vault/keys` and is
// cleared immediately by the container; the view never renders a
// secret — only the returned last-4 fingerprint text.
import { createElement, type ReactElement, type ReactNode, type Ref } from 'react';
import type { AgentRecordView, ProviderRecordView } from './api.ts';
import { btnClass, Field, ModalDialog } from './primitives-view.ts';
import {
  validateAgentFields,
  validateProviderFields,
  type AgentFormFields,
  type ProviderFormFields,
} from './provider-agent-model.ts';

const h = createElement;

// ---------------------------------------------------------------------------
// Modal shell on the shared ModalDialog (2.4). ModalDialog's onClose is
// unconditional (Escape/overlay/X), so the submit-in-flight close guard
// is preserved by passing a guarded closer: the container flips
// `submitting` synchronously before awaiting and passes its own
// guardedClose, so X/Esc/overlay/Cancel stay inert mid-submit.
// ---------------------------------------------------------------------------

function shell(opts: {
  headingId: string;
  title: string;
  subtitle: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  busyLabel: string;
  /** Deletes take the destructive style. */
  destructive?: boolean;
  body: ReactNode[];
  error?: string | null | undefined;
}): ReactElement {
  const children: ReactNode[] = [
    h('p', { key: 'subtitle', className: 'sheet-subtitle' }, opts.subtitle),
  ];
  if (opts.error) {
    children.push(h('p', { key: 'error', role: 'alert', className: 'new-task-error' }, opts.error));
  }
  children.push(...opts.body);
  children.push(
    h(
      'div',
      { key: 'actions', className: 'modal-actions' },
      h(
        'button',
        { key: 'save', type: 'submit', className: btnClass(opts.destructive ? 'destructive' : 'primary'), disabled: opts.submitting },
        opts.submitting ? opts.busyLabel : opts.submitLabel,
      ),
      h(
        'button',
        { key: 'cancel', type: 'button', className: btnClass('secondary'), disabled: opts.submitting, onClick: opts.onClose },
        'Cancel',
      ),
    ),
  );
  return h(ModalDialog, {
    labelledBy: opts.headingId,
    title: opts.title,
    onClose: opts.onClose,
    onSubmit: () => opts.onSubmit(),
  }, children);
}

// ---------------------------------------------------------------------------
// Provider create/edit dialog
// ---------------------------------------------------------------------------

export interface ProviderDialogProps {
  mode: 'create' | 'edit';
  fields: ProviderFormFields;
  /** The existing record on edit (null on create). */
  editing: ProviderRecordView | null;
  /** Vault keys eligible to bind (id + fingerprint only — never secrets). */
  vaultKeys: ReadonlyArray<{ id: string; fingerprint: string }>;
  /**
   * Ref for the key-secret password input. The input is UNCONTROLLED:
   * the secret lives only in the DOM field's value property while the
   * owner types (never in React state, never in a rendered attribute),
   * and the container reads + clears it at save.
   */
  keySecretRef?: Ref<HTMLInputElement> | undefined;
  /** Last-4 fingerprint shown after a key save in this dialog (or prefill). */
  savedFingerprint?: string | null | undefined;
  /** Conversion/key-unbind warnings computed by the model from live fields. */
  warnings: readonly string[];
  /** Gate inline validation visibility: false on a pristine form (2.3). */
  showValidation?: boolean | undefined;
  /** Fields the owner has edited; only their errors show before a submit attempt. */
  touched?: ReadonlySet<string> | undefined;
  submitting: boolean;
  error?: string | null | undefined;
  onFieldChange: (patch: Partial<ProviderFormFields>) => void;
  onSubmit: () => void;
  onClose: () => void;
}

export function ProviderDialog(props: ProviderDialogProps): ReactElement {
  const { fields, mode, submitting } = props;
  const showValidation = props.showValidation ?? false;
  const issues = validateProviderFields(fields, mode, props.editing);
  const shown = (field: string): boolean => showValidation || props.touched?.has(field) === true;
  const idError = shown('id') ? issues.id : undefined;
  const baseUrlError = shown('baseUrl') ? issues.baseUrl : undefined;
  const modelsError = shown('modelsText') ? issues.models : undefined;
  const body: ReactNode[] = [];

  if (mode === 'create') {
    body.push(
      h(Field, {
        key: 'id',
        id: 'pa-provider-id',
        label: 'Provider id',
        value: fields.id,
        disabled: submitting,
        error: idError ?? null,
        placeholder: 'my-endpoint',
        onChange: (v: string) => props.onFieldChange({ id: v }),
      }),
    );
    // Bespoke labelled select (Field's options are bare strings):
    // the kind choices carry explanatory labels the contract shows.
    body.push(
      h(
        'div',
        { key: 'kind', className: 'field' },
        h('label', { key: 'l', htmlFor: 'pa-provider-kind', className: 'field-label' }, 'Kind'),
        h(
          'select',
          {
            key: 's',
            id: 'pa-provider-kind',
            value: fields.kind,
            disabled: submitting,
            onChange: (e: React.ChangeEvent<HTMLSelectElement>) =>
              props.onFieldChange({ kind: e.target.value as ProviderFormFields['kind'] }),
          },
          h('option', { value: 'custom' }, 'Custom (OpenAI-compatible endpoint)'),
          h('option', { value: 'known' }, 'Known (catalogue provider)'),
          h('option', { value: 'local' }, 'Local server (loopback)'),
        ),
      ),
    );
  } else if (props.editing !== null) {
    body.push(
      h(
        'p',
        { key: 'idline', className: 'sheet-subtitle' },
        `Provider ${props.editing.id} · ${props.editing.kind}`,
      ),
    );
  }

  body.push(
    h(Field, {
      key: 'name',
      id: 'pa-provider-name',
      label: 'Display name (optional)',
      value: fields.displayName,
      disabled: submitting,
      onChange: (v: string) => props.onFieldChange({ displayName: v }),
    }),
  );
  body.push(
    h(Field, {
      key: 'baseUrl',
      id: 'pa-provider-base-url',
      label: fields.kind === 'local' ? 'Base URL (loopback)' : 'Base URL',
      value: fields.baseUrl,
      disabled: submitting,
      error: baseUrlError ?? null,
      placeholder: fields.kind === 'local' ? 'http://127.0.0.1:11434/v1' : 'https://api.example.com/v1',
      onChange: (v: string) => props.onFieldChange({ baseUrl: v }),
    }),
  );

  if (fields.kind === 'custom') {
    body.push(
      h(Field, {
        key: 'models',
        id: 'pa-provider-models',
        label: 'Declared models (optional, one per line)',
        value: fields.modelsText,
        disabled: submitting,
        multiline: true,
        rows: 3,
        error: modelsError ?? null,
        hint: 'Declared models are listed as unverified (unknown price) and never route until owner-attested.',
        onChange: (v: string) => props.onFieldChange({ modelsText: v }),
      }),
    );
  }

  // Key binding: choose an existing vault key by id, or enter a new
  // secret in the password field (posted once at save, then cleared).
  // On edit the '' choice is omitted when a key is bound: the update
  // route keeps the bound key (never silently unbinds — only a baseUrl
  // origin change unbinds), so a "No key bound" option there would be a
  // control that does nothing. Field's `options` are bare strings, so
  // the key select keeps its bespoke rendering (id + fingerprint labels
  // and the bound-key hint) — same pattern as the secret field below.
  const boundKeyId = mode === 'edit' ? (props.editing?.keyId ?? '') : '';
  body.push(
    h(
      'div',
      { key: 'keybind', className: 'field' },
      h('label', { key: 'l', htmlFor: 'pa-provider-key-id', className: 'field-label' }, 'Vault key (optional)'),
      h(
        'select',
        {
          key: 's',
          id: 'pa-provider-key-id',
          value: fields.keyId,
          disabled: submitting,
          onChange: (e: React.ChangeEvent<HTMLSelectElement>) => props.onFieldChange({ keyId: e.target.value }),
        },
        boundKeyId === '' ? h('option', { value: '' }, 'No key bound') : null,
        props.vaultKeys.map((k) => h('option', { key: k.id, value: k.id }, `${k.id} (…${k.fingerprint})`)),
        fields.keyId !== '' && !props.vaultKeys.some((k) => k.id === fields.keyId)
          ? h('option', { value: fields.keyId }, fields.keyId)
          : null,
      ),
      boundKeyId !== ''
        ? h(
            'p',
            { key: 'hint', className: 'field-hint' },
            'The bound key stays bound unless the base URL origin changes (which unbinds it) or a different key is chosen.',
          )
        : null,
    ),
  );
  body.push(
    h(
      'div',
      { key: 'keysecret', className: 'field' },
      h('label', { key: 'l', htmlFor: 'pa-provider-key-secret', className: 'field-label' }, 'New key secret (optional)'),
      // Uncontrolled on purpose (spec: no secret in any rendered
      // attribute): no `value` prop — the container owns the ref,
      // reads the typed secret at save, posts it once, then clears.
      // Not Field: Field would render the controlled `value`.
      h('input', {
        key: 'i',
        id: 'pa-provider-key-secret',
        type: 'password',
        ref: props.keySecretRef ?? undefined,
        disabled: submitting,
        autoComplete: 'new-password',
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => props.onFieldChange({ keySecret: e.target.value }),
      }),
      h(
        'p',
        { key: 'hint', className: 'field-hint' },
        props.savedFingerprint
          ? `Key saved (…${props.savedFingerprint}); the field is cleared.`
          : 'A secret is sent once to the vault at save and never shown again — only its last-4 fingerprint.',
      ),
    ),
  );

  if (props.warnings.length > 0) {
    body.push(
      h(
        'div',
        { key: 'warnings', className: 'pa-warnings', role: 'status' },
        props.warnings.map((w) => h('p', { key: w }, w)),
      ),
    );
  }

  return shell({
    headingId: 'pa-provider-heading',
    title: mode === 'create' ? 'Add provider' : `Edit ${props.editing?.id ?? 'provider'}`,
    subtitle:
      mode === 'create'
        ? 'Register an endpoint record. Registration makes no network call and never routes until evidence exists.'
        : 'Update the record. Changing the base URL unbinds any bound key and requires re-entry.',
    submitting,
    onClose: props.onClose,
    onSubmit: props.onSubmit,
    submitLabel: mode === 'create' ? 'Add provider' : 'Save changes',
    busyLabel: 'Saving…',
    body,
    error: props.error,
  });
}

// ---------------------------------------------------------------------------
// Agent create/edit dialog (custom-cli only by construction)
// ---------------------------------------------------------------------------

export interface AgentDialogProps {
  mode: 'create' | 'edit';
  fields: AgentFormFields;
  editing: AgentRecordView | null;
  /** Gate inline validation visibility: false on a pristine form (2.3). */
  showValidation?: boolean | undefined;
  submitting: boolean;
  error?: string | null | undefined;
  onFieldChange: (patch: Partial<AgentFormFields>) => void;
  onSubmit: () => void;
  onClose: () => void;
}

export function AgentDialog(props: AgentDialogProps): ReactElement {
  const { fields, mode, submitting } = props;
  const showValidation = props.showValidation ?? false;
  const issues = validateAgentFields(fields, mode);
  const idError = showValidation ? issues.id : undefined;
  const commandError = showValidation ? issues.command : undefined;
  const levelError = showValidation ? issues.sandboxLevel : undefined;
  const body: ReactNode[] = [];

  if (mode === 'create') {
    body.push(
      h(Field, {
        key: 'id',
        id: 'pa-agent-id',
        label: 'Agent id',
        value: fields.id,
        disabled: submitting,
        error: idError ?? null,
        placeholder: 'my-cli',
        onChange: (v: string) => props.onFieldChange({ id: v }),
      }),
    );
  } else if (props.editing !== null) {
    body.push(
      h(
        'p',
        { key: 'idline', className: 'sheet-subtitle' },
        `Agent ${props.editing.id} · ${props.editing.kind}`,
      ),
    );
  }

  body.push(
    h(Field, {
      key: 'name',
      id: 'pa-agent-name',
      label: 'Display name (optional)',
      value: fields.displayName,
      disabled: submitting,
      onChange: (v: string) => props.onFieldChange({ displayName: v }),
    }),
  );
  body.push(
    h(Field, {
      key: 'command',
      id: 'pa-agent-command',
      label: 'Command argv (one argument per line)',
      value: fields.commandText,
      disabled: submitting,
      multiline: true,
      rows: 3,
      placeholder: '/usr/local/bin/my-cli\nrun',
      error: commandError ?? null,
      hint: 'The first line must be an absolute executable path; the argv runs without a shell.',
      onChange: (v: string) => props.onFieldChange({ commandText: v }),
    }),
  );
  body.push(
    h(Field, {
      key: 'level',
      id: 'pa-agent-level',
      label: 'Sandbox level',
      value: fields.sandboxLevel,
      disabled: submitting,
      error: levelError ?? null,
      options: ['L0', 'L1', 'L2'],
      onChange: (v: string) => props.onFieldChange({ sandboxLevel: v as AgentFormFields['sandboxLevel'] }),
    }),
  );

  return shell({
    headingId: 'pa-agent-heading',
    title: mode === 'create' ? 'Add custom agent' : `Edit ${props.editing?.id ?? 'agent'}`,
    subtitle:
      mode === 'create'
        ? 'Register a custom CLI command. It runs under the sandbox allowlist (no vault or token variables).'
        : 'Update the custom CLI record.',
    submitting,
    onClose: props.onClose,
    onSubmit: props.onSubmit,
    submitLabel: mode === 'create' ? 'Add agent' : 'Save changes',
    busyLabel: 'Saving…',
    body,
    error: props.error,
  });
}

// ---------------------------------------------------------------------------
// Delete confirmation (+ reassignment offer on 409 provider-in-use)
// ---------------------------------------------------------------------------

export interface DeleteDialogProps {
  /** 'provider' | 'agent' — names the record in the confirmation text. */
  kind: 'provider' | 'agent';
  id: string;
  /** Server refusal detail (e.g. the 409 reference counts) when set. */
  detail?: string | null | undefined;
  /** Set when the server answered 409 provider-in-use: enabled targets only. */
  reassignTargets?: readonly ProviderRecordView[] | undefined;
  reassignTo: string;
  submitting: boolean;
  error?: string | null | undefined;
  onReassignChange: (id: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}

export function DeleteDialog(props: DeleteDialogProps): ReactElement {
  const { kind, id, submitting, reassignTargets } = props;
  const noun = kind === 'provider' ? 'provider' : 'agent';
  const confirmLabel = reassignTargets !== undefined ? 'Move references and delete' : `Delete ${noun}`;
  const body: ReactNode[] = [
    h(
      'p',
      { key: 'text', className: 'sheet-subtitle' },
      kind === 'provider'
        ? `Delete provider "${id}"? Its registry record is removed. Accounts, overlay rows and role references naming it must first be reassigned; vault keys are never moved between providers.`
        : `Delete agent "${id}"? Its registry record is removed; running work is never interrupted.`,
    ),
  ];
  if (props.detail) {
    body.push(h('p', { key: 'detail', role: 'alert', className: 'new-task-error' }, props.detail));
  }
  if (reassignTargets !== undefined) {
    body.push(
      h(
        'div',
        { key: 'reassign', className: 'field' },
        h('label', { key: 'l', htmlFor: 'pa-delete-reassign', className: 'field-label' }, 'Move routing references to'),
        h(
          'select',
          {
            key: 's',
            id: 'pa-delete-reassign',
            value: props.reassignTo,
            disabled: submitting,
            onChange: (e: React.ChangeEvent<HTMLSelectElement>) => props.onReassignChange(e.target.value),
          },
          h('option', { value: '' }, 'Choose an enabled provider…'),
          reassignTargets.map((t) => h('option', { key: t.id, value: t.id }, `${t.displayName ?? t.id} (${t.id})`)),
        ),
        h(
          'p',
          { key: 'hint', className: 'field-hint' },
          'Only enabled providers are offered. Confirming retries the delete once with this reassignment.',
        ),
      ),
    );
  }
  return shell({
    headingId: 'pa-delete-heading',
    title: `Delete ${noun} ${id}`,
    subtitle: 'This asks the controller to remove the record; nothing is deleted until it confirms.',
    submitting,
    onClose: props.onClose,
    onSubmit: props.onConfirm,
    submitLabel: confirmLabel,
    busyLabel: 'Deleting…',
    destructive: true,
    body,
    error: props.error,
  });
}
