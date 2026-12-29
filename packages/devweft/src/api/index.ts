// API port (ADR-018): loopback HTTP/JSON + SSE — one `admit()` gate, the
// shared error envelope, `GET /v1/version`, store-backed task reads and an
// SSE stream resumed by `Last-Event-ID`. Other modules import only this
// file. Node built-ins only; no packages. Remote access (M7), the web UI
// (M5) and CLI/controller wiring (M1-11) are later tasks.
export { createApiServer } from './api.ts';
export { createPhone, pushAlertFor } from './phone.ts';
export type { Phone } from './phone.ts';
export { createSeaUiAssetSource } from './sea-assets.ts';
export type { SeaUiAssetSourceDeps } from './sea-assets.ts';
export type { KnowledgeSearchSeam, GlobalSearchSeam, QuotaSeam, DeviceSeam, DeviceMemoryView, LocalModelsSeam, DiscoverySeam, DiscoveryReportSeam, DashboardSeam, OverviewView, ProjectFilesSeam, ConnectionTestSeam, DoctorSeam, RecoverySeam, ArchitectureSeam, FsBrowseSeam, IdeationSeam, ReadinessSeam, SeamOutcome, TaskDiffSeam, RolesSeam, VaultSeam, RecipesSeam, TaskTemplatesSeam, PacksSeam, LearningPathsSeam, SpecSyncSeam, AgentPluginsSeam, ProviderAgentsSeam, CompanionsSeam, MissionProgressApiSeam, MissionProgressRequest, MissionProgressResult, PlaygroundFrameSeam, PlaygroundFrameRequest, PlaygroundFrameResult } from './api.ts';
export { admit, remoteCookieId } from './admit.ts';
export { requireBearerToken } from './token.ts';
export { ApiError } from './types.ts';
export type {
  TaskConversationBody,
  TaskConversationEntry,
  AdmitHeaders,
  AdmitInput,
  AdmitResult,
  ApiServer,
  ApiServerOptions,
  Principal,
  RouteDecl,
  Scope,
  SupervisionSeam,
  TaskCommandHandler,
  TaskCommandRequest,
  TaskCommandResult,
  UiAssetSource,
} from './types.ts';

// Free-model router management API (free-model-router 5.3, ADR-045).
export { createRouterApi, type RouterEndpointState } from './router.ts';
