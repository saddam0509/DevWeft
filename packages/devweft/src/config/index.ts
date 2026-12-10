// Config port (ADR-029): other modules import only this file. It fixes the
// module-internal layout: schema.ts declares the v1 inventory, validate.ts
// reports file/key-path errors, resolve.ts applies precedence and the
// tighten-only rule, write.ts is the only write path.

export { CONFIG_SCHEMA_ID, configSchemaDocument, KEY_SPECS, presetValues } from './schema.ts';
export type { ConfigKey, KeySpec, TrustDirection, PresetName, PresetDerivedValues } from './schema.ts';
export { validateConfigObject, validateConfigText } from './validate.ts';
export type { ConfigIssue, IssueCode } from './validate.ts';
export { Config, ConfigError, loadConfig } from './resolve.ts';
export type {
  ConfigExplain,
  ConfigSource,
  ConfigValue,
  LoadConfigOptions,
  WideningReport,
} from './resolve.ts';
export { setConfigValue, unsetConfigValue } from './write.ts';
