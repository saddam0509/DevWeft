// Quality stack card (default-quality-stack): OpenSpec, Graphify and Ponytail
// for one project. JSX-free like setup-view.ts so `node --test` renders it.
import { createElement as h, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { getQualityStack, installGraphify, installOpenSpec, putQualityStack, sendJson, type QualityChange, type QualityStatus } from './api.ts';
import { btnClass } from './primitives-view.ts';

export const PONYTAIL_OPTIONS = ['off', 'lite', 'full', 'ultra'] as const;

export interface QualityStackViewProps {
  status: QualityStatus | null;
  /** Project picker; empty when the card is fixed to one project. */
  projects: readonly string[];
  projectId: string;
  canWrite: boolean;
  busy: boolean;
  message: { ok: boolean; text: string } | null;
  onProject: (id: string) => void;
  onChange: (change: QualityChange) => void;
  onInstallGraphify: () => void;
  onInstallOpenSpec: () => void;
}

export function QualityStackView(props: QualityStackViewProps): ReactElement {
  const { status, busy, canWrite } = props;
  const action = (label: string, onClick: () => void): ReactNode =>
    h('button', { type: 'button', className: btnClass('secondary', 'btn-sm'), disabled: !canWrite || busy, onClick }, label);
  const row = (name: string, state: string, ok: boolean, what: string, control: ReactNode): ReactNode =>
    h('div', { key: name, className: 'qs-item' },
      h('div', { className: 'qs-head' }, h('span', { className: 'qs-name' }, name), h('span', { className: `qs-pill ${ok ? 'qs-ok' : 'qs-warn'}` }, state)),
      h('p', { className: 'qs-what' }, what),
      h('div', { className: 'qs-control' }, control));
  return h('div', { className: 'ov-entry', role: 'region', 'aria-label': 'Quality stack' },
    h('h3', { className: 'ov-label ov-caps' }, 'Quality stack'),
    props.projects.length > 0
      ? h('label', { className: 'run-settings-field' }, h('span', null, 'Project'),
        h('select', { className: 'input', value: props.projectId, disabled: busy, onChange: (e: { target: { value: string } }) => props.onProject(e.target.value) },
          props.projects.map((id) => h('option', { key: id, value: id }, id))))
      : null,
    status === null
      ? h('p', { className: 'ov-muted' }, props.projectId === '' ? 'Register a project to set up its quality stack.' : 'Checking…')
      : h('div', { className: 'qs-grid' },
        row('OpenSpec',
          status.openspec.initialised ? `Ready${status.openspec.version ? ` · ${status.openspec.version}` : ''}` : status.openspec.installed ? 'Not initialised' : 'Not installed',
          status.openspec.initialised,
          'Spec-driven changes: proposal, specs and tasks under openspec/.',
          status.openspec.initialised ? null : status.openspec.installed ? action('Init OpenSpec', () => props.onChange({ openspec: 'init' })) : action('Install OpenSpec', props.onInstallOpenSpec)),
        row('Graphify',
          !status.graphify.installed ? 'Not installed' : status.graphify.graphAgeMs === null ? 'No graph yet' : `Graph ${Math.round(status.graphify.graphAgeMs / 60_000)} min old`,
          status.graphify.installed && status.graphify.graphAgeMs !== null,
          'Local code graph agents query before reading files. No cloud, no model.',
          status.graphify.installed ? action(status.graphify.graphAgeMs === null ? 'Build graph' : 'Rebuild graph', () => props.onChange({ graphify: 'build' })) : action('Install Graphify', props.onInstallGraphify)),
        row('Ponytail',
          status.ponytail.level === 'off' ? 'Off' : status.ponytail.installed ? `On · ${status.ponytail.level}` : 'Rules not written',
          status.ponytail.level === 'off' || status.ponytail.installed,
          'Smallest-complete-change rules written to AGENTS.md. No hooks.',
          h('div', { className: 'qs-row' },
            h('select', { className: 'input', 'aria-label': 'Ponytail level', value: status.ponytail.level, disabled: !canWrite || busy, onChange: (e: { target: { value: string } }) => props.onChange({ ponytail: e.target.value }) },
              PONYTAIL_OPTIONS.map((level) => h('option', { key: level, value: level }, level))),
            status.ponytail.level !== 'off' && !status.ponytail.installed ? action('Write rules', () => props.onChange({ ponytail: status.ponytail.level })) : null)),
        row('Training on prompts',
          status.trainingConsent === true ? 'Allowed' : 'Not allowed',
          true,
          'Some free sources (Kilo, Gemini free tier) may train on prompts. Off: this project\'s workers use only sources that never train.',
          h('label', { className: 'qs-row' },
            h('input', { type: 'checkbox', checked: status.trainingConsent === true, disabled: !canWrite || busy, onChange: (e: { target: { checked: boolean } }) => props.onChange({ trainingConsent: e.target.checked }) }),
            h('span', null, 'Allow sources that may train')))),
    canWrite ? null : h('p', { className: 'note' }, 'Your session is read-only — changing the quality stack needs local scope.'),
    props.message ? h('p', { role: props.message.ok ? 'status' : 'alert', className: props.message.ok ? 'ov-muted' : 'review-refusal' }, props.message.text) : null,
  );
}

/** Container; without `projectId` (Setup) it offers the registered projects. */
export function QualityStack({ projectId, canWrite }: { projectId?: string | undefined; canWrite: boolean }): ReactElement {
  const [projects, setProjects] = useState<string[]>([]);
  const [picked, setPicked] = useState('');
  const [status, setStatus] = useState<QualityStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const current = projectId ?? picked;

  useEffect(() => {
    if (projectId !== undefined) return;
    void sendJson('/v1/projects', 'GET').then((r) => {
      if (!r.ok) return;
      const v = r.value as { rows?: Array<{ id: string }>; items?: Array<{ id: string }> };
      const ids = (v.rows ?? v.items ?? []).map((p) => p.id);
      setProjects(ids);
      setPicked(ids[0] ?? '');
    });
  }, [projectId]);

  useEffect(() => {
    let live = true;
    setStatus(null);
    setMessage(null);
    if (current !== '') {
      void getQualityStack(current).then((r) => {
        if (!live) return;
        if (r.ok) setStatus(r.value);
        else setMessage({ ok: false, text: r.serverMessage ?? r.failure.message });
      });
    }
    return () => { live = false; };
  }, [current]);

  const change = async (body: QualityChange) => {
    setBusy(true);
    setMessage(null);
    const r = await putQualityStack(current, body);
    setBusy(false);
    if (r.ok) { setStatus(r.value); setMessage({ ok: true, text: 'Done.' }); } else setMessage({ ok: false, text: r.serverMessage ?? r.failure.message });
  };
  const install = async (which: 'graphify' | 'openspec' = 'graphify') => {
    const name = which === 'graphify' ? 'Graphify' : 'OpenSpec';
    setBusy(true);
    setMessage({ ok: true, text: `Installing ${name}… this can take a few minutes.` });
    const r = which === 'graphify' ? await installGraphify() : await installOpenSpec();
    if (r.ok && current !== '') {
      const next = await getQualityStack(current);
      if (next.ok) setStatus(next.value);
    }
    setBusy(false);
    setMessage(r.ok ? { ok: true, text: `${name} installed.` } : { ok: false, text: r.serverMessage ?? r.failure.message });
  };

  return h(QualityStackView, {
    status, projects, projectId: current, canWrite, busy, message,
    onProject: setPicked,
    onChange: (body: QualityChange) => void change(body),
    onInstallGraphify: () => void install('graphify'),
    onInstallOpenSpec: () => void install('openspec'),
  });
}
