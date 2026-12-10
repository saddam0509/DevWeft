// Release SBOM (ADR-028; living `third-party-transparency` spec): a
// CycloneDX 1.6 JSON bill of materials generated from the bundled component
// tree (the same tree the notices file renders), with no timestamp and no
// random serial number, so the same tree yields identical bytes. Node
// standard library only; zero dependencies; no network. `release.ts`
// re-exports these functions so existing callers keep working.

import { writeFileSync } from 'node:fs';

export interface SbomComponentInput {
  name: string;
  version: string;
  license: string;
}

export interface SbomComponent {
  name: string;
  version: string;
  license: string;
}

export interface SbomRootComponent {
  name: string;
  version: string;
}

const SIMPLE_SPDX = /^[A-Za-z0-9.+-]+$/;

function purlName(name: string): string {
  return name.startsWith('@') ? `%40${name.slice(1)}` : name;
}

/** Render the CycloneDX SBOM for `components` under `rootComponent`, deterministically. */
export function renderSbom(components: SbomComponentInput[], rootComponent: SbomRootComponent): string {
  const sorted = [...components].sort((a, b) => `${a.name}@${a.version}`.localeCompare(`${b.name}@${b.version}`));
  const sbom = {
    bomFormat: 'CycloneDX',
    specVersion: '1.6',
    metadata: {
      component: {
        type: 'application',
        name: rootComponent.name,
        version: rootComponent.version,
      },
    },
    components: sorted.map((c) => ({
      type: 'library',
      name: c.name,
      version: c.version,
      licenses: [{ license: SIMPLE_SPDX.test(c.license) ? { id: c.license } : { expression: c.license } }],
      purl: `pkg:npm/${purlName(c.name)}@${c.version}`,
    })),
  };
  return `${JSON.stringify(sbom, null, 2)}\n`;
}

/** Parse a CycloneDX SBOM's component list into `{ name, version, license }`. */
export function parseSbom(text: string): SbomComponent[] {
  const sbom = JSON.parse(text) as {
    components?: Array<{ name?: string; version?: string; licenses?: Array<{ license?: { id?: string; expression?: string } }> }>;
  };
  return (sbom.components ?? []).map((c) => ({
    name: c.name ?? '',
    version: c.version ?? '',
    license: c.licenses?.[0]?.license?.id ?? c.licenses?.[0]?.license?.expression ?? '',
  }));
}

/** Write the SBOM for `components` to `path` (the published release artefact). */
export function writeSbomFile(path: string, components: SbomComponentInput[], rootComponent: SbomRootComponent): void {
  writeFileSync(path, renderSbom(components, rootComponent));
}
