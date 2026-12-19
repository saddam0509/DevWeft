# Packs and install profiles

## What a pack is

A pack is a versioned bundle of content (a course, a skill set, or a tooling kit) that DevWeft can install into your local store. Each pack has a manifest (`pack.json`), an entry file, and a digest that identifies its exact contents.

## Installing a pack

1. Point DevWeft at a pack folder.
2. DevWeft checks the manifest, scans for secrets and executables, and computes a digest.
3. You approve the install. DevWeft stages the files under the managed packs root and records the installation.

A pack that is quarantined cannot be installed until the quarantine record is cleared.

## Removing a pack

1. Disable the pack first (active packs cannot be removed).
2. Run the remove plan. It lists blockers such as references from other packs.
3. After approval, DevWeft deletes the managed copy, removes the installation record, and reclaims disk space.

## Install profiles

An install profile is a named set of packs. Applying a profile adds the packs that are missing and removes the packs that are no longer listed, while keeping the ones already present.

The apply step shows a plan with four groups:

- To add
- To keep
- Missing
- To remove

Review the plan, then approve. If apply fails, nothing is recorded as applied and the error is shown.

## Trust

Packs declare the capabilities they need. Reading and rendering pack content never runs pack code and needs no sandbox level. Code execution, when present, runs at the sandbox level declared by the pack.

## Disk space

Install and profile apply check free disk space before staging. If space is short, the operation is refused with the required and available bytes.