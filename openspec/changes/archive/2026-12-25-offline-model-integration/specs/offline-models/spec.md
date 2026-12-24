# Spec: Offline Model Integration

## Purpose
Allow students to use free cloud providers (OpenCode, OmniRoute, DSH, free AI APIs) when local models (like Ollama) are too heavy for their hardware, while still keeping their workflow zero-cost and safe.

## ADDED Requirements

### Requirement: Prefer local models when available

The system SHALL prioritize local models (Ollama) if available.

#### Scenario: Local model is used first

- **WHEN** a local model (Ollama) is available
- **THEN** the system uses it

### Requirement: Fallback to free remote providers

When local models are not available or the machine's hardware is too weak, the system SHALL seamlessly fall back to approved free remote providers (e.g. OpenCode, OmniRoute, free-tier endpoints).

#### Scenario: Fallback when local is unavailable

- **WHEN** no local model is available or hardware is too weak
- **THEN** the system falls back to an approved free remote provider

### Requirement: Free-only spend policy

All requests SHALL still obey the `free-only` spend policy and never make paid calls.

#### Scenario: No paid calls are made

- **WHEN** any request is made
- **THEN** no paid call is made