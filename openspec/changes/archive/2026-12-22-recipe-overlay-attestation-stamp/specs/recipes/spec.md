## ADDED Requirements

### Requirement: Recipe overlay entries carry the attestation stamp

When `recipe apply --confirm-overlay` writes an overlay entry for a provider registered with a base URL, it SHALL stamp the entry with that provider's current origin and update the provider row's stamp, as the overlay write route does, so the candidates join never drops it as stale.

#### Scenario: Registered provider

- **WHEN** provider `ollama` is registered at `http://127.0.0.1:11434/v1` and a recipe overlay entry for it is confirmed
- **THEN** the entry's `attestedOrigin` is `http://127.0.0.1:11434` and the provider row carries the same stamp
