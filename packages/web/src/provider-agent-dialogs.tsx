// Provider/agent registry dialog container (R-U02b, DW-003/DW-021/DW-022;
// ADR-019/041): owns the dialog state, the one-POST rule and the secret
// lifecycle — a key secret is posted ONCE to `POST /v1/vault/keys`,
// cleared from the field immediately, and only the returned
// id/fingerprint proceeds. Focus trap, Escape and return-focus are the
// shared ModalDialog's (web-ui-consistency 2.4; the views render into
// it), so this container keeps only the submit-in-flight close guard:
// Escape/X/overlay/Cancel stay inert while a mutation is awaiting the
// server's answer. A provider delete that answers `409 provider-in-use`
// reopens the same dialog offering reassignment to an enabled provider
// and retries once with `reassignTo` only on confirmation.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import {
  addVaultKey,
  createAgentRecord,
  createProviderRecord,
  deleteAgentRecord,
  deleteProviderRecord,
  listVaultKeys,
  updateAgentRecord,
  updateProviderRecord,
  type AgentRecordView,
  type ProviderRecordView,
  type VaultKeyView,
} from './api.ts';
import {
  agentBodyFromFields,
  fieldsFromAgent,
  fieldsFromProvider,
  parseModelsText,
  providerEditWarnings,
  providerUpdateBodyFromFields,
  validateAgentFields,
  validateProviderFields,
  BLANK_AGENT_FIELDS,
  BLANK_PROVIDER_FIELDS,
  type AgentFormFields,
  type ProviderFormFields,
} from './provider-agent-model.ts';
import { AgentDialog, DeleteDialog, ProviderDialog } from './provider-agent-dialogs-view.ts';

export type RegistryDialog =
  | { type: 'provider-create' }
  | { type: 'provider-edit'; record: ProviderRecordView }
  | { type: 'agent-create' }
  | { type: 'agent-edit'; record: AgentRecordView }
  | { type: 'provider-delete'; record: ProviderRecordView }
  | { type: 'agent-delete'; record: AgentRecordView }
  | null;

export interface RegistryDialogsProps {
  dialog: RegistryDialog;
  /** Enabled providers offered as reassignment targets on provider delete. */
  providers: readonly ProviderRecordView[];
  onClose: () => void;
  /** Called after any successful mutation so the owner reloads its lists. */
  onChanged: (notice: string) => void;
}

/** First client-side validation message, or null (the server stays authoritative). */
function firstIssue(issues: Record<string, string>): string | null {
  const first = Object.values(issues)[0];
  return first ?? null;
}

export function RegistryDialogs({ dialog, providers, onClose, onChanged }: RegistryDialogsProps): ReactElement | null {
  const [providerFields, setProviderFields] = useState<ProviderFormFields>(BLANK_PROVIDER_FIELDS);
  const [agentFields, setAgentFields] = useState<AgentFormFields>(BLANK_AGENT_FIELDS);
  const [vaultKeys, setVaultKeys] = useState<VaultKeyView[]>([]);
  const [savedFingerprint, setSavedFingerprint] = useState<string | null>(null);
  // The key-secret password input is uncontrolled: the secret lives
  // only in this ref's DOM value while typed — never in React state,
  // never a rendered attribute (spec scenario: "No secret reaches
  // storage or the DOM" as a rendered value).
  const keySecretRef = useRef<HTMLInputElement | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteDetail, setDeleteDetail] = useState<string | null>(null);
  const [reassignTargets, setReassignTargets] = useState<ProviderRecordView[] | undefined>(undefined);
  const [reassignTo, setReassignTo] = useState('');
  const submittingRef = useRef(false);
  // Validation visibility (2.3): pristine forms show no inline field
  // errors. `touched` flips on the first field change; a failed submit
  // attempt sets `submitAttempted`, which also shows them. Reset when a
  // NEW dialog opens (the seed effect keys on `dialog` identity).
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const [submitAttempted, setSubmitAttempted] = useState(false);
  // Escape/X/overlay must stay inert while a submit is in flight: the
  // dialog closes only on the server's answer. ModalDialog calls this
  // unconditionally, so the guard lives here (submittingRef is flipped
  // synchronously before any await).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const guardedClose = useCallback(() => {
    if (submittingRef.current) return;
    closeRef.current();
  }, []);

  // Seed the form for the just-opened dialog. Focus trap/Escape/
  // return-focus on open/close belong to ModalDialog (2.4) — nothing to
  // capture here.
  useEffect(() => {
    if (dialog === null) return;
    setError(null);
    setDeleteDetail(null);
    setReassignTargets(undefined);
    setReassignTo('');
    setSavedFingerprint(null);
    submittingRef.current = false;
    setSubmitting(false);
    setTouched(new Set());
    setSubmitAttempted(false);
    if (dialog.type === 'provider-create') {
      setProviderFields(BLANK_PROVIDER_FIELDS);
      if (keySecretRef.current) keySecretRef.current.value = '';
    } else if (dialog.type === 'provider-edit') {
      setProviderFields(fieldsFromProvider(dialog.record));
      if (keySecretRef.current) keySecretRef.current.value = '';
    } else if (dialog.type === 'agent-create') {
      setAgentFields(BLANK_AGENT_FIELDS);
    } else if (dialog.type === 'agent-edit') {
      setAgentFields(fieldsFromAgent(dialog.record));
    }
    let cancelled = false;
    void (async () => {
      const keys = await listVaultKeys();
      if (!cancelled && keys.ok) setVaultKeys(keys.value.rows);
    })();
    return () => { cancelled = true; };
  }, [dialog]);

  const keyOptions = vaultKeys.map((k) => ({ id: k.id, fingerprint: k.fingerprint }));
  const boundFingerprint = (keyId: string | undefined): string | null =>
    keyId !== undefined && keyId !== '' ? (vaultKeys.find((k) => k.id === keyId)?.fingerprint ?? null) : null;

  const submitProvider = useCallback(async () => {
    if (submittingRef.current || dialog === null) return;
    const mode = dialog.type === 'provider-create' ? 'create' : 'edit';
    const editing = dialog.type === 'provider-edit' ? dialog.record : null;
    const issues = validateProviderFields(providerFields, mode, editing);
    const issue = firstIssue(issues);
    if (issue !== null) {
      // A submit attempt reveals the inline errors (Field-attached,
      // 2.3) and the dialog-level summary; values stay for correction.
      setSubmitAttempted(true);
      setError(issue);
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      // A new secret posts ONCE to the vault first; read from the
      // uncontrolled field and cleared immediately — React state never
      // holds it (the onChange mirror is dropped below). Only the
      // returned key id proceeds. A vault failure keeps the dialog
      // open with the typed secret still in the field for retry —
      // nothing was recorded server-side.
      let keyId = providerFields.keyId;
      const secretInput = keySecretRef.current;
      const secret = secretInput !== null ? secretInput.value : providerFields.keySecret;
      if (secret !== '') {
        const saved = await addVaultKey({
          provider: editing?.id ?? providerFields.id.trim(),
          label: editing !== null ? `Provider ${editing.id}` : `Provider ${providerFields.id.trim()}`,
          secret,
        });
        if (secretInput !== null) secretInput.value = '';
        setProviderFields((prev) => ({ ...prev, keySecret: '' }));
        if (!saved.ok) {
          if (secretInput !== null) secretInput.value = secret;
          setError(saved.failure.message);
          return;
        }
        keyId = saved.value.id;
        // Persist the new key id into form state NOW: if the provider
        // POST below is refused, a retry must still bind this key (the
        // closed secret field cannot be re-posted — one POST only).
        setProviderFields((prev) => ({ ...prev, keyId: saved.value.id, keySecret: '' }));
        setSavedFingerprint(saved.value.fingerprint);
      }
      const result = mode === 'create'
        ? await createProviderRecord({
            id: providerFields.id.trim(),
            kind: providerFields.kind,
            ...(providerFields.displayName.trim() !== '' ? { displayName: providerFields.displayName.trim() } : {}),
            ...(providerFields.baseUrl.trim() !== '' ? { baseUrl: providerFields.baseUrl.trim() } : {}),
            ...(keyId !== '' ? { keyId } : {}),
            ...(parseModelsText(providerFields.modelsText).length > 0 ? { models: parseModelsText(providerFields.modelsText) } : {}),
          })
        : await updateProviderRecord(
            (editing as ProviderRecordView).id,
            providerUpdateBodyFromFields(providerFields, keyId),
          );
      if (!result.ok) {
        setError(result.serverMessage ?? result.failure.message);
        return;
      }
      onChanged(
        mode === 'create'
          ? `Provider ${result.value.id} registered.`
          : `Provider ${result.value.id} updated.`,
      );
      onClose();
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [dialog, providerFields, onClose, onChanged]);

  const submitAgent = useCallback(async () => {
    if (submittingRef.current || dialog === null) return;
    const mode = dialog.type === 'agent-create' ? 'create' : 'edit';
    const issues = validateAgentFields(agentFields, mode);
    const issue = firstIssue(issues);
    if (issue !== null) {
      // A submit attempt reveals the inline errors (Field-attached,
      // 2.3) and the dialog-level summary; values stay for correction.
      setSubmitAttempted(true);
      setError(issue);
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const body = agentBodyFromFields(agentFields);
      const result = dialog.type === 'agent-create'
        ? await createAgentRecord({
            id: agentFields.id.trim(),
            ...(body.displayName !== undefined ? { displayName: body.displayName } : {}),
            command: body.command,
            sandboxLevel: body.sandboxLevel,
          })
        : await updateAgentRecord((dialog as { record: AgentRecordView }).record.id, {
            ...(body.displayName !== undefined ? { displayName: body.displayName } : {}),
            command: body.command,
            sandboxLevel: body.sandboxLevel,
          });
      if (!result.ok) {
        setError(result.serverMessage ?? result.failure.message);
        return;
      }
      onChanged(
        dialog.type === 'agent-create'
          ? `Agent ${result.value.id} registered.`
          : `Agent ${result.value.id} updated.`,
      );
      onClose();
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [dialog, agentFields, onClose, onChanged]);

  const confirmDelete = useCallback(async () => {
    if (submittingRef.current || dialog === null) return;
    // The in-use branch: only a confirmation retries with reassignTo.
    if (dialog.type === 'provider-delete' && reassignTargets !== undefined && reassignTo === '') {
      setError('Choose an enabled provider to move the references to, or cancel.');
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      if (dialog.type === 'provider-delete') {
        const result = await deleteProviderRecord(dialog.record.id, reassignTo || undefined);
        if (!result.ok) {
          const code = result.code ?? '';
          const status = result.status ?? 0;
          if (status === 409 && code === 'provider-in-use') {
            // Offer reassignment to enabled providers; retry happens
            // only on the next explicit confirmation.
            setDeleteDetail(result.serverMessage ?? result.failure.message);
            setReassignTargets(providers.filter((p) => p.enabled && p.id !== dialog.record.id));
            return;
          }
          setError(result.serverMessage ?? result.failure.message);
          return;
        }
        onChanged(
          result.value.warning !== undefined
            ? `Provider ${dialog.record.id} deleted. ${result.value.warning}`
            : `Provider ${dialog.record.id} deleted.`,
        );
        onClose();
      } else if (dialog.type === 'agent-delete') {
        const result = await deleteAgentRecord(dialog.record.id);
        if (!result.ok) {
          setError(result.serverMessage ?? result.failure.message);
          return;
        }
        onChanged(`Agent ${dialog.record.id} deleted.`);
        onClose();
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [dialog, providers, reassignTargets, reassignTo, onClose, onChanged]);

  if (dialog === null) return null;

  // Inline validation shows only once the owner has left the pristine
  // form (any field change) or attempted a submit (2.3); server
  // refusals always show via `error`.
  const showValidation = submitAttempted;

  if (dialog.type === 'provider-create' || dialog.type === 'provider-edit') {
    const editing = dialog.type === 'provider-edit' ? dialog.record : null;
    const warnings = editing !== null
      ? providerEditWarnings(providerFields, editing, boundFingerprint(editing.keyId) ?? savedFingerprint)
      : [];
    return (
      <ProviderDialog
        mode={dialog.type === 'provider-create' ? 'create' : 'edit'}
        fields={providerFields}
        editing={editing}
        vaultKeys={keyOptions}
        keySecretRef={keySecretRef}
        savedFingerprint={savedFingerprint ?? boundFingerprint(editing?.keyId)}
        warnings={warnings}
        showValidation={showValidation}
        touched={touched}
        submitting={submitting}
        error={error}
        onFieldChange={(patch) => {
          setTouched((prev) => new Set([...prev, ...Object.keys(patch)]));
          // The secret patch is deliberately not mirrored into state:
          // the value lives only in the uncontrolled password field.
          const { keySecret: _ignored, ...rest } = patch;
          void _ignored;
          setProviderFields((prev) => ({ ...prev, ...rest }));
        }}
        onSubmit={() => void submitProvider()}
        onClose={guardedClose}
      />
    );
  }

  if (dialog.type === 'agent-create' || dialog.type === 'agent-edit') {
    return (
      <AgentDialog
        mode={dialog.type === 'agent-create' ? 'create' : 'edit'}
        fields={agentFields}
        editing={dialog.type === 'agent-edit' ? dialog.record : null}
        showValidation={showValidation || touched.size > 0}
        submitting={submitting}
        error={error}
        onFieldChange={(patch) => {
          setTouched((prev) => new Set([...prev, 'agent']));
          setAgentFields((prev) => ({ ...prev, ...patch }));
        }}
        onSubmit={() => void submitAgent()}
        onClose={guardedClose}
      />
    );
  }

  if (dialog.type === 'provider-delete') {
    return (
      <DeleteDialog
        kind="provider"
        id={dialog.record.id}
        detail={deleteDetail}
        reassignTargets={reassignTargets}
        reassignTo={reassignTo}
        submitting={submitting}
        error={error}
        onReassignChange={setReassignTo}
        onConfirm={() => void confirmDelete()}
        onClose={guardedClose}
      />
    );
  }

  return (
    <DeleteDialog
      kind="agent"
      id={dialog.record.id}
      submitting={submitting}
      error={error}
      reassignTo=""
      onReassignChange={() => undefined}
      onConfirm={() => void confirmDelete()}
      onClose={guardedClose}
    />
  );
}

/** Parse the models textarea for the provider body (re-export for tests). */
export { parseModelsText };
