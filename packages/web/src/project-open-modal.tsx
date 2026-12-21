// Interactive local directory browser used inside the Open / Register project modal
// (project-open-and-workspace-resume). Lets users click into folders, spot Git/OpenSpec
// repos immediately, and populate id + path + branch in one click.
import { useCallback, useEffect, useState } from 'react';
import { browseDirectories, type BrowseEntryView, type BrowseResultView } from './api.ts';
import type { ProjectRegistrationInput } from './projects.ts';

export function ProjectFolderPicker({
  disabled,
  onSelectRepo,
}: {
  disabled: boolean;
  onSelectRepo: (input: ProjectRegistrationInput) => void;
}) {
  const [data, setData] = useState<BrowseResultView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (dir?: string | null) => {
    setLoading(true);
    setError(null);
    const res = await browseDirectories(dir);
    setLoading(false);
    if (!res.ok) {
      setError(res.failure.message);
      return;
    }
    setData(res.value);
  }, []);

  useEffect(() => {
    void load(null);
  }, [load]);

  const choose = (entry: BrowseEntryView) => {
    onSelectRepo({
      id: entry.suggestedId ?? entry.name.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, ''),
      repositoryPath: entry.path,
      targetBranch: entry.defaultBranch ?? 'main',
    });
  };

  return (
    <div className="panel" aria-label="Browse local folders" style={{ marginBottom: 'var(--space-3)', padding: 'var(--space-3)' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', alignItems: 'center', marginBottom: 'var(--space-2)' }}>
        <strong style={{ fontSize: 'var(--text-sm)' }}>Browse folders</strong>
        {data?.roots.map((r) => (
          <button
            key={r.path}
            type="button"
            className="btn btn-secondary"
            disabled={loading || disabled}
            onClick={() => void load(r.path)}
          >
            {r.label}
          </button>
        ))}
        {data?.parent ? (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={loading || disabled}
            onClick={() => void load(data.parent)}
          >
            ↑ Up
          </button>
        ) : null}
      </div>
      {data?.path ? (
        <p className="note" style={{ margin: '0 0 var(--space-2)', wordBreak: 'break-all' }}>
          {data.path}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="note">{error}</p>
      ) : loading && !data ? (
        <p role="status" className="note">Loading folders…</p>
      ) : data && data.entries.length === 0 ? (
        <p className="note">No subfolders here.</p>
      ) : data ? (
        <div style={{ maxHeight: '220px', overflowY: 'auto', display: 'grid', gap: '4px' }}>
          {data.entries.map((entry) => (
            <div
              key={entry.path}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 'var(--space-2)',
                padding: '6px 8px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <button
                type="button"
                className="btn btn-ghost"
                disabled={loading || disabled}
                onClick={() => void load(entry.path)}
                style={{ textAlign: 'left', flex: 1, justifyContent: 'flex-start' }}
              >
                {entry.name}/
                {entry.hasGit ? <span className="chip" style={{ marginLeft: '6px' }}>Git</span> : null}
                {entry.hasOpenSpec ? <span className="chip" style={{ marginLeft: '4px' }}>OpenSpec</span> : null}
                {entry.alreadyRegistered ? <span className="chip" style={{ marginLeft: '4px' }}>Opened</span> : null}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={disabled}
                onClick={() => choose(entry)}
              >
                Use
              </button>
            </div>
          ))}
          {data.truncated ? <p className="note">Showing first 200 folders.</p> : null}
        </div>
      ) : null}
    </div>
  );
}
