// `devweft learn paths` (learning-path-catalogue task 1.2): read-only loopback
// client for GET /v1/learning/paths. The CLI never opens the store or the
// filesystem and never downloads a pack; output uses the shared TUI plain-text
// renderer so CLI and TUI figures agree.
import type { DataRoots } from '../platform/index.ts';
import { EXIT_OK, LoopbackClient } from './client.ts';
import type { ClientConfig, ClientOutcome } from './client.ts';
import { learningPathLines } from '../tui/pure.ts';
import type { LearningPathCatalogue } from '../learning/index.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the command needs (test seam). */
export interface LearningPathsApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

export interface LearningPathsCliOptions {
  roots: DataRoots;
  json: boolean;
  host?: string | undefined;
  port?: number | undefined;
  connect?: ((config: ClientConfig) => Promise<ClientOutcome<LearningPathsApiClient>>) | undefined;
  width?: number | undefined;
  selectedPathId?: string | undefined;
}

export async function runLearningPathsCommand(options: LearningPathsCliOptions, io: CliIo): Promise<number> {
  const connect = options.connect ?? ((config: ClientConfig) => LoopbackClient.connect(config));
  const connected = await connect({ roots: options.roots, host: options.host, port: options.port });
  if (!connected.ok) {
    io.stderr(`devweft learn paths: ${connected.message}\n`);
    return connected.exitCode;
  }
  const res = await connected.value.request<LearningPathCatalogue>('GET', '/v1/learning/paths');
  if (!res.ok) {
    io.stderr(`devweft learn paths: ${res.message}\n`);
    return res.exitCode;
  }
  if (options.json) {
    io.stdout(`${JSON.stringify(res.value)}\n`);
    return EXIT_OK;
  }
  const lines = learningPathLines(res.value, {
    ...(options.width !== undefined ? { width: options.width } : {}),
    ...(options.selectedPathId !== undefined ? { selectedPathId: options.selectedPathId } : {}),
  });
  io.stdout(`${lines.join('\n')}\n`);
  return EXIT_OK;
}
