// Remote port (ADR-028, ADR-021; DW-014, DW-023): optional per-project Git
// remote — connect/scopes by name only, the `checkPush` gate, single-attempt
// pushes, and scope-gated GitHub operations. Other modules import only this
// file. No credential is ever read, stored or emitted.
export {
  RemoteError,
  REMOTE_AUTH_METHODS,
  REMOTE_SCOPES,
  createRemoteService,
  githubRepoOf,
  redactRemoteUrl,
  stopRemoteCommands,
} from './remote.ts';
export type {
  RemoteAuthMethod,
  RemoteService,
  RemoteServiceOptions,
  ConnectInput,
  CheckPushInput,
  CheckPushResult,
  PushInput,
  PushOutcome,
  PushFailureKind,
  GithubOpInput,
  GithubOutcome,
  GhRunner,
  GhRunResult,
} from './remote.ts';
