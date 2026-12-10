// Specialist integrations port (DW-025; ADR-034, ADR-024, ADR-017, ADR-021,
// ADR-033; M7-04). Other modules import only this file (ADR-029): a
// specialist adapter is a Kind 2 process plugin declaring a `specialist`
// manifest block, matched to a task's declared capability tags, started
// only through plugin intake approval + digest re-verification, exposed
// only to that task's leased worker, and removed when the lease ends.
export { SpecialistError, createSpecialistActivator } from './activate.ts';
export type {
  ActiveSpecialist,
  SpecialistActivator,
  SpecialistActivatorOptions,
  SpecialistActivation,
  SpecialistErrorCode,
  SpecialistToolDescriptor,
} from './activate.ts';
