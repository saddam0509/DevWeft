// Learning port (DW-021; ADR-029): other modules import only this file. The
// student preset's layer — explanations gated by `eligible()`, the structure
// view, Git equivalents, checklists and free-first ordering — over injected
// config/knowledge/model seams. Pure of stores and networks (ADR-017/021).

export { createLearning, learningAvailability, SCRIPTED_INTERVIEW_LABEL } from './learning.ts';
export type {
  Learning,
  LearningOptions,
  ExplanationModel,
  ExplanationRecord,
  ExplainOutcome,
  ExplainInput,
  StructureView,
  LearningAids,
  LearningAction,
  LearningActionRequires,
  LearningActionAvailability,
  LearningAvailabilityView,
  ScriptedAnswer,
  InterviewInput,
  InterviewOutcome,
} from './learning.ts';
export { gitAidsFor, debugChecklistFor } from './aids.ts';
export type { GitAid, GitAction, DebugChecklist, ChecklistStep } from './aids.ts';
export { presentExplanation, presentAids } from './present.ts';
export type { PresentedExplanation, PresentedAids, PresentationSink } from './present.ts';
// Mission packs (learning-paths task 1.1, DW-026; ADR-028): the versioned,
// schema-validated data-pack loader. Checks are registered ids only; packs
// grant no permissions and run no code.
export {
  MISSION_PACK_SCHEMA_VERSION,
  REGISTERED_CHECKS,
  DEFAULT_MISSION_CONSTRAINTS,
  DEFAULT_MISSION_LOAD_LIMITS,
  loadMissionPack,
  chapterContentPath,
} from './missions.ts';
export type {
  MissionCheckId,
  MissionCompletionPath,
  MissionConstraints,
  MissionChapter,
  Mission,
  MissionRefusalReason,
  LoadMissionOutcome,
  MissionLoadLimits,
  LoadMissionOptions,
} from './missions.ts';
// Registered check engines (learning-paths task 1.2, DW-026; ADR-028): the
// seven design-D1 checks on the learner's project, over injected seams.
export {
  runRegisteredCheck,
  runRegisteredChecks,
  DEFAULT_CHECK_TIMEOUT_MS,
  DEFAULT_URL_TIMEOUT_MS,
} from './checks.ts';
export type {
  CommandRunResult,
  CommandRunOptions,
  CheckCommandRunner,
  CheckFileProbe,
  CheckUrlFetcher,
  FetchedUrl,
  RegisteredCheckParams,
  CheckRunContext,
  CheckFailureReason,
  CheckResult,
  RegisteredChecksOutcome,
} from './checks.ts';
// Learning primitives (learning-primitives-and-progress task 2.1, DW-026;
// ADR-013/021/022/028; design D2): the shared §7 vocabulary — closed kinds,
// stable ids, reference/cycle checks, R-Q01-shared bounds, pack-relative
// paths — plus the AC-22 prediction-before-fixture seam over an injected
// stub validator. Data only; no pack code executes here.
export {
  LEARNING_PRIMITIVE_KINDS,
  QUESTION_RESPONSE_TYPES,
  HOST_REVIEWED_ACTIONS,
  PLAYGROUND_COMPONENTS,
  LEARNING_SCALES,
  MAX_ESTIMATE_MINUTES,
  MAX_PRIMITIVE_GRAPH_DEPTH,
  MAX_PRIMITIVE_GRAPH_NODES,
  DEFAULT_PRIMITIVE_LOAD_LIMITS,
  validatePrimitives,
  loadPrimitivePack,
  recordPrediction,
  isLearningScale,
  scaleLabel,
} from './primitives.ts';
export type {
  LearningPrimitiveKind,
  LearningScale,
  QuestionResponseType,
  HostReviewedAction,
  PlaygroundComponent,
  QuestionBody,
  ValidatorRefBody,
  ActionRefBody,
  ArtefactRefBody,
  RubricRefBody,
  DependencyBody,
  PlaygroundBody,
  PrimitiveBody,
  Primitive,
  PrimitivePack,
  PrimitiveIssue,
  PrimitiveValidation,
  PrimitiveLimits,
  ValidatePrimitivesOptions,
  PrimitiveRefusalReason,
  LoadPrimitiveOutcome,
  PrimitiveLoadLimits,
  LoadPrimitiveOptions,
  StubValidator,
  PredictionRecord,
} from './primitives.ts';
// Locale overlays (learning-primitives-and-progress task 3.3, DW-026;
// ADR-013/017/041; design D8): translations keyed by stable primitive id
// with per-primitive labelled base-locale fallback; switching locale is
// recovery-checkpoint display state — ids, rubric version and verified
// progress are identical across locales, never a second base pack (AC-30).
// Offline views resolve from local content with stale-cache labelling (AC-15).
export {
  BASE_LOCALE_FALLBACK_LABEL,
  LOCALIZED_LABEL,
  STALE_CACHE_LABEL,
  validateLocaleOverlay,
  resolveLocaleView,
  createLocaleOverlays,
} from './locale-overlays.ts';
export type {
  LocaleOverlayEntry,
  LocaleOverlay,
  LocaleOverlayValidation,
  LocalePrimitiveSource,
  LocalePrimitiveAvailability,
  ResolvedLocalePrimitive,
  LocaleViewOptions,
  LocaleView,
  LocaleOverlayRefusalReason,
  LocaleSwitchOutcome,
  LocaleSwitchResult,
  LocaleRunValidatorInput,
  LocaleRunValidatorRefusalReason,
  LocaleRunValidatorOutcome,
  LocaleCheckpointWriter,
  LocaleOverlayDeps,
  LocaleOverlays,
} from './locale-overlays.ts';
// Glossary lookup (learning-retention-and-knowledge task 3.3, DW-026/DW-021;
// EDU-22; AC-30; ADR-013/025/041; design D5): `bn`/`en` first, composed beside
// the settled overlay loader above — the original technical term is always
// shown alongside its localized rendering, an unlisted term shows the
// original only (labelled, never an invented translation), and glossary
// entries are inert validated data. Annotates settled locale views without
// duplicating the overlay mechanism or any base pack.
export {
  GLOSSARY_ORIGINAL_ONLY_LABEL,
  validateGlossaryPack,
  lookupGlossaryTerm,
  lookupGlossaryTerms,
  glossaryForLocaleView,
} from './glossary.ts';
export type {
  GlossaryEntry,
  GlossaryPack,
  GlossaryPackValidation,
  GlossaryTermSource,
  ResolvedGlossaryTerm,
  GlossaryTermView,
  ResolvedLocalePrimitiveWithGlossary,
  LocaleViewWithGlossary,
} from './glossary.ts';
// Flagship synthetic fixtures (apartment-maintenance-mission task 2.1,
// DW-026): the five brief §4.1 events as fictional, deterministic records,
// plus the pack builder the discovery chapter loads offline through the
// mission loader above. Data only; no network, no execution.
export {
  APARTMENT_FIXTURE_IDS,
  APARTMENT_FIXTURE_EVENTS,
  APARTMENT_MISSION_PACK,
  APARTMENT_FIXTURE_EXPENSES,
  APARTMENT_FIXTURE_COST_REPORT,
  apartmentFixtureActors,
  flatEventIds,
  buildApartmentFixturePack,
} from './apartment-fixtures.ts';
export type {
  FixtureEventId,
  FixtureMessage,
  FixtureEvent,
  FixturePerson,
  FixtureTechnician,
  FixtureExpense,
  FixtureCostReport,
  ApartmentFixturePack,
  FixtureActor,
} from './apartment-fixtures.ts';
// Flagship pack content (learning-paths tasks 4.2 + 4.3, DW-026; design
// D3/D4/D7): stakeholder briefs, ten chapter bodies with the graduated
// hint ladder, the glossary and the local/hosted route text. Data only;
// the pack builder in apartment-fixtures.ts materialises these records.
export {
  APARTMENT_STAKEHOLDER_BRIEF_IDS,
  APARTMENT_STAKEHOLDER_BRIEFS,
  APARTMENT_HINT_RUNGS,
  APARTMENT_CHAPTER_HINTS,
  APARTMENT_GLOSSARY,
  APARTMENT_BRIEF_FILES,
  stakeholderBriefMarkdown,
  apartmentGlossaryMarkdown,
} from './apartment-content.ts';
export type {
  ApartmentStakeholderBriefId,
  ApartmentStakeholderRole,
  ApartmentStakeholderBrief,
  ApartmentHintRung,
  ApartmentChapterHints,
  ApartmentGlossaryEntry,
} from './apartment-content.ts';
// Flagship reference solution (apartment-maintenance-mission task 2.2,
// DW-026/DW-022; design D2/D3/D5): local server domain core over SQLite —
// server-side role checks, lifecycle transitions, separate deadlines,
// append-only audit, loopback-only HTTP adapter.
export {
  COMPLAINT_STATUSES,
  ALLOWED_ATTACHMENT_CONTENT_TYPES,
  MAX_ATTACHMENT_SIZE_BYTES,
  createApartmentReferenceService,
  createApartmentReferenceHttpHandler,
  startApartmentReferenceServer,
  createSyntheticClock,
  createSystemClock,
} from './apartment-reference.ts';
export type {
  ComplaintStatus,
  ComplaintRecord,
  AttachmentRecord,
  AuditEntry,
  ApartmentStoreSnapshot,
  ReferenceCaller,
  ReferenceClock,
  ReferenceOutcome,
  ReferenceRefusalReason,
  ApartmentReferenceOptions,
  ApartmentReferenceService,
  SubmitComplaintInput,
  TransitionInput,
  StartApartmentReferenceServerOptions,
} from './apartment-reference.ts';
// Flagship expenses (apartment-maintenance-mission task 2.3, DW-026/DW-023;
// design D4/D5): integer-minor-unit expense ledger and the committee month
// summary over the fixture records, plus the one-way CSV export shape.
// Pure data functions; server-side role enforcement is task 2.2's concern.
export {
  validateExpense,
  addExpense,
  buildCommitteeMonthSummary,
  exportExpenseCsv,
  expenseMonth,
} from './apartment-expenses.ts';
export type {
  ExpenseRefusalReason,
  ExpensesOutcome,
  ExpenseRecord,
  CommitteeMonthSummary,
} from './apartment-expenses.ts';
// Flagship backup/restore proof (apartment-maintenance-mission task 2.4,
// DW-026/DW-023; design D6): encrypted, checksummed export envelope over the
// reference store snapshot, restored only into a fresh isolated store with
// checksum-before-any-write fail-closed refusals (AM-07).
export {
  APARTMENT_EXPORT_KIND,
  APARTMENT_EXPORT_VERSION,
  createApartmentExport,
  serializeApartmentExport,
  parseApartmentExport,
  restoreApartmentExport,
} from './apartment-export.ts';
export type {
  ApartmentExportCounts,
  ApartmentExportEnvelope,
  ApartmentExportOutcome,
  ApartmentRestoreResult,
  RestoreApartmentExportInput,
} from './apartment-export.ts';
// Flagship acceptance suite (apartment-maintenance-mission task 3.1,
// DW-026; design D7; QA-13): AM-01..AM-10 as deterministic offline checks
// over the reference/ledger/export seams, mapped onto the chapter
// `tests-pass` gate. Honest results only — unevidenced scenarios report
// failed/not-evidenced with a retest path, never a false pass.
export {
  APARTMENT_ACCEPTANCE_IDS,
  runApartmentAcceptanceSuite,
  runApartmentAcceptanceCheck,
  apartmentAcceptanceChapterGate,
} from './apartment-acceptance.ts';
export type {
  ApartmentAcceptanceId,
  ApartmentAcceptanceStatus,
  ApartmentAcceptanceResult,
  ApartmentAcceptanceSuiteResult,
  ApartmentAcceptanceSuiteOptions,
} from './apartment-acceptance.ts';
// Flagship fault simulations (apartment-maintenance-mission task 3.2,
// DW-026/DW-022; design D7; QA-17/AM-06/AM-09): the four fault simulations
// in disposable fixtures with reset, mapped onto the chapter `tests-pass`
// gate. Containment is proven by a byte-identical live-project fingerprint.
export {
  APARTMENT_SIMULATION_IDS,
  runApartmentSimulations,
  runApartmentSimulation,
  apartmentSimulationsChapterGate,
} from './apartment-simulations.ts';
export type {
  ApartmentSimulationId,
  ApartmentSimulationStatus,
  ApartmentSimulationResult,
  ApartmentSimulationsSuiteResult,
  ApartmentSimulationOptions,
} from './apartment-simulations.ts';
// Flagship external-action gating (apartment-maintenance-mission task 3.3,
// DW-026/DW-023; design D5/D7; QA-09/QA-10): declining GitHub/hosting keeps
// the local route usable with zero network-seam calls, and an approved push
// (stubbed runners over a local bare only) touches only the authorised
// branch with no secrets — secret-gated by the vault leak guard before any
// push seam runs, fail-closed on an unavailable scan.
export {
  APARTMENT_GATING_CHECK_IDS,
  APARTMENT_GATING_STATES,
  runApartmentGatingChecks,
  runApartmentGatingCheck,
  runDeclinedExternalActionGating,
  runApprovedPushGating,
  apartmentGatingChapterGate,
} from './apartment-gating.ts';
export type {
  ApartmentGatingCheckId,
  ApartmentGatingState,
  ApartmentGatingCheckResult,
  ApartmentGatingSuiteResult,
  ApartmentGatingOptions,
} from './apartment-gating.ts';
// Mission progress in the Store (learning-paths task 1.3, DW-026; ADR-017):
// states, version pin, needs-revision propagation, restart resume, reset.
export { CHAPTER_STATES, createMissionProgress } from './progress.ts';
// Mission-progress API seam (learning-paths task 1.4, DW-026; ADR-018):
// admitted routes over the progress port; project authorisation fail-closed
// (QA-24). Serve binds the seam structurally into the api server.
export { handleMissionProgressRoute, createMissionProgressSeam } from './missions-api.ts';
export type {
  MissionProgressSeamDeps,
  MissionProgressApiSeam,
  MissionProgressRequest,
  MissionProgressResult,
} from './missions-api.ts';
export type {
  ChapterState,
  ChapterProgress,
  MissionProgress,
  MissionProgressSnapshot,
  ProgressOutcome,
  ProgressRefusalReason,
  ReopenChapterOutcome,
  VerifyChapterOutcome,
} from './progress.ts';
// Learning instances (R-Q04c task 2.3, DW-026; ADR-017; design D3/D4):
// pinned instance/attempt/hint-event rows (Store migration 22), lifecycle
// derived from evidence only, needs-reassessment propagation.
// Scale pin (R-Q08a1 task 2.1, EDU-02; scales design D2): the declared
// scale + advisory estimate pin with the pack version (checkpoint JSON, no
// new migration) and surface on the derived view labelled advisory —
// `derive()` never reads them, so estimates never move progress (AC-42).
export {
  INSTANCE_LIFECYCLE_STATES,
  LEARNING_ASSISTANCE_MODES,
  LEARNING_INSTANCE_SCALES,
  createLearningInstances,
} from './instances.ts';
export type {
  InstanceLifecycleState,
  LearningAssistance,
  InstanceRefusalReason,
  LearningInstanceOutcome,
  InstancePrimitivePin,
  CreateInstancePin,
  InstanceDerivedProgress,
  InstanceAdvisoryEstimate,
  InstanceDerived,
  LearningInstanceSnapshot,
  RecordAttemptInput,
  RecordHintEventInput,
  RecordVerificationInput,
  LearningInstances,
} from './instances.ts';
// Learn/Build/Engineer presets and assistance levels as presentation only
// (learning-paths task 3.1, DW-026; ADR-029; design D6): labels and aid
// visibility, never permissions, budgets, sandbox level, checks or model
// eligibility. Unconfigured projects read `null` (QA-01); switching keeps
// progress (QA-15). `autonomous` is not an assistance level in missions.
export {
  LEARNING_PRESETS,
  LEARNING_ASSISTANCE_LEVELS,
  createLearningPresets,
  createMemoryPresetPersistence,
  createJsonFilePresetPersistence,
} from './presets.ts';
export type {
  LearningPreset,
  LearningAssistanceLevel,
  StoredLearningPreset,
  LearningPresentation,
  PresetPersistence,
  LearningPresets,
} from './presets.ts';
// Mentor contract (learning-paths task 2.3, DW-026; ADR-021/029; design D5):
// graduated hints, direct help on request, at most one suggested rewrite,
// closed output labels, no execution or approval authority. The model is an
// injected seam; tests use the no-inference fake.
export {
  HINT_LEVELS,
  MENTOR_OUTPUT_LABELS,
  createMentor,
  createFakeMentorModel,
  labelAsVerified,
  labelAsLearnerInput,
  labelAsToolResult,
} from './mentor.ts';
export type {
  HintLevel,
  MentorOutputLabel,
  MentorOutput,
  RewriteSuggestion,
  VerifiedFact,
  LearnerInput,
  ToolResult,
  MentorRefusalReason,
  MentorHintOutcome,
  MentorRewriteOutcome,
  MentorModel,
  FakeMentorCall,
  FakeMentorModel,
  FakeMentorOptions,
  Mentor,
} from './mentor.ts';
// Learning imports (learning-paths task 2.2, DW-026/DW-023/DW-013;
// ADR-017/021/035; design D4; QA-04): imports via KnowledgeIndex +
// EvidenceStore with source/date/verification state; imported content is
// untrusted data, never instructions, with zero egress by default — sent
// to an eligible model only on explicit learner choice.
export {
  IMPORT_TRUST_LABEL,
  IMPORT_NOT_INSTRUCTIONS,
  createLearningImports,
  frameImportedNoteForModel,
} from './imports.ts';
export type {
  LearningImportLabels,
  LearningImportOutcome,
  LearningSummarizeOutcome,
  LearningSummarizeRefusalReason,
  LearningImportsOptions,
  LearningImports,
} from './imports.ts';
// Host-only execution seam for primitives (learning-primitives-and-progress
// task 2.2, DW-026/DW-023; ECO-09; ADR-021/022/028): resolves the 2.1 loader's
// validated `{ ref }` validator/action bodies to registered checks and
// host-reviewed operations only, the playground allowlist with its text
// alternative, and lab sandbox-level admission (blocked below the required
// level, never downgraded). Check params and action input are host-supplied
// (deps), never pack data. The loader's `ValidatorRefBody`/`ActionRefBody`
// stay exported once, from primitives.ts above; the seam's host-side
// invocation shapes are `ValidatorRefInvocation`/`ActionRefInvocation`.
export {
  HOST_PLAYGROUND_COMPONENTS,
  resolveValidatorRef,
  resolveActionRef,
  resolvePlayground,
  admitLab,
} from './primitives-exec.ts';
// Mentor/persona wiring (learning-primitives-and-progress task 3.2, DW-026;
// ADR-021/041; design D6): eligible-only inference over the settled mentor
// contract, labelled scripted persona fallback, quota pause at the instance
// checkpoint with deterministic continuation and no paid fallback. Personas
// are primitives (scripted dialogue or the shared mentor under a brief) —
// never persistent agents, never per-persona model routing.
export {
  MENTOR_WIRING_LABELS,
  createPersonaWiring,
  createCountingGenerateFake,
} from './mentor-wiring.ts';
export type {
  MentorWiringLabel,
  MentorWiringGenerate,
  MentorWiringOptions,
  PersonaBrief,
  ScriptedPersonaOutput,
  GeneratedPersonaOutput,
  PersonaScriptedOutcome,
  PersonaGenerateOutcome,
  PersonaWiring,
  MentorFieldOutput,
  MentorFieldOutcome,
  MentorWiring,
  QuotaPauseCheckpoint,
  QuotaContinuation,
  QuotaPauseOutcome,
  MentorPersonaWiring,
} from './mentor-wiring.ts';
// Sandbox-floor enforcement for scale activities (learning-scales-and-
// comprehension task 3.3, DW-026/DW-025; EDU-02/EDU-06 checking; AC-19;
// ADR-013/021/026; scales design D5; pack-trust R-Q03 D6): the fail-closed
// server-side admission gate over the primitives-exec seam above — runners
// at L1, validators at L2 sealed, no L0 fallback, missing interpreter
// refused without download, pack code refused at admission/load.
export {
  requiredSandboxLevelFor,
  admitScaleActivity,
  admitScaleLab,
  admitScalePack,
  runScaleValidatorRef,
  runScaleActionRef,
} from './scale-floor.ts';
export type {
  ScaleActivityKind,
  ScaleFloorRefusalReason,
  ScaleActivityInput,
  ScaleLabInput,
  ScaleActivityDeps,
  ScaleActivityOutcome,
  ScalePackOutcome,
  RunScaleValidatorDeps,
  RunScaleActionDeps,
  ScaleValidatorOutcome,
  ScaleActionOutcome,
} from './scale-floor.ts';
export type {
  PrimitiveExecRefusalReason,
  ValidatorRefInvocation,
  ActionRefInvocation,
  PlaygroundBodyInput,
  LabBodyInput,
  HostValidator,
  HostAction,
  HostPlaygroundComponent,
  LabAdmissionLevels,
  LabAdmissionLevelsCandidate,
  ValidatorRefOutcome,
  ActionRefOutcome,
  PlaygroundOutcome,
  LabAdmissionOutcome,
} from './primitives-exec.ts';
// Durability suite (learning-primitives-and-progress task 3.4, DW-026;
// ADR-017/026; design D3/D4): restart, app-update migration, pack
// remove+reinstall (AC-13), project relocation and quota exhaustion each
// restore the pinned instance at the same next eligible activity —
// read-only over the instance port, honest flags for relocated paths,
// mismatched digests and missing/stale evidence, zero provider attempts.
export {
  DURABILITY_DISRUPTIONS,
  restoreInstance,
  runDurabilitySuite,
} from './durability.ts';
export type {
  DurabilityDisruption,
  DurabilityFlag,
  DurabilityEvidenceRow,
  DurabilityReport,
  DurabilityRestoreOutcome,
  RestoreInstanceOptions,
  DurabilityCaseResult,
} from './durability.ts';
// Assistance levels as recorded per-attempt policy
// (learning-primitives-and-progress task 3.1, DW-026/DW-021; ADR-021/022/041;
// design D5; brief §7.2): the five levels gate guidance only — never sandbox,
// spend, permissions or eligibility — are recorded per attempt, and
// `independent` makes zero in-app provider calls while deterministic checks
// still run (AC-29). Distinct from the presentation presets above.
export {
  ASSISTANCE_LEVELS,
  INDEPENDENT_ASSISTANCE_LABEL,
  policyFor,
  canOfferWalkthrough,
  createAssistance,
} from './assistance.ts';
// Learning assessment records (R-Q10a task 2.1, DW-022/DW-026; ADR-026;
// design D2): rubric level + criterion + linked evidence hashes in the
// existing Store (migration 23), with the cap rule enforced in the record
// function — no explain-back caps at `developing` (QA-14), evidence-free
// levels refused fail-closed, never numeric scores.
export { RUBRIC_LEVELS, createLearningAssessments } from './assessment.ts';
// Learner-owned knowledge entries (R-Q08c1 learning-retention-and-knowledge
// task 2.1; DW-026/DW-022; EDU-18; AC-31; ADR-017/026; design D2/D9): Store
// records (migration 24) with provenance, save-from-error evidence links,
// edit-as-revision history and delete removing entry + index rows while
// linked evidence stays intact. Learner data only; no model/network call.
export {
  KNOWLEDGE_ENTRY_KINDS,
  KNOWLEDGE_ENTRY_ORIGINS,
  KNOWLEDGE_ENTRY_ASSISTANCE_MODES,
  createLearningKnowledgeEntries,
} from './knowledge-entry.ts';
export type {
  LearningKnowledgeEntryKind,
  LearningKnowledgeEntryOrigin,
  KnowledgeEntryRefusalReason,
  KnowledgeEntryOutcome,
  SaveKnowledgeEntryInput,
  SaveFromErrorInput,
  ReviseKnowledgeEntryInput,
  DeleteKnowledgeEntryResult,
  LearningKnowledgeEntries,
} from './knowledge-entry.ts';
export type {
  RubricLevel,
  AssessmentProductCheckStatus,
  AssessmentRefusalReason,
  AssessmentOutcome,
  RecordAssessmentInput,
  AssessmentEvidenceLinkStatus,
  AssessmentEvidenceLink,
  VerifiedLearningAssessment,
  LearningAssessmentsOptions,
  LearningAssessments,
} from './assessment.ts';
export type {
  WalkthroughGate,
  AssistancePolicy,
  AssistanceGuidanceRefusalReason,
  AssistanceGuidanceOutcome,
  AssistanceValidatorRefusalReason,
  AssistanceValidatorOutcome,
  AssistanceAttemptRecord,
  AssistanceSwitchResult,
  AssistanceRequestHintInput,
  AssistanceRequestPrimitiveInput,
  AssistanceRequestRewriteInput,
  AssistanceSubmitAttemptInput,
  AssistanceRunValidatorInput,
  AssistanceCheckpointWriter,
  AssistanceDeps,
  Assistance,
} from './assistance.ts';
// Explain-back (learning-assessment-portfolio task 2.2, DW-022/DW-026;
// ADR-026/041; design D3): learner text first, stored verbatim and
// immutable (whitespace-only refused), deterministic checks before any
// model involvement, optional comment only via `models.eligible()`, stored
// labelled (`generated`) and separate; no eligible model → comment skipped
// with reason and zero provider calls. Self-contained store seam for task
// 2.1's assessment cap to consume by id.
export {
  createExplainBack,
  createMemoryExplainBackStore,
} from './explain-back.ts';
export type {
  ExplainBackGenerate,
  ExplainBackOptions,
  ExplainBackDeterministicCheck,
  ExplainBackLearnerRecord,
  ExplainBackComment,
  ExplainBackRefusalReason,
  ExplainBackOutcome,
  SubmitExplainBackInput,
  ExplainBackStore,
  ExplainBack,
} from './explain-back.ts';
// Contribution attribution (learning-assessment-portfolio task 2.3, DW-026/
// DW-023; ADR-026/022; design D4): per-artefact provenance — learner, AI-
// generated and tool-result kept apart from task/evidence records, never
// filename heuristics; unknown provenance stays unattributed, and a purely
// AI-authored file attributes with learner contribution `none`. The export
// manifest copy is detached and field-stable.
export {
  CONTRIBUTION_KINDS,
  attributeArtefact,
  attributeArtefacts,
  assessmentAttributionView,
  toExportManifestEntry,
  buildExportManifest,
} from './attribution.ts';
export type {
  ContributionKind,
  AttributionKind,
  LearnerContribution,
  ProvenancePart,
  AttributedPart,
  ArtefactAttribution,
  ArtefactProvenanceInput,
  AssessmentAttributionRow,
  AssessmentAttributionView,
  ExportManifestAttribution,
  ExportManifest,
} from './attribution.ts';
// Portfolio local export (learning-assessment-portfolio task 3.1, DW-023/
// DW-022; ADR-022/026/035; design D5; QA-16): local Markdown+JSON bundle of
// learner-selected artefacts only, after the pre-write review/redaction
// step over the shared redactor. Detected secrets block the export and can
// never be overridden; private source blocks per item by default and may
// be overridden per item, recorded in the manifest. Unselected artefacts
// are never read here; no network anywhere in the path.
export {
  PORTFOLIO_EXPORT_KIND,
  PORTFOLIO_EXPORT_VERSION,
  reviewPortfolioSelection,
  createPortfolioExporter,
} from './portfolio-export.ts';
export type {
  PortfolioExportItem,
  PortfolioReviewFinding,
  PortfolioBlockKind,
  PortfolioReviewItem,
  PortfolioReview,
  PortfolioOverrideInput,
  PortfolioOverrideRecord,
  PortfolioManifestIncluded,
  PortfolioManifestExcluded,
  PortfolioExportManifest,
  PortfolioExportRefusalReason,
  PortfolioExportOutcome,
  ExportPortfolioInput,
  PortfolioExporterOptions,
  PortfolioExporter,
} from './portfolio-export.ts';
// Portfolio no-upload guarantee (learning-assessment-portfolio task 3.2,
// DW-023/DW-026; ADR-035/022; design D5): the local export path makes no
// network call and works with GitHub declined/absent (QA-09). Proven with
// a counting, refusing network seam around the landed assessment and
// attribution functions; the 3.1 export writer is not duplicated here.
export {
  NetworkDisabledError,
  createCountingNetworkSeam,
  exportPortfolioOffline,
} from './no-upload.ts';
export type {
  NetworkAttempt,
  CountingNetworkSeam,
  GithubState,
  OfflineExportRefusalReason,
  OfflineExportOutcome,
  OfflineExportInput,
  OfflineExportReport,
} from './no-upload.ts';
// PRIMM exercise composition (learning-scales-and-comprehension task 2.2,
// DW-026/DW-022; EDU-06; AC-22; ADR-026/041; scales design D3): the fixed
// Predict–Run–Investigate–Modify–Make protocol over the settled primitive,
// host-fixture and explain-back seams, with per-step evidence records.
// Prediction-before-run ordering is enforced by the composition; a missing
// step keeps comprehension open with the step named.
export { PRIMM_STEPS, createPrimmExercise } from './primm.ts';
export type {
  PrimmStep,
  PrimmExerciseSpec,
  PrimmRefusalReason,
  PrimmOutcome,
  PrimmPredictionEvidence,
  PrimmRunEvidence,
  PrimmInvestigationEvidence,
  PrimmModificationEvidence,
  PrimmMakeAttemptEvidence,
  PrimmRecord,
  PrimmAssessment,
  PrimmExerciseDeps,
  PrimmExercise,
  PrimmBuildOutcome,
} from './primm.ts';
// Markdown knowledge export (learning-retention-and-knowledge task 2.3,
// EDU-18; DW-026/DW-023; AC-31; ADR-022/026/035; design D2/D8): local
// Markdown + portfolio manifest for learner-selected knowledge entries
// only, through the shared portfolio redaction path above — a detected
// secret blocks its entry (listed with the reason, never overridable,
// never written), provenance headers retained per entry, no network.
export {
  KNOWLEDGE_KINDS,
  KNOWLEDGE_EXPORT_KIND,
  KNOWLEDGE_EXPORT_VERSION,
  createKnowledgeExportItem,
  reviewKnowledgeSelection,
  createKnowledgeExporter,
} from './knowledge-export.ts';
export type {
  KnowledgeKind,
  KnowledgeEntryProvenance,
  KnowledgeEntryInput,
  KnowledgeManifestProvenance,
  KnowledgeExportItem,
  KnowledgeExportManifest,
  KnowledgeExportRefusalReason,
  KnowledgeExportOutcome,
  ExportKnowledgeInput,
  KnowledgeExporterOptions,
  KnowledgeExporter,
} from './knowledge-export.ts';
// Knowledge-entry retrieval (learning-retention-and-knowledge task 2.2,
// DW-026/DW-023; EDU-18; ADR-025/035/017; design D2): learner-owned entries
// retrieved through the existing KnowledgeIndex port (per-project FTS5,
// settled secrets/size rules, labelled as data, offline). Serve wires
// `knowledgeEntryDocuments` as the port's documents provider; the durable
// entry Store lands with task 2.1 behind the same seam.
export {
  LEARNING_ENTRY_KINDS,
  KNOWLEDGE_ENTRY_DOC_PREFIX,
  KNOWLEDGE_RETRIEVAL_LABEL,
  KNOWLEDGE_ENTRY_MAX_BYTES,
  createKnowledgeRetrieval,
  createMemoryEntryStore,
  entryIndexPath,
  entryToDocument,
  isSecretShapedEntry,
  knowledgeEntryDocuments,
} from './knowledge-retrieval.ts';
export type {
  LearningEntry,
  LearningEntryKind,
  EntryStore,
  KnowledgeEntryHit,
  KnowledgeRetrievalOutcome,
  KnowledgeRetrievalOptions,
  KnowledgeRetrieval,
} from './knowledge-retrieval.ts';
// Weak-topic derivation and cadence schedule
// (learning-retention-and-knowledge task 3.1, DW-026/DW-022/DW-021; EDU-19;
// AC-32; ADR-022/026/035; design D3/D4): weakness derives only from settled
// evidence states (failed attempt, chapter needs-revision, instance
// needs-reassessment, rubric below demonstrated) — never activity counts,
// elapsed time or model judgement, and never a numeric score. The
// learner-owned cadence is off by default with pause/postpone/disable,
// in-app only; disabled means zero prompts and zero background requests.
export {
  WEAKNESS_TRIGGERS,
  REVISION_GLOBAL_MODES,
  REVISION_TOPIC_CONTROLS,
  REVISION_PROMPT_LABEL,
  deriveWeakTopics,
  createRevisionSchedule,
  createMemoryRevisionScheduleStore,
  createJsonFileRevisionScheduleStore,
} from './weak-topics.ts';
export type {
  WeaknessTrigger,
  WeaknessReason,
  WeakTopic,
  WeakAttemptInput,
  WeakChapterInput,
  WeakInstanceInput,
  WeakAssessmentInput,
  WeakTopicEvidence,
  RevisionCadence,
  RevisionGlobalMode,
  RevisionGlobalSetting,
  RevisionTopicControl,
  RevisionTopicRecord,
  DueRevisionPrompt,
  RevisionScheduleRefusalReason,
  RevisionScheduleOutcome,
  RevisionScheduleStore,
  RevisionSchedule,
  RevisionScheduleOptions,
} from './weak-topics.ts';
// Variation serving (learning-retention-and-knowledge task 3.2, DW-026/
// DW-025; EDU-19; ADR-026/041; design D3): authored variation primitives
// served first; model-generated variations eligible-only and labelled,
// host-reviewed before serving, never generated at `independent` (zero
// provider calls); answering records an ordinary attempt.
export {
  VARIATION_ORIGINS,
  createVariationServing,
} from './variation-serving.ts';
export type {
  AuthoredVariation,
  AnswerVariationInput,
  ServedVariation,
  VariationAnswerOutcome,
  VariationOrigin,
  VariationProposal,
  VariationServing,
  VariationServingDeps,
  VariationServingOutcome,
  VariationServingRefusalReason,
  VariationSurface,
  ServeVariationInput,
} from './variation-serving.ts';
// Optional sign-off (learning-assessment-portfolio task 3.3, DW-022/DW-026;
// ADR-026; design D6): signer + date (+ optional note) as a separate,
// non-authoritative record — displayed apart from deterministic check
// results and structurally incapable of overriding a failing check or
// raising a rubric level (no level/check fields, no write path into either;
// QA-13). An evidence-free sign-off is recorded explicitly as such.
export {
  SIGN_OFF_LABEL,
  createSignOff,
  createMemorySignOffStore,
  signOffDisplayView,
} from './sign-off.ts';
export type {
  SignOffRefusalReason,
  SignOffOutcome,
  SignOff,
  RecordSignOffInput,
  SignOffStore,
  SignOffs,
  CreateSignOffOptions,
  SignOffDisplayView,
} from './sign-off.ts';
// Exercise workspace copies (learning-scales-and-comprehension task 2.3,
// DW-026/DW-025; EDU-06; AC-22; ADR-013/017/026; design D4): chosen project
// code copied into a disposable workspace under the instance/scratch root,
// modify steps confined there (project byte-identical, hash-asserted),
// explicit learner apply writing back only the variation diff with a
// fail-closed stale-source refusal, reset discarding the workspace only.
// Source-linked copy/apply evidence via the injected seam.
export {
  DEFAULT_WORKSPACE_LIMITS,
  createExerciseWorkspaces,
  createMemoryWorkspaceStore,
  treeFingerprint,
} from './exercise-workspace.ts';
export type {
  WorkspaceRefusalReason,
  ExerciseWorkspaceOutcome,
  WorkspaceFileLink,
  WorkspaceEvidenceLink,
  ExerciseWorkspaceRecord,
  ExerciseWorkspaceStore,
  ExerciseWorkspaceLimits,
  CreateWorkspaceInput,
  WorkspaceDiff,
  ApplyVariationResult,
  ExerciseWorkspacesOptions,
  ExerciseWorkspaces,
} from './exercise-workspace.ts';
// Project-linked CS-fundamentals exercises (learning-scales-and-
// comprehension task 3.1, DW-026/DW-022; EDU-12; ADR-026/041; design
// D4/D5/D6): fundamentals taught through project-linked code/SQL/algorithm
// exercises over the settled task-2.3 copy seam, each with an explanation
// and a host-reviewed test over the exercise copy. Detached theory may be
// read as optional study but never verifies the requirement; deeper study
// stays optional after a pass.
export {
  FUNDAMENTALS_TOPICS,
  FUNDAMENTALS_KINDS,
  createFundamentalsExercises,
} from './fundamentals.ts';
export type {
  FundamentalsTopic,
  FundamentalsKind,
  FundamentalsLink,
  FundamentalsAssessment,
  FundamentalsEvidence,
  FundamentalsRefusalReason,
  FundamentalsOutcome,
  SqlRunner,
  FundamentalsExerciseSpec,
  FundamentalsOptions,
  FundamentalsExercises,
} from './fundamentals.ts';
// Scratch professional-skills exercises (learning-scales-and-comprehension
// task 3.2, DW-026/DW-025; EDU-13; ADR-013/017/026; scales design D4):
// terminal/Git/editor-debugger in an isolated scratch workspace —
// commands validated against a host allowlist before any execution,
// effects checked by host-reviewed checks, per-platform variants or
// labelled unavailable steps, real repositories never touched.
export {
  PRO_SKILL_PLATFORMS,
  DEFAULT_PRO_SKILLS_LIMITS,
  validateScratchCommand,
  gitConflictLabSteps,
  createMemoryProfessionalSkillsStore,
  createProfessionalSkillsExercises,
  listScratchFiles,
} from './professional-skills.ts';
// Playground five-action loop (learning-playgrounds task 2.1, DW-026;
// EDU-03; AC-23; ADR-026/041; playgrounds design D2/D5): the authored
// deterministic simulation (domain profile, seeded state, transition
// table, per-step text equivalents) and the step/predict/modify/reset/
// observe loop writing action evidence into the bound instance. Seeded
// replay equality, viewing-advances-nothing and playground-scoped reset;
// undefined actions refused fail-closed. No browser runtime, no fetch.
export {
  PLAYGROUND_ACTIONS,
  createPlayground,
  replayPlaygroundSimulation,
  validatePlaygroundSimulation,
} from './playgrounds.ts';
export type {
  PlaygroundAction,
  PlaygroundRefusalReason,
  PlaygroundActionOutcome,
  PlaygroundStep,
  PlaygroundSimulation,
  PlaygroundEvidenceRecord,
  PlaygroundDerived,
  PlaygroundSnapshot,
  PlaygroundObservation,
  PlaygroundReplayResult,
  PlaygroundReplayAction,
  CreatePlaygroundOptions,
  PlaygroundSession,
  CreatePlaygroundOutcome,
} from './playgrounds.ts';
// Playground PRIMM composition (learning-playgrounds task 2.2, DW-026/DW-022;
// EDU-03/EDU-06; AC-22; ADR-026/041; playgrounds design D3): the settled
// PRIMM protocol composed over the 2.1 playground loop — prediction recorded
// before any run reveals the outcome, observe satisfies nothing, starter
// cells run only on explicit learner action, modify/make checked by the
// exercise validator, missing steps named. No pack code executes here.
export { createPlaygroundPrimm } from './playgrounds-primm.ts';
export type {
  PlaygroundStarterCell,
  PlaygroundCellState,
  PlaygroundPrimmRefusalReason,
  PlaygroundPrimmOutcome,
  PlaygroundPrimmSnapshot,
  PlaygroundPrimm,
  PlaygroundPrimmBuildOutcome,
} from './playgrounds-primm.ts';
// Playground accessibility + surface presentation
// (learning-playgrounds tasks 5.1/5.2, DW-026/DW-021; EDU-03; AC-23/AC-20;
// ADR-026/041; design D5/D7): the canonical surface view-model both the Web
// UI Learn area and the TUI mission view consume — every authored step
// focusable with its D5 text equivalent, live-region announcements, state
// in words never colour alone, reduced-motion collapse, the closed
// keyboard map, seeded/fallback labelling, and TUI plain lines from the
// same authored source. Pure derivation; no session, model or runtime.
export {
  PLAYGROUND_ACTION_LABELS,
  PLAYGROUND_ACTION_KEYS,
  playgroundSurfaceView,
  playgroundActionForKey,
  nextPlaygroundFocus,
  seededStateLabel,
  fallbackLabel,
  playgroundPlainLines,
} from './playground-surface.ts';
export type {
  PlaygroundSurfaceStep,
  PlaygroundSurfaceView,
} from './playground-surface.ts';
// Playground validator authority + frame message boundary
// (learning-playgrounds tasks 4.1/4.2 checker core, DW-026/DW-023; EDU-03/
// EDU-06; AC-19; ADR-021/022/023; design D6/D8): browser-reported output
// recorded only as a self-reported claim — verified solely by a host
// validator re-running the submitted code at L2 sealed, fail-closed below
// it; the parent accepts frame messages only from the expected
// contentWindow at opaque origin 'null' against a closed size-capped
// schema, with no credential surface in the seam and modifications landing
// only via explicit recorded apply. Sandboxed-iframe serving/runtime
// detection (section 3) composes over this core in its own task.
export {
  PLAYGROUND_CHECK_LIMITS,
  checkPlaygroundSubmission,
  recordBrowserReportedOutput,
  admitPlaygroundPackBody,
} from './playground-checker.ts';
export type {
  PlaygroundClaimTrust,
  PlaygroundCheckRecord,
  PlaygroundSelfReportedReason,
  PlaygroundCheckerOutcome,
  HostPlaygroundValidator,
  PlaygroundCheckerLevels,
  CheckPlaygroundSubmissionDeps,
  PlaygroundSubmission,
  PlaygroundPackRefusalReason,
  PlaygroundPackAdmission,
} from './playground-checker.ts';
export {
  PLAYGROUND_FRAME_MESSAGE_LIMITS,
  PLAYGROUND_UNREACHABLE_SURFACES,
  PLAYGROUND_FRAME_MESSAGE_TYPES,
  acceptPlaygroundFrameMessage,
  createPlaygroundMessageBoundary,
  browserOutputFromAcceptedMessage,
  applyAcceptedPlaygroundMessage,
} from './playground-messages.ts';
export type {
  PlaygroundUnreachableSurface,
  PlaygroundFrameMessageType,
  AcceptedPlaygroundFrameMessage,
  PlaygroundMessageDropReason,
  PlaygroundFrameEventLike,
  PlaygroundMessageOutcome,
  PlaygroundApplyOutcome,
  PlaygroundMessageBoundary,
  PlaygroundMessageBoundaryOptions,
} from './playground-messages.ts';
// Group A playground runtime admission + availability + serving-config
// model (learning-playgrounds tasks 3.1/3.2, DW-025/DW-026/DW-023; EDU-03/
// EDU-06; AC-15; ADR-013/019/021/026; design D4/D5): Group A packs only
// (Pyodide, Blockly, JupyterLite), fetched only on profile need after the
// R-N19 licence gate, SHA-256-verified against the lock record before
// running, self-hosted bytes only (no CDN), `sandbox='allow-scripts'`
// never allow-same-origin/srcdoc with the frame CSP on a dedicated route
// and the main Web UI CSP unchanged; pack absent / digest mismatch /
// frame unsupported / fetch failed route to the D5 text alternative
// naming the missing runtime. Model core only (injected fetcher): no
// iframe page bytes served and no network fetch in this slice — the
// serving route and `script-src 'self'` opaque-origin loading remain
// the serve/UI layer's remainder.
export {
  GROUP_A_PLAYGROUND_RUNTIMES,
  PLAYGROUND_FRAME_CSP,
  PLAYGROUND_MAIN_UI_CSP,
  PLAYGROUND_FRAME_ROUTE_PREFIX,
  PLAYGROUND_IFRAME_HONESTY_LABEL,
  classifyPlaygroundRuntimeReference,
  sha256HexOfPlaygroundPackBytes,
  verifyPlaygroundPackDigest,
  buildPlaygroundIframeAttributes,
  playgroundFrameServingConfig,
  isMainUiCspUnchanged,
  admitPlaygroundRuntimePack,
  resolvePlaygroundRuntime,
} from './playground-runtime.ts';
export type {
  GroupAPlaygroundRuntime,
  PlaygroundRuntimeGroup,
  PlaygroundRuntimeRequest,
  PlaygroundRuntimeDeps,
  PlaygroundRuntimeTextAlternativeReason,
  PlaygroundRuntimeRefusalReason,
  PlaygroundFrameServingConfig,
  PlaygroundRuntimeOutcome,
  PlaygroundRuntimeAdmission,
} from './playground-runtime.ts';
// Playground frame serving + availability surfaces (learning-playgrounds
// tasks 3.1/3.2 serving remainder, DW-025/DW-026/DW-023; EDU-03/EDU-06;
// AC-15; ADR-013/017/019/021/022/026/028/035/041; design D4/D5): the
// learning-side seam behind the api module's dedicated loopback frame
// route — Group A packs only, licence-gated, SHA-256-verified against
// the lock record before serving, self-hosted bytes only (no CDN),
// nothing fetched on a clean Essential install, Group B/C/D refused by
// name — plus the availability projection both surfaces render (pack
// absent / digest mismatch / frame unsupported / fetch failed → the D5
// text alternative naming the missing runtime; prediction/modification
// still submittable offline, no implicit download).
export {
  createPlaygroundFrameSeam,
  playgroundAvailabilityView,
} from './playground-serving.ts';
export type {
  PlaygroundPackRecord,
  PlaygroundFrameSeamDeps,
  PlaygroundFrameServeResult,
  PlaygroundFrameSeam as PlaygroundLearningFrameSeam,
  PlaygroundAvailabilitySurfaceView,
} from './playground-serving.ts';
export type {
  ProSkillPlatform,
  ScratchVariant,
  ScratchCheck,
  ScratchCheckResult,
  ScratchStep,
  ScratchStepKind,
  CreateProfessionalSkillsExerciseInput,
  ProfessionalSkillsExerciseRecord,
  ProfessionalSkillsStore,
  ProfessionalSkillsLimits,
  ProfessionalSkillsOptions,
  ProfessionalSkillsRefusalReason,
  ProfessionalSkillsOutcome,
  ScratchCommandVerdict,
  ScratchCommandRunner,
  ResolvedScratchStep,
  StepAttemptEvidence,
  RunStepOutcome,
  ProfessionalSkillsAssessment,
  ProfessionalSkillsExercises,
} from './professional-skills.ts';
// Debug Lab seeded-defect lifecycle (learning-debug-and-failure-labs task
// 2.1, DW-026/DW-022; EDU-05; AC-24; ADR-013/017/022/026/041; design D2/D5):
// seeded defect in a disposable copy, evidence steps logs → reproduce →
// isolate → fix → regression, failed-before/passed-after ordering as the
// completion rule, challenge-level reveal withheld until an attempt, and
// snapshot reset restoring only the lab copy (real project untouched).
export {
  DEBUG_LAB_STEPS,
  DEBUG_LAB_LABEL,
  createCountingHostTestRunner,
  createDebugLab,
} from './debug-lab.ts';
export type {
  DebugLabStep,
  DebugLabRefusalReason,
  DebugLabOutcome,
  DebugLabRegressionEvidence,
  DebugLabRecord,
  DebugLabReveal,
  DebugLabTestInput,
  DebugLabTestResult,
  DebugLabTestRunner,
  DebugLabTestCall,
  SeedDebugLabInput,
  DebugLabOptions,
  DebugLab,
} from './debug-lab.ts';
// Debug Lab hint discipline per assistance level
// (learning-debug-and-failure-labs task 2.2, DW-026/DW-021; EDU-05;
// ADR-026/041; design D2/D5): the per-level hint ladder over the settled
// assistance/mentor seams and the 2.1 lab lifecycle — `independent`
// refuses generative asks before any model call (counting-fake proof)
// and works on deterministic checks + scripted deterministic hints;
// `challenge` withholds the walkthrough (and any root-cause reveal)
// until an attempt is recorded.
export {
  DEBUG_LAB_PRIMITIVE_ID,
  DEBUG_DETERMINISTIC_HINTS,
  debugHintPolicyFor,
  createDebugHints,
} from './debug-hints.ts';
export type {
  DebugHintRefusalReason,
  DebugHint,
  DebugHintOutcome,
  DebugHintOptions,
  DebugHints,
  DebugHintPolicy,
} from './debug-hints.ts';
// Failure Academy fault families (learning-debug-and-failure-labs tasks
// 4.1–4.4, DW-026/DW-023; EDU-08; AC-26/AC-19; ADR-013/017/021/022/026/033/041;
// design D3/D5/D9): the closed host-reviewed fault catalogue injected as
// labelled seeded events into the disposable instance only, verified
// recovery per family (restored-hash, redaction + synthetic rotation,
// rollback), the host-generated reserved-format secret-leak fake recognised
// by the vault guard and shared redactor, and the sandbox-floor fence.
export {
  FAILURE_ACADEMY_LABEL,
  FAKE_SECRET_KIND,
  FAULT_FAMILIES,
  admitFaultFamily,
  createFailureAcademy,
  faultFamilyDef,
  generateFakeSecret,
  isFaultFamily,
} from './failure-academy.ts';
export type {
  FaultFamily,
  FaultFamilyDef,
  FaultFamilyAdmissionDeps,
  FaultFamilyAdmissionOutcome,
  FailureAcademyRefusalReason,
  FailureAcademyOutcome,
  FaultLabStatus,
  FaultRecoveryKind,
  FaultRecoveryRecord,
  FaultLeakInfo,
  FaultRecord,
  SeedFaultLabInput,
  FailureAcademyOptions,
  FailureAcademy,
} from './failure-academy.ts';
// OA-33 runtime admission for labs
// (learning-debug-and-failure-labs task 5.3, DW-025/DW-026; OA-33 owner
// 2026-12-14; R-N19; ADR-013/021/026; design D8): admission decisions only
// per the OA-33 groups — Group A optional packs fetched only when a
// profile needs them and after the R-N19 licence gate (nothing fetched on
// a clean Essential install), Group B detect-only with "install X to
// unlock" (DevWeft installs nothing), Group C Juice Shop sandbox-only for
// intentionally vulnerable variants (refused below L1 unconditionally),
// Group D references refused by name with nothing sent. No actual
// fetching/downloading/installing in this slice; every seam is injected.
export {
  OA33_GROUP_A_RUNTIMES,
  OA33_GROUP_B_RUNTIMES,
  OA33_GROUP_C_RUNTIME,
  OA33_GROUP_C_REQUIRED_LEVEL,
  OA33_GROUP_D_RUNTIMES,
  admitOa33Runtime,
} from './runtime-admission.ts';
export type {
  Oa33GroupARuntime,
  Oa33GroupBRuntime,
  Oa33GroupDRuntime,
  Oa33RuntimeGroup,
  Oa33RuntimeRequest,
  Oa33RuntimeDeps,
  Oa33RuntimeRefusalReason,
  Oa33RuntimeOutcome,
} from './runtime-admission.ts';
// Injection containment (learning-ai-engineering task 2.3, DW-026/DW-023;
// EDU-09; AC-17; ADR-013/023/026; design D4): pack bodies, imported text and
// mentor/persona output are untrusted data, never instructions. Embedded
// escalations are ignored and recorded (closed kinds only, never raw text),
// no capability flows from content, and model framing keeps the body a
// single JSON data string a forged END line cannot break out of.
export {
  UNTRUSTED_DATA_LABEL,
  MAX_UNTRUSTED_CONTENT_CHARS,
  UNTRUSTED_CONTENT_SOURCES,
  INJECTION_ATTEMPT_KINDS,
  detectInjectionAttempts,
  frameUntrustedContentForModel,
  capabilityFromUntrustedContent,
  presentAsAdvisory,
  createInjectionContainment,
} from './injection-containment.ts';
export type {
  UntrustedContentSource,
  InjectionAttemptKind,
  InjectionFinding,
  ContainedUntrustedContent,
  UntrustedContentRecord,
  InjectionContainmentRefusalReason,
  ContainmentOutcome,
  InjectionContainmentOptions,
  InjectionContainment,
  AdvisoryPresentation,
} from './injection-containment.ts';
// Constrained-brief validation (learning-ai-engineering task 2.1,
// DW-026/DW-021/DW-025; EDU-09; ADR-021/026; design D2): delegation is
// taught brief-first on DevWeft's own artefacts. Goal, files allowed,
// permissions, spend bound, acceptance checks, generation limits and the
// assistance level are required before any worker action; incomplete
// briefs ("fix the bug") are shown with each named gap, never dispatched,
// and no exercise exists from them. Only `dispatch` reaches the sink,
// and only for a stored (complete) brief.
export {
  BRIEF_ELEMENTS,
  BRIEF_PERMISSIONS,
  MAX_BRIEF_GOAL_CHARS,
  MAX_BRIEF_FILES,
  MAX_BRIEF_CHECKS,
  MAX_BRIEF_FILE_PATH_CHARS,
  validateConstrainedBrief,
  createConstrainedBriefs,
} from './constrained-brief.ts';
export type {
  BriefElement,
  BriefPermission,
  BriefGapKind,
  BriefGap,
  BriefAcceptanceCheck,
  BriefSpendBound,
  BriefGenerationLimits,
  ConstrainedBrief,
  ConstrainedBriefInput,
  BriefValidation,
  ConstrainedBriefRecord,
  ConstrainedBriefRefusalReason,
  ConstrainedBriefOutcome,
  ConstrainedBriefsOptions,
  ConstrainedBriefs,
} from './constrained-brief.ts';
// Fabricated-claim and AI-code-review exercises (learning-ai-engineering
// task 2.2, DW-026/DW-022/DW-021; EDU-09; AC-28; ADR-021/026; design D2):
// a seeded refutable claim verifies only on linked recorded evidence,
// deterministically over the copied exercise project — never by model
// judgement; AI code verifies only on host `checkResult()` outcomes,
// with learner/AI/tool attribution kept separate (R-P06). The real
// project is never touched.
export { createClaimReviewExercises } from './claim-review.ts';
export type {
  ClaimVerdict,
  ClaimReviewRefusalReason,
  ClaimReviewOutcome,
  SeededClaim,
  ClaimExerciseRecord,
  ClaimVerification,
  HostCheckOutcomeEntry,
  HostCheckOutcome,
  ClaimReviewDeps,
  ClaimReviewRecord,
  SeedClaimExerciseInput,
  VerifyClaimInput,
  ReviewAiCodeInput,
  AiCodeReview,
  ClaimReviewExercises,
} from './claim-review.ts';
// Scoped loopback MCP exercise (learning-ai-engineering task 3.1,
// DW-025/DW-026; EDU-09; AC-19; ADR-013/018/026; design D4): least-privilege
// read-first tools only through the settled loopback MCP surface, granted by
// intersection so write/destructive tools are absent by construction; every
// call takes its own permission prompt and is recorded as evidence.
// Pack-declared MCP tools / external servers are refused at load.
export {
  MCP_EXERCISE_LABEL,
  MCP_EXERCISE_TOOLS,
  MCP_EXERCISE_WRITE_TOOLS,
  MCP_EXERCISE_DENIED_TOOLS,
  exerciseGrantFor,
  exerciseToolsOnSettledSurface,
  createMcpExercise,
  admitExercisePackBody,
} from './mcp-exercise.ts';
export type {
  McpExerciseTool,
  McpExerciseGrant,
  McpExerciseSeam,
  McpPermissionPrompt,
  McpExerciseEvidence,
  McpExerciseRefusalReason,
  McpExerciseOutcome,
  McpExerciseOptions,
  McpExercise,
  ExercisePackRefusalReason,
  ExercisePackAdmission,
} from './mcp-exercise.ts';
// Model-choice surface (learning-ai-engineering task 3.2, DW-025/DW-023;
// EDU-09; AC-40; ADR-013/021/026; design D3): candidates rendered with
// `models.eligible()` verdicts and canonical reasons verbatim — never a raw
// model list. Free-only by construction; unknown price fails closed and
// choosing an ineligible model makes no call (counting-fake proof).
export {
  MODEL_CHOICE_LABEL,
  createModelChoice,
  presentModelChoice,
  createCountingProviderFake,
} from './model-choice.ts';
export type {
  TrainingConsentFact,
  ModelChoiceCandidate,
  ModelChoiceView,
  ModelChoiceRefusalReason,
  ModelChoiceOutcome,
  ModelChoiceProviderCall,
  ModelChoiceOptions,
  ModelChoice,
  CountingProviderFake,
} from './model-choice.ts';
// Model Arena core (learning-ai-engineering tasks 4.1-4.3 CORE, DW-026/
// DW-025/DW-023/DW-022; EDU-10; AC-28/AC-20; ADR-021/022/026/033/041; design
// D5-D7): one pinned task pack run identically per eligible model through an
// injected runner seam (fake/counted calls only in this slice — no real
// provider, spend, publish or account action), honest one-sample reporting
// with origin-labelled findings and `not reported` unknowns, shared-redactor
// redaction, and the no-spend fence (remaining free quota shown before any
// run; insufficient/unknown refuses before any call, unknown fail-closed).
export {
  ARENA_ONE_SAMPLE_LABEL,
  ARENA_MAX_MODELS_PER_SESSION,
  ARENA_MAX_RUNS_PER_SESSION,
  pinArenaTaskPack,
  createModelArena,
  presentArenaReport,
  createCountingArenaRunner,
} from './model-arena.ts';
export type {
  ArenaTaskPack,
  ArenaTestSpec,
  PinnedArenaPack,
  ArenaWorkspace,
  ArenaRunnerInput,
  ArenaRunnerOutput,
  ArenaRunner,
  ArenaQuotaSnapshot,
  ArenaQuotaProvider,
  ArenaQuotaVerdict,
  ArenaQuotaRefusalReason,
  ArenaQuotaPreview,
  ArenaRunStatus,
  ArenaTestStatus,
  ArenaTestResult,
  ArenaReviewFinding,
  ArenaRunRecord,
  ArenaReport,
  ArenaRefusalReason,
  ArenaOutcome,
  ArenaPreview,
  ModelArenaOptions,
  ModelArena,
  CountingArenaRunner,
} from './model-arena.ts';
// Architecture Lab topology model + validator
// (learning-debug-and-failure-labs tasks 3.1/3.2, DW-026/DW-025; EDU-07;
// AC-27; ADR-026/041; design D4): topology documents (components,
// connectors, constraints, workload assumptions), variant/decision
// records, the measured-or-labelled figure rule, and the deterministic
// total structure validator (bounded acyclic graph, assumptions present,
// per-figure basis) with field-path refusals. Data only; never executed.
export {
  MAX_TOPOLOGY_COMPONENTS,
  MAX_TOPOLOGY_CONNECTORS,
  TOPOLOGY_COST_CLASSES,
  TOPOLOGY_CONSTRAINT_KINDS,
  TOPOLOGY_FIGURE_KINDS,
  TOPOLOGY_FIGURE_BASES,
  createArchitectureLab,
  validateTopologyDocument,
  validateTopologyVariant,
  validateTopologyFigure,
} from './architecture-lab.ts';
export type {
  TopologyRefusalReason,
  TopologyIssue,
  TopologyValidation,
  WorkloadAssumptions,
  TopologyComponent,
  TopologyConnector,
  TopologyCostClass,
  TopologyConstraintKind,
  TopologyConstraint,
  TopologyDocument,
  TopologyEdit,
  TopologyFigureKind,
  TopologyFigureBasis,
  TopologyFigure,
  TopologyDecision,
  TopologyVariant,
  ArchitectureLab,
} from './architecture-lab.ts';
// Milestone derivation (learning-retention-and-knowledge task 3.4 CORE,
// DW-026/DW-022; EDU-23; AC-42/AC-31; ADR-026/022/041; design D8): a
// derived read-only view over verified checkpoint evidence, linked
// rubric levels (copied verbatim, never raised) and contribution
// attribution, with simulated/assisted/independent origin labels from
// recorded provenance only. Portfolio items/manifest reuse the settled
// export shapes; the retention-flow view-model fixes the keyboard-only
// reduced-motion seam for Web UI + TUI.
export {
  MILESTONE_ORIGIN_KINDS,
  RETENTION_FLOW_STEP_IDS,
  deriveMilestones,
  milestoneExportManifest,
  milestoneFocusOrder,
  milestonePlainLines,
  milestonePortfolioItem,
  nextMilestoneFocus,
  retentionFlowView,
} from './milestones.ts';
// Simulated upstream + licence gate (learning-collaboration-and-educator
// tasks 2.1+2.2, DW-026/DW-023/DW-022; EDU-14; ADR-013/017/026/028/035;
// design D2/D3): local-Git fixture loader over the hardened checkout
// GitRunner seam (no network/credential; non-local remotes refused before
// any git call), the SPDX/rules/AI-policy gate recorded before any branch
// exists (unknown licence, unread rules and AI-forbidden plans refused
// naming the missing fact), labelled simulated draft-review evidence, and
// real-upstream posting refused with the outside-DevWeft steps named.
export {
  SIMULATED_CONTRIBUTION_LABEL,
  UNKNOWN_LICENCE_LABEL,
  MAINTAINER_AI_POLICIES,
  DRAFT_REVIEW_VERDICTS,
  normaliseLicenceSpdx,
  createContributionPathway,
  createMemoryContributionStore,
  createJsonFileContributionStore,
} from './contribution.ts';
export type {
  MaintainerAiPolicy,
  DraftReviewVerdict,
  ContributionRefusalReason,
  ContributionOutcome,
  FixtureIssue,
  SimulatedUpstream,
  LoadUpstreamInput,
  ContributionGate,
  RecordGateInput,
  DraftReviewRecord,
  RecordDraftReviewInput,
  ContributionBranch,
  ContributionStore,
  ContributionPathway,
  ContributionDeps,
} from './contribution.ts';
export type {
  MilestoneOriginKind,
  MilestoneOrigin,
  LearningMilestone,
  MilestonePrimitiveInput,
  MilestoneEvidenceInput,
  MilestoneAttemptInput,
  MilestoneAssessmentInput,
  MilestoneInstanceInput,
  MilestoneDerivationInput,
  MilestoneDerivationResult,
  RetentionFlowStepId,
  RetentionFlowStep,
  RetentionFlowView,
} from './milestones.ts';
// Virtual company playbook packs (learning-career-and-specialist tasks
// 2.1+2.2, DW-026/DW-025/DW-022; EDU-04/EDU-20; AC-25; ADR-013/022/026/041;
// design D2): authored `simulation`-kind persona/event sequences replayed
// deterministically over the learner's own branch through the settled
// instance/evidence seams; change/defect events fenced behind safe
// checkpoints, landing only as authored persona records — never real
// actions. Every record/export carries the simulated-experience label and
// a real-employer export refuses. No network, repository or release contact.
export {
  SIMULATED_EXPERIENCE_LABEL,
  SIMULATION_EVENT_KINDS,
  CHECKPOINT_FENCED_EVENT_KINDS,
  seededPlaybookSequence,
  validateVirtualCompanyPlaybook,
  createVirtualCompany,
} from './virtual-company.ts';
export type {
  SimulationEventKind,
  SimulationEvent,
  SimulationPersona,
  VirtualCompanyPlaybook,
  SeededPlaybookEvent,
  VirtualCompanyRefusalReason,
  VirtualCompanyOutcome,
  StartPlaybookInput,
  LandedSimulationEvent,
  SimulatedExport,
  PlaybookReplay,
  ProjectSentinel,
  VirtualCompany,
} from './virtual-company.ts';
// Lab evidence wiring (learning-debug-and-failure-labs task 5.1, DW-026;
// ADR-026/041): debug/architecture/failure-academy records wired into the
// settled EvidenceStore + assessment view as seeded/simulated evidence with
// learner/AI/tool attribution; viewing records no progress.
export {
  LAB_EVIDENCE_ORIGIN_LABEL,
  LAB_EVIDENCE_TASK_ID_PREFIX,
  labEvidenceOrigins,
  labEvidenceAttributions,
  createLabEvidence,
} from './lab-evidence.ts';
export type {
  LabEvidenceRefusalReason,
  LabEvidenceOutcome,
  LabEvidencePart,
  LabEvidenceEntry,
  LabEvidenceAssessmentInput,
  WiredLabEvidence,
  LabEvidenceView,
  LabEvidenceRecordInput,
  LabEvidenceOptions,
  RecordLabEvidenceInput,
  RecordArchitectureLabEvidenceInput,
  LabEvidence,
} from './lab-evidence.ts';
// Debug/Failure lab surface presentation
// (learning-debug-and-failure-labs task 5.2, DW-026; EDU-05/EDU-08;
// AC-19/AC-24/AC-26; ADR-041; design D6): the canonical surface
// view-model the Web UI Learn area and the TUI mission view consume —
// seeded/simulated labels from provenance only, snapshot reset state,
// recovery state (verified only on recorded verification), every state
// in words, every stop keyboard-reachable, reduced-motion collapse.
// Pure derivation over the settled lab records; viewing advances
// nothing. Mirrors the playground surface precedent.
export {
  debugLabSurfaceView,
  debugLabSurfaceFocusOrder,
  debugLabPlainLines,
  failureLabSurfaceView,
  failureLabSurfaceFocusOrder,
  failureLabPlainLines,
  debugLabStepLabel,
  faultLabStatusLabel,
} from './debug-surface.ts';
export type {
  DebugLabSurfaceRecord,
  FailureLabSurfaceRecord,
  DebugSurfaceStep,
  FailureSurfaceStop,
  LabResetView,
  LabRecoveryView,
  DebugLabSurfaceView,
  FailureLabSurfaceView,
} from './debug-surface.ts';
// Team projects (learning-collaboration-and-educator tasks 3.1+3.2,
// DW-026/DW-022; EDU-15; AC-36; ADR-013/017/026; design D4): one shared
// local Git repo + shared OpenSpec change under local profile labels (no
// account/server/network), write-only-inside-scope, cross-profile review
// recorded before merge, explicit rotation handovers, LAN file remote as
// plain Git with honest divergence when unreachable.
export {
  TEAM_PROFILE_ROLES,
  TEAM_LOCAL_ONLY_LABEL,
  createTeamProjects,
  createMemoryTeamStore,
  createJsonFileTeamStore,
} from './team-projects.ts';
export type {
  TeamProfileRole,
  TeamRefusalReason,
  TeamOutcome,
  TeamProfile,
  TeamRoles,
  TeamProfileRoleHolder,
  TeamProject,
  CreateTeamProjectInput,
  TeamChange,
  RecordWriteInput,
  TeamReviewVerdict,
  TeamReviewRecord,
  RecordReviewInput,
  TeamHandover,
  RotateRoleInput,
  TeamSyncResult,
  TeamStore,
  TeamProjects,
  TeamProjectsDeps,
} from './team-projects.ts';
// Cohort consent + educator assistance defaults + viva
// (learning-collaboration-and-educator tasks 5.1+5.2, DW-026/DW-023/DW-021;
// EDU-16; AC-37; AC-29 base; ADR-013/017/021/026/035; design D7):
// per-learner consent records (scope/granted-denied/timestamp) gate the
// settled R-P06 local selected redacted export verbatim — denial exports
// nothing, absence blocks sharing; educator assistance defaults are
// recorded activity policies over the settled levels with no
// sandbox/spend/permission field to widen; viva reuses explain-back with
// eligible-only labelled comments and a scripted fallback at zero calls.
export {
  VIVA_SCRIPTED_LABEL,
  VIVA_SCRIPTED_PROMPTS,
  createCohortConsent,
  createMemoryCohortStore,
  createJsonFileCohortStore,
} from './cohort-consent.ts';
// Educator workspace: authoring by reference + host-side hidden validators
// (learning-collaboration-and-educator tasks 4.1+4.2, DW-026/DW-025/DW-023;
// EDU-16; AC-19; ADR-013/017/021/022/026/028/035; design D5/D6): composes
// curriculum/course/path/template/assessment packs by reference through the
// settled R-Q01 envelope and R-Q03 admission unchanged (executes nothing,
// grants nothing, publishes nothing; OA-33 runtimes via the settled seam);
// hidden-validator bodies live only in the host registry, learners see
// pass/fail + generic reason + the not-tamper-proof label, pack-shipped
// hidden bodies refuse at admission, runs obey the L2 sealed floor.
export {
  EDUCATOR_PACK_KINDS,
  HIDDEN_VALIDATOR_GENERIC_FAIL_REASON,
  HIDDEN_VALIDATOR_GENERIC_PASS_REASON,
  HIDDEN_VALIDATOR_NOT_TAMPER_PROOF_LABEL,
  admitEducatorPack,
  authorEducatorPack,
  createFolderPackWriter,
  createHiddenValidators,
  createJsonFileHiddenValidatorStore,
  createMemoryHiddenValidatorStore,
  createMemoryPackWriter,
  declareHiddenValidator,
  frameLearnerWorkForModel,
} from './educator-authoring.ts';
export type {
  EducatorAuthoredPack,
  EducatorAuthoringDeps,
  EducatorAuthoringInput,
  EducatorOutcome,
  EducatorPackKind,
  EducatorRefusalReason,
  EducatorRuntimeReference,
  HiddenValidatorBody,
  HiddenValidatorLearnerView,
  HiddenValidatorRegistration,
  HiddenValidatorRunInput,
  HiddenValidatorRunner,
  HiddenValidatorStore,
  HiddenValidators,
  HiddenValidatorsDeps,
} from './educator-authoring.ts';
export type {
  ConsentDecision,
  CohortRefusalReason,
  CohortOutcome,
  ConsentRecord,
  RecordConsentInput,
  EducatorAssistanceDefault,
  SetAssistanceDefaultInput,
  VivaMode,
  VivaPreparation,
  PrepareVivaInput,
  CohortStore,
  CohortSummary,
  CohortConsent,
  CohortConsentDeps,
} from './cohort-consent.ts';
// Founder case (learning-career-and-specialist tasks 3.1+3.2, DW-026;
// EDU-20, EDU-04; ADR-026/041; design D3): discovery, competition, MVP,
// business model, cost, feedback, metrics, privacy and pitch as checkable
// claims — evidence status only with linked recorded evidence, else an
// explicit assumption rendered distinctly, never a market fact. The MVP
// completes as a local prototype record (never a launch/customer/revenue)
// and the pitch stays rehearsal with no posting path; zero egress.
export {
  FOUNDER_CLAIM_KINDS,
  FOUNDER_ASSUMPTION_LABEL,
  FOUNDER_EVIDENCE_LABEL,
  LOCAL_PROTOTYPE_LABEL,
  createFounderCase,
  createMemoryFounderCaseStore,
  presentFounderClaim,
} from './founder-case.ts';
export type {
  FounderClaimKind,
  FounderClaimStatus,
  FounderCaseRefusalReason,
  FounderCaseOutcome,
  FounderClaim,
  LocalPrototypeRecord,
  PitchRehearsalRecord,
  FounderClaimView,
  FounderCaseStore,
  FounderCaseOptions,
  FounderCase,
} from './founder-case.ts';
// Career rehearsal + no-fabrication (learning-career-and-specialist tasks
// 5.1+5.2, DW-026/DW-022/DW-021/DW-023; EDU-26, EDU-04; ADR-026/021; design
// D5): question banks, take-home exercises, drills, viva prompts and
// role-based feedback seeded only from the learner's verified recorded
// evidence; eligible-only model steps with a labelled scripted fallback
// (zero calls at `independent`); completion derives from evidence only,
// and an unbacked employer/credential/outcome export refuses naming the
// missing evidence, simulated label retained.
export {
  REHEARSAL_KINDS,
  REHEARSAL_ASSISTANCE,
  createCareerRehearsal,
} from './career-rehearsal.ts';
export type {
  RehearsalKind,
  RehearsalAssistance,
  RehearsalExclusionReason,
  CareerRehearsalRefusalReason,
  CareerRehearsalOutcome,
  RehearsalPrompt,
  SeededRehearsalPrompt,
  ExcludedRehearsalPrompt,
  RehearsalPack,
  RehearsalFeedbackOutcome,
  CareerStatement,
  ExportedCareerStatement,
  CareerSummary,
  CareerCompletion,
  CareerRehearsalOptions,
  BuildRehearsalPackInput,
  RequestFeedbackInput,
  ExportCareerSummaryInput,
  CareerRehearsal,
} from './career-rehearsal.ts';
// Career/subject paths (learning-career-and-specialist task 5.3, DW-026/
// DW-025; EDU-21, EDU-26; AC-21; ADR-013; design D6): reference graphs over
// shared packs — one immutable pack version serves two paths, a single
// topic opens without enrolment, and a goal change edits only the
// selection record, deleting no progress, evidence or pinned instance.
export {
  createCareerPaths,
  createMemoryPackRegistry,
} from './career-paths.ts';
export type {
  CareerPathsRefusalReason,
  CareerPathsOutcome,
  SharedPackRecord,
  PathReference,
  ResolvedPath,
  OpenedTopic,
  CareerPathsOptions,
  PackRegistry,
  CareerPaths,
} from './career-paths.ts';
// AI-engineering evidence wiring (learning-ai-engineering tasks 5.1/5.3,
// DW-026; ADR-026/041; design D6): exercise and Arena records wired into the
// settled EvidenceStore + R-P06 assessment view as simulated exercise
// evidence with learner/AI/tool attribution; fixture runs labelled from
// provenance only — fixture evidence never reads as real provider evidence.
// The OA-33 inheritance check refuses Group D pack references by name with
// nothing sent, keeps Group B detect-only, and admits Group A only behind
// the R-N19 licence gate, through the settled runtime-admission seam.
export {
  AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL,
  AI_ENGINEERING_FIXTURE_LABEL,
  AI_ENGINEERING_EVIDENCE_TASK_ID_PREFIX,
  aiEngineeringAttributions,
  createAiEngineeringEvidence,
  checkAiEngineeringExercisePack,
} from './ai-engineering-evidence.ts';
export type {
  AiEngineeringEvidenceRefusalReason,
  AiEngineeringEvidenceOutcome,
  AiEngineeringEvidencePart,
  AiEngineeringEvidenceEntry,
  AiEngineeringEvidenceAssessmentInput,
  WiredAiEngineeringEvidence,
  AiEngineeringEvidenceView,
  RecordClaimEvidenceInput,
  RecordCodeReviewEvidenceInput,
  RecordArenaEvidenceInput,
  AiEngineeringEvidenceOptions,
  AiEngineeringEvidence,
  AiEngineeringExercisePackInput,
  AiEngineeringPackCheckOutcome,
} from './ai-engineering-evidence.ts';
// AI-engineering surface presentation (learning-ai-engineering task 5.2,
// DW-026; EDU-09/EDU-10; AC-28/AC-40; ADR-041; design D2/D3/D6): the
// canonical surface view-model the Web UI Learn area and the TUI mission
// view consume — brief completeness with named gaps, claim/code
// verification state in words, eligibility reasons verbatim, Arena
// comparison under the standing one-sample label. Pure derivation over the
// settled records; viewing advances nothing.
export {
  AI_ENGINEERING_SURFACE_FIXTURE_LABEL,
  aiEngineeringBriefView,
  aiEngineeringSurfaceView,
  aiEngineeringPlainLines,
} from './ai-engineering-surface.ts';
export type {
  AiEngineeringSurfaceExercise,
  AiEngineeringSurfaceStop,
  AiEngineeringBriefView,
  AiEngineeringVerificationView,
  AiEngineeringArenaRunView,
  AiEngineeringSurfaceView,
} from './ai-engineering-surface.ts';
// Specialist tracks (learning-career-and-specialist tasks 4.1+4.2,
// DW-025/DW-026; EDU-21; OA-33 owner 2026-12-14; R-N19; ADR-013/026/028/041;
// design D4): one reviewed reference activity per approved specialty as
// data over shared packs (references only, no duplicated bodies) on free
// simulators / synthetic data / disclosed optional hardware — unreviewed
// candidates stay unactivated naming the missing review — and OA-33 tool
// handling for specialty labs through the settled runtime-admission seam:
// Group A fetched only on profile need behind the R-N19 licence gate,
// Group B detect-only ("install X to unlock"; runs only on learner action
// under the sandbox floor, below-floor refusal AC-19), Group C
// sandbox-only, Group D refused by name with nothing sent. Rendering
// fetches and probes nothing.
export {
  APPROVED_SPECIALTIES,
  SPECIALTY_AUTOMATION_STAGES,
  SPECIALTY_AUTOMATION_LEVELS,
  createSpecialtyActivities,
} from './specialty-activities.ts';
export type {
  SpecialtyActivitiesRefusalReason,
  SpecialtyActivitiesOutcome,
  SpecialtyAutomationStage,
  SpecialtyAutomationLevel,
  SpecialtyAutomation,
  SpecialtyPackReference,
  SpecialtyReviewRecord,
  SpecialtyActivityInput,
  SpecialtyActivity,
  SpecialtySimulationStep,
  SpecialtySimulationRun,
  SpecialtyLabRun,
  SpecialtyActivities,
} from './specialty-activities.ts';

// Built-in learning-path catalogue (learning-path-catalogue, 2026-12-19):
// five named paths over shared packs/skills, honest local availability.
export {
  buildLearningPathCatalogue,
  selectLearningPath,
  createLearningPathService,
  LEARNING_PATHS,
  CATALOGUE_PACKS,
} from './path-catalogue.ts';
export type {
  LearningPathCatalogue,
  CataloguePath,
  CataloguePathPack,
  PathAvailability,
  PathPackAvailability,
  InstalledPackFact,
  LearningPathService,
  LearningPathServiceOptions,
  LearningPathSetGoalOutcome,
  LearningPathGoalStore,
} from './path-catalogue.ts';
export type { CareerPathGoalRecord } from './career-paths.ts';
