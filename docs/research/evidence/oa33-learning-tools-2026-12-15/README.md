# OA-33 learning tools: licence, version and default network/telemetry verification

Date filed: 2026-12-15. Task: R-N19 (`8f0f18f0`). Decision basis: OA-33 in
[OWNER-ACTIONS](../../../operations/OWNER-ACTIONS.md) (owner decision 2026-12-14).
Licence gate basis: [ADR-028](../../../decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md)
allowlist — MIT, Apache-2.0, BSD, ISC, MPL-2.0 pass; SPDX `OR` passes when one option
is allowed, `AND` needs every part allowed; unknown/`WITH`/malformed fail; exceptions
are owner-recorded only in `docs/licensing/EXCEPTIONS.json` (not edited here).

Method: primary sources only — each project's LICENSE/COPYING file as fetched from its
canonical repository, GitHub release pages/API for the current stable tag and date, the
official QEMU download index for QEMU (which publishes no GitHub releases), and
`npm view <pkg> license dependencies` / PyPI metadata for Group A transitive checks.
Nothing was installed. "No telemetry seen" means no telemetry, analytics or phone-home
behaviour was found in the primary README/docs/metadata reviewed; no runtime traffic
capture was performed.

## Results

| Tool | OA-33 group / register status | SPDX licence (as seen) | Current stable (date) | Default network / telemetry behaviour | Primary sources |
|---|---|---|---|---|---|
| Pyodide | A — approved (OA-33), optional pack | `MPL-2.0` ([LICENSE](https://raw.githubusercontent.com/pyodide/pyodide/main/LICENSE)) | 314.0.8 (2026-11-13) ([release](https://github.com/pyodide/pyodide/releases/tag/314.0.8)) | None seen. The documented hosted example loads `pyodide.js` from a CDN ([quickstart](https://pyodide.org/en/stable/usage/quickstart.html)); self-hosting the release needs no runtime network. `micropip` fetches Python packages from PyPI only when a lesson installs packages. | [LICENSE](https://raw.githubusercontent.com/pyodide/pyodide/main/LICENSE), [README](https://github.com/pyodide/pyodide/blob/main/README.md), [quickstart](https://pyodide.org/en/stable/usage/quickstart.html) |
| Blockly | A — approved (OA-33), optional pack | `Apache-2.0` ([LICENSE](https://github.com/raspberrypifoundation/blockly/blob/develop/LICENSE)) | 13.5.1 (2026-12-07) ([release](https://github.com/RaspberryPiFoundation/blockly/releases/tag/blockly-v13.5.1)) | None seen. Browser library; any network use is the integrator's choice (CDN vs bundled npm build). No phone-home documented in README/LICENSE. | [LICENSE](https://github.com/raspberrypifoundation/blockly/blob/develop/LICENSE), [README](https://github.com/google/blockly/blob/develop/README.md) |
| JupyterLite | A — approved (OA-33), optional pack | `BSD-3-Clause` ([LICENSE](https://github.com/jupyterlite/jupyterlite/blob/main/LICENSE)) | 0.8.8 (2026-12-04) ([release](https://github.com/jupyterlite/jupyterlite/releases/tag/v0.8.8); [PyPI 0.8.8](https://pypi.org/project/jupyterlite/0.8.8/)) | None seen. Runs entirely in the browser as a static site with kernels (Pyodide/Xeus) in a Web Worker; no application server and no phone-home documented ([README](https://github.com/jupyterlite/jupyterlite/blob/main/README.md)). What a deployment fetches depends on the build chosen. | [LICENSE](https://github.com/jupyterlite/jupyterlite/blob/main/LICENSE), [README](https://github.com/jupyterlite/jupyterlite/blob/main/README.md), PyPI `jupyterlite==0.8.8` |
| QEMU | B — detect-only (OA-33) | `GPL-2.0` — the [COPYING](https://github.com/qemu/qemu/blob/master/COPYING) file is the GPLv2 text; GitHub's classifier reports `NOASSERTION` because the tree mixes licences per file | 11.1.4 (2026-12-01), latest stable tarball in the [download index](https://download.qemu.org/); 11.1.0 (2026-08-11) was the latest feature (`.0`) release | No telemetry/phone-home found in the primary README/docs reviewed. Networking is guest emulation configured by the user, not vendor telemetry. Detect-only: never installed or bundled by DevWeft, so no gate exception is needed unless that changes. | [COPYING](https://github.com/qemu/qemu/blob/master/COPYING), [download index](https://download.qemu.org/), [README](https://github.com/qemu/qemu/blob/master/README.rst) |
| containerlab | B — detect-only (OA-33) | `BSD-3-Clause` ([LICENSE](https://github.com/srl-labs/containerlab/blob/main/LICENSE), © Nokia; canonical repo `srl-labs/containerlab`) | v0.83.0 (2026-11-07) ([release](https://github.com/srl-labs/containerlab/releases/tag/v0.83.0)) | By design it pulls container images from registries at lab runtime when they are not present locally, and the documented install fetches a script/binary ([install](https://containerlab.dev/install/)). No product phone-home seen in README/install docs; "telemetry" in the README is a lab use case, not vendor collection. | [LICENSE](https://github.com/srl-labs/containerlab/blob/main/LICENSE), [install](https://containerlab.dev/install/) |
| Mininet | B — detect-only (OA-33) | `BSD-3-Clause` ([LICENSE](https://github.com/mininet/mininet/blob/master/LICENSE)) | 2.3.0 (2021-02-11) ([release](https://github.com/mininet/mininet/releases/tag/2.3.0)); note the repo README mainline identifies as `2.3.1b4`, a pre-release suffix, so 2.3.0 is the latest stable release tag | None seen. Local network emulation on one machine; the download page offers a VM image but the tool itself makes no vendor calls in the docs reviewed. | [LICENSE](https://github.com/mininet/mininet/blob/master/LICENSE), [README](https://github.com/mininet/mininet/blob/master/README.md), [download](https://mininet.org/download/) |
| Renode | B — detect-only (OA-33) | `MIT` — LICENSE body states the MIT terms and that bundled libraries carry their own licences ([LICENSE](https://github.com/renode/renode/blob/master/LICENSE)); GitHub's classifier reports `NOASSERTION` due to the preamble/per-library terms | v1.17.1 (2026-11-23) ([release](https://github.com/renode/renode/releases/tag/v1.17.1)) | Simulator itself is local. The documented `renode-run` helper downloads Renode builds/demos when used ([README](https://raw.githubusercontent.com/renode/renode/master/README.md)). No telemetry found in the primary README/docs reviewed. | [LICENSE](https://github.com/renode/renode/blob/master/LICENSE), [README](https://raw.githubusercontent.com/renode/renode/master/README.md) |
| Godot | B — detect-only (OA-33) | `MIT` ([LICENSE.txt](https://github.com/godotengine/godot/blob/master/LICENSE.txt)) | 4.8-stable (2026-12-10) ([release](https://github.com/godotengine/godot/releases/tag/4.8-stable)) | None seen. No built-in analytics or phone-home documented in the primary README/FAQ reviewed; any crash reporting would be a third-party integration the user adds. | [LICENSE.txt](https://github.com/godotengine/godot/blob/master/LICENSE.txt), [README](https://github.com/godotengine/godot/blob/master/README.md) |
| OpenTofu | B — detect-only (OA-33) | `MPL-2.0` ([LICENSE](https://github.com/opentofu/opentofu/blob/main/LICENSE)) | v1.13.11 (2026-11-30) ([release](https://github.com/opentofu/opentofu/releases/tag/v1.13.11)) | Tracing is disabled by default and local-only; no telemetry data is sent unless the user explicitly configures OpenTelemetry export ([tracing docs](https://opentofu.org/docs/v1.13/internals/tracing/)). Provider/module downloads happen only when the user runs `tofu init`/apply against chosen registries. | [LICENSE](https://github.com/opentofu/opentofu/blob/main/LICENSE), [tracing](https://opentofu.org/docs/v1.13/internals/tracing/) |
| OWASP Juice Shop | C — sandbox-only (OA-33) | `MIT` ([LICENSE](https://github.com/juice-shop/juice-shop/blob/master/LICENSE); `license` field `MIT` in [package.json](https://raw.githubusercontent.com/juice-shop/juice-shop/master/package.json), which is also marked `private`) | v20.5.0 (2026-11-28) ([release](https://github.com/juice-shop/juice-shop/releases/tag/v20.5.0)) | Runs as a local server by design and is intentionally vulnerable — hence sandbox-only, security labs only, inside the sandbox floor. No vendor telemetry claim reviewed in README/package metadata. | [LICENSE](https://github.com/juice-shop/juice-shop/blob/master/LICENSE), [package.json](https://raw.githubusercontent.com/juice-shop/juice-shop/master/package.json) |
| Sandpack hosted bundler | D — rejected (OA-33) | Not verified — refused, so no licence was claimed or checked | — | Hosted bundler refused under OA-33 D because learner code would be sent to a third party. | [OWNER-ACTIONS OA-33](../../../operations/OWNER-ACTIONS.md) |
| Killercoda | D — rejected (OA-33) | Not verified — refused, so no licence was claimed or checked | — | Hosted service refused under OA-33 D. | [OWNER-ACTIONS OA-33](../../../operations/OWNER-ACTIONS.md) |
| Wokwi | D — rejected (OA-33) | Not verified — refused, so no licence was claimed or checked | — | Hosted service refused under OA-33 D. | [OWNER-ACTIONS OA-33](../../../operations/OWNER-ACTIONS.md) |

## Group A transitive licence risks (ADR-028)

Checked with `npm view <pkg> license dependencies` (registry metadata, nothing installed)
and PyPI metadata for JupyterLite. Top-level results: `pyodide` 314.0.8 = `MPL-2.0`,
`blockly` 13.5.1 = `Apache-2.0`, `@jupyterlite/server` 0.8.8 = `BSD-3-Clause`,
PyPI `jupyterlite` 0.8.8 = BSD 3-Clause. All three top-level licences are on the
ADR-028 allowlist.

First-level transitive spot-checks, all on the allowlist:

- Pyodide npm: `ws` = MIT, `@types/emscripten` = MIT (no dependencies). No risk seen
  at npm level.
- Blockly npm: no runtime dependencies returned by `npm view`. No risk seen.
- JupyterLite npm (`@jupyterlite/server` → `@jupyterlite/apputils` → …): sampled
  `@jupyterlite/*`, `@jupyterlab/apputils|services|statedb|nbformat|coreutils|observables|translation|settingregistry`
  and `@lumino/coreutils|signaling|application` = `BSD-3-Clause`; `mock-socket` = MIT;
  `@types/emscripten` = MIT. No non-allowlist licence seen in the sample.
- JupyterLite PyPI: core requirement is `jupyterlite-core>=0.8.8`; the heavier
  dependencies (`jupyterlab`, `notebook`, `jupyter-server`, …) sit behind optional
  extras (`all`, `lab`, `contents`, …), so the pack build must choose extras explicitly
  and gate the resolved tree.

Not exhaustively audited here: the full licence inventory inside the Pyodide WASM
distribution (CPython and bundled packages such as NumPy/pandas carry their own
licences), the complete JupyterLab dependency tree, and Juice Shop's full npm tree.
Those must be enumerated and gated when each pack is actually built; this research
verifies the top-level licences and the sampled first-level transitives only.

## Gate exceptions the owner would need

None for the OA-33 groups as decided:

- Group A top-level and sampled first-level transitive licences are all allowlisted
  (MPL-2.0, Apache-2.0, BSD-3-Clause, MIT), so no `EXCEPTIONS.json` entry is needed
  for Pyodide, Blockly or JupyterLite as verified here.
- Group B is detect-only (never installed/bundled), so QEMU's `GPL-2.0` COPYING text
  and Renode's mixed per-library terms need no exception now. If bundling either were
  ever proposed, QEMU would fail the gate and Renode would need component-level review.
- Group C Juice Shop is `MIT` at top level; no exception is needed for the licence
  itself, and sandbox-only handling is an architecture/safety constraint, not a
  licence exception.
- Any non-allowlist licence surfaced later by a full pack-build gate (see limitations)
  would need a new owner-recorded exception — that decision is not pre-empted here.

## Limitations

- Versions and release dates are as seen on the verification date; stable tags move.
  Mininet's README mainline (`2.3.1b4`) differs from its latest stable release tag
  (2.3.0) and is recorded as such.
- QEMU and Renode publish mixed-licence trees: only their top-level COPYING/LICENSE
  files were read in full. Per-file and per-library licences were not enumerated;
  GitHub's classifier reports `NOASSERTION` for both, which is recorded rather than
  overridden.
- "No telemetry seen" is bounded to the primary LICENSE/README/docs/metadata reviewed.
  Nothing was installed or run, so no runtime network behaviour was observed for any
  tool; a pack that is later shipped still needs its own egress review.
- Group D rows record the OA-33 refusal only; no licence claim is made for refused
  hosted services.
- H5P is named in the OA-33 candidate list but was assigned to no group in the owner
  decision, so it is not registered by this task.
- Registry HTML pages (npmjs.com) refused scripted fetches during link checking;
  npm facts above come from `npm view` registry metadata instead. All hyperlinks in
  the table were fetched and resolved (HTTP 200).
