// Settings area › Local models section (R-N05, DW-018; ADR-021/023/019): the
// recommendations table from `GET /v1/local-models` (model, fit,
// quantisation, context, tool support, why) plus text-only install
// guidance. A row is marked recommended only when it fits this device
// AND is eligible (local-models-model re-derives that); nothing here
// installs or downloads anything — installing requires owner approval.
import { useCallback, useEffect, useState } from 'react';
import { getLocalModels } from './api.ts';
import type { FailureState } from './failure.ts';
import {
  fitWord,
  isRecommended,
  parseLocalModels,
  whyLine,
  LOCAL_MODELS_NONE_FOUND,
  LOCAL_MODELS_INSTALL_HOW,
  LOCAL_MODELS_INSTALL_NOTE,
  type LocalModelRowView,
} from './local-models-model.ts';

type LocalState =
  | { kind: 'loading' }
  | { kind: 'ready'; rows: readonly LocalModelRowView[] }
  | { kind: 'malformed' }
  | { kind: 'unavailable'; failure: FailureState };

function intOrDash(value: number | null): string {
  return value === null ? '--' : Math.round(value).toLocaleString('en-US');
}

export function LocalModelsView() {
  const [state, setState] = useState<LocalState>({ kind: 'loading' });
  const [nonce, setNonce] = useState(0);

  const load = useCallback(async () => {
    const result = await getLocalModels();
    if (!result.ok) {
      setState({ kind: 'unavailable', failure: result.failure });
      return;
    }
    const rows = parseLocalModels(result.value);
    setState(rows !== null ? { kind: 'ready', rows } : { kind: 'malformed' });
  }, []);

  useEffect(() => {
    void load();
  }, [load, nonce]);

  const refresh = () => setNonce((n) => n + 1);

  return (
    <section className="settings-page sec-view" aria-labelledby="local-models-heading" aria-label="Local models">
      <h2 id="local-models-heading" className="page-title">Local models</h2>
      <div className="ov-entry" role="region" aria-label="Local model recommendations">
        <h3 className="ov-label ov-caps">Recommendations</h3>
        {state.kind === 'loading' ? (
          <p role="status" className="ov-muted">Loading local model recommendations…</p>
        ) : state.kind === 'malformed' ? (
          <>
            <p role="alert" className="fail">Local model recommendations unavailable (malformed response).</p>
            <button className="btn btn-secondary" type="button" onClick={refresh}>Retry</button>
          </>
        ) : state.kind === 'unavailable' ? (
          <>
            <p role="alert" className="fail">Local model recommendations unavailable: {state.failure.message}</p>
            <button className="btn btn-secondary" type="button" onClick={refresh}>Retry</button>
          </>
        ) : state.rows.length === 0 ? (
          <p className="ov-muted">{LOCAL_MODELS_NONE_FOUND}</p>
        ) : (
          <>
            {state.rows.some((row) => isRecommended(row)) ? null : (
              <p className="ov-muted">No model is currently recommended for this device. Models whose size is not stated show fit “unknown” and are never recommended.</p>
            )}
            <table className="gb-table sec-local-table" aria-label="Local model recommendations list">
              <thead><tr><th scope="col">Model</th><th scope="col">Fit</th><th scope="col">Quantisation</th><th scope="col">Context</th><th scope="col">Tools</th><th scope="col">Why</th></tr></thead>
              <tbody>
                {state.rows.map((row) => {
                  const recommended = isRecommended(row);
                  const name = `${row.provider}/${row.model}`;
                  return (
                    <tr key={name} data-recommended={recommended ? 'true' : undefined}>
                      <td data-label="Model" className="task-id">
                        {name}{recommended ? <span className="sec-recommended"> Recommended</span> : null}
                      </td>
                      <td data-label="Fit">{fitWord(row)}</td>
                      <td data-label="Quantisation">{row.quantBits === null ? '--' : `${row.quantBits}-bit`}</td>
                      <td data-label="Context">{row.contextTokens === null ? '--' : intOrDash(row.contextTokens)}</td>
                      <td data-label="Tools">{row.toolSupport === 'supported' ? 'Supported' : row.toolSupport === 'unsupported' ? 'Unsupported' : 'Unknown'}</td>
                      <td data-label="Why" className="ov-muted">{whyLine(row)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </div>

      <div className="ov-entry" role="region" aria-label="How to install a local model">
        <h3 className="ov-label ov-caps">How to install</h3>
        <p>{LOCAL_MODELS_INSTALL_NOTE}</p>
        <p className="ov-muted">{LOCAL_MODELS_INSTALL_HOW}</p>
      </div>
    </section>
  );
}
