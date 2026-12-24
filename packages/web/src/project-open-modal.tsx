// Interactive local directory browser used inside the Open / Register project modal
// (project-open-and-workspace-resume). Lets users click into folders, spot Git/OpenSpec
// repos immediately, and populate id + path + branch in one click.
import { Fragment, useCallback, useEffect, useState } from 'react';
import { browseDirectories, type BrowseEntryView, type BrowseResultView } from './api.ts';
import type { ProjectRegistrationInput } from './projects.ts';
import { breadcrumbSegments, folderChoice } from './project-browse-model.ts';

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
  // The entry the user arrived by clicking; cleared on breadcrumb/root/Up navigation.
  const [selectedEntry, setSelectedEntry] = useState<BrowseEntryView | null>(null);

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
    setSelectedEntry(null);
  }, [load]);

  const chooseEntry = (entry: BrowseEntryView) => {
    setSelectedEntry(entry);
    void load(entry.path);
  };

  const choice = data?.path ? folderChoice(data.path, selectedEntry) : null;

  const submit = () => {
    if (!choice) return;
    onSelectRepo({
      id: choice.id,
      repositoryPath: choice.repositoryPath,
      targetBranch: choice.targetBranch,
    });
  };

  const breadcrumbs = data?.path ? breadcrumbSegments(data.path) : [];

  return (
    <div className="panel wp-panel" aria-label="Browse local folders">
      <div className="wp-header">
        <strong className="wp-title">Browse folders</strong>
        {data?.roots.map((r) => (
          <button
            key={r.path}
            type="button"
            className="btn btn-secondary"
            disabled={loading || disabled}
            onClick={() => {
              setSelectedEntry(null);
              void load(r.path);
            }}
          >
            {r.label}
          </button>
        ))}
        {data?.parent ? (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={loading || disabled}
            onClick={() => {
              setSelectedEntry(null);
              void load(data.parent);
            }}
          >
            ↑ Up
          </button>
        ) : null}
      </div>
      {data?.path ? (
        <nav aria-label="Folder path" className="wp-breadcrumb">
          {breadcrumbs.map((seg, i) => {
            const last = i === breadcrumbs.length - 1;
            if (last) {
              return (
                <span key={seg.path} className="wp-breadcrumb-current" aria-current="location">
                  {seg.label}
                </span>
              );
            }
            return (
              <Fragment key={seg.path}>
                <button
                  type="button"
                  className="wp-breadcrumb-item"
                  disabled={loading || disabled}
                  onClick={() => {
                    setSelectedEntry(null);
                    void load(seg.path);
                  }}
                >
                  {seg.label}
                </button>
                <span className="wp-breadcrumb-sep" aria-hidden="true">
                  ›
                </span>
              </Fragment>
            );
          })}
        </nav>
      ) : null}
      {error ? (
        <p role="alert" className="note">{error}</p>
      ) : loading && !data ? (
        <p role="status" className="note">Loading folders…</p>
      ) : data && data.entries.length === 0 ? (
        <p className="note">No subfolders here.</p>
      ) : data ? (
        <div className="wp-entries">
          {data.entries.map((entry) => (
            <div key={entry.path} className="wp-entry">
              <button
                type="button"
                className="btn btn-ghost wp-entry-name"
                disabled={loading || disabled}
                onClick={() => chooseEntry(entry)}
              >
                {entry.name}/
                {entry.hasGit ? <span className="chip">Git</span> : null}
                {entry.hasOpenSpec ? <span className="chip">OpenSpec</span> : null}
                {entry.alreadyRegistered ? <span className="chip">Opened</span> : null}
              </button>
            </div>
          ))}
          {data.truncated ? <p className="note">Showing first 200 folders.</p> : null}
        </div>
      ) : null}
      {data?.path ? (
        <button
          type="button"
          className="btn btn-primary wp-use"
          disabled={disabled || !data.path}
          onClick={submit}
        >
          Use this folder
        </button>
      ) : null}
    </div>
  );
}
