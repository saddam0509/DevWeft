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
  const row = (name: string, state: string, control: ReactNode): ReactNode =>
    h('div', { key: name, className: 'run-settings-field' }, h('span', null, name), h('span', { className: 'ov-muted' }, state), control);
  return h('div', { className: 'ov-entry', role: 'region', 'aria-label': 'Quality stack' },
    h('h3', { className: 'ov-label ov-caps' }, 'Quality stack'),
    props.projects.length > 0
      ? h('label', { className: 'run-settings-field' }, h('span', null, 'Project'),
        h('select', { className: 'input', value: props.projectId, disabled: busy, onChange: (e: { target: { value: string } }) => props.onProject(e.target.value) },
          props.projects.map((id) => h('option', { key: id, value: id }, id))))
      : null,
    status === null
      ? h('p', { className: 'ov-muted' }, props.projectId === '' ? 'Register a project to set up its quality stack.' : 'Checking…')
      : h('div', { className: 'run-settings' },
        row('OpenSpec',
          status.openspec.initialised ? `Ready${status.openspec.version ? ` (${status.openspec.version})` : ''}` : status.openspec.installed ? 'Not initialised in this project' : 'Not installed',
          status.openspec.initialised ? null : status.openspec.installed ? action('Init OpenSpec', () => props.onChange({ openspec: 'init' })) : action('Install OpenSpec', props.onInstallOpenSpec)),
        row('Graphify',
          !status.graphify.installed ? 'Not installed' : status.graphify.graphAgeMs === null ? 'Installed, no graph yet' : `Graph built ${Math.round(status.graphify.graphAgeMs / 60_000)} min ago`,
          status.graphify.installed ? action('Build graph', () => props.onChange({ graphify: 'build' })) : action('Install Graphify', props.onInstallGraphify)),
        row('Ponytail',
          status.ponytail.installed ? 'Rules written to AGENTS.md' : status.ponytail.level === 'off' ? 'Off' : 'Rules not written',
          h('select', { className: 'input', 'aria-label': 'Ponytail level', value: status.ponytail.level, disabled: !canWrite || busy, onChange: (e: { target: { value: string } }) => props.onChange({ ponytail: e.target.value }) },
            PONYTAIL_OPTIONS.map((level) => h('option', { key: level, value: level }, level))))),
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
      const ids = ((r.value as { items?: Array<{ id: string }> }).items ?? []).map((p) => p.id);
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
