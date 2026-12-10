// Provider catalogue port (ADR-021): three-layer catalogue supplying the
// Candidate data `eligible()` acts on. Other modules import only this file.
export {
  SNAPSHOT_FILENAME,
  DEFAULT_REFRESH_DESTINATION,
  LAST_REFRESH_META_KEY,
  parseSnapshotText,
  loadSnapshotFile,
  replaceSnapshotFromFile,
  overlayRowsFromReviewed,
  replaceOverlayFromFile,
  reloadCatalogueFromFiles,
  catalogueCandidates,
  catalogueStatus,
  catalogueDoctorCheck,
  readCatalogueRefreshEnabled,
  refreshCatalogue,
} from './catalogue.ts';
export type {
  LiveListing,
  SnapshotLoadResult,
  SnapshotFetch,
  RefreshCatalogueOptions,
  RefreshResult,
  CatalogueStatus,
} from './catalogue.ts';
