# Stage 6: Comprehension Test

- **Target:** `design-under-review.md`. FeatureRange: lines 1-33. DetailedRange: N/A (the document has no implementation-plan section).
- **Reviewer:** `egm-comprehension`, dispatched directly. No document standard and no GoldfishContext were given, because this stage tests whether the document is self-contained.

## FeatureRange paraphrase (lines 1-33)

**What this proposes**
DevWeft is a tool for AI-driven development without paid subscriptions. It will detect, for each coding agent it already discovers (Claude Code, Codex, OpenCode), whether two third-party plugins are installed. The plugins are TokenEconomizer, which cuts token cost, and Elephant-Goldfish Model (EGM), which provides reviewer agents. Detection uses each agent's plugin-list CLI or, for OpenCode, a symlink in its config folder. DevWeft will also offer to install either plugin, but only after explicit confirmation. Install happens through the agent's CLI, or by creating the OpenCode symlink, using a pinned TokenEconomizer commit. After a TokenEconomizer install, DevWeft sets that plugin's tool pruning to propose-only. Codex install is not offered. Where TokenEconomizer is installed, DevWeft runs its `te status --json` command and shows real savings on the dashboard and in `devweft status`. The result is cached for 60 s and omitted on any failure. All of this is exposed through two new HTTP endpoints and two new CLI commands. Finally, the sandbox at levels "L1/L2" mounts TokenEconomizer's state folder read-write and the OpenCode plugin folder read-only when they exist.

**How the existing system works, per this document**
DevWeft already has a discovery scan that produces a `DiscoveryReport` listing agents. It has an HTTP API built by `createApiServer`, a dashboard, a `serve` command that wires modules into the API through injected "seams", a CLI with per-command help, and an execution sandbox with levels L1/L2 plus a "sealed L2" mode that drops home-covering mounts. API routes appear to be classed as "read" or "local", and some routes require a "human principal". The product decision (ADR-042) and the data shapes (`docs/architecture/UX-API-CONTRACTS.md`) already exist outside this document. I could not paraphrase what a seam, a principal or the route classes actually are; those gaps are findings below.

## DetailedRange paraphrase

N/A. The document has no implementation-plan section.

## Findings

1. **Major.** Citation: "sealed L2 still drops home-covering mounts and makes every listed path read-only" (What Changes, Sandbox bullet).
   - **What a reader cannot tell:** The same bullet says `~/.tokeneconomizer` is bound read-write at L2. But that path is under home, and sealed L2 drops home-covering mounts and makes every path read-only. So it is unclear whether TokenEconomizer still works, works read-only, or silently breaks under sealed L2.
   - **Fix:** Add one sentence per mode (L1, L2, sealed L2) giving the actual effective access to `~/.tokeneconomizer` and the plugin folder, and the expected TokenEconomizer behaviour in each.

2. **Major.** Citation: "behind a new injected seam", "the existing dashboard seam", "discovery symlink-recognition seam" (API routes and Serve wiring bullets).
   - **What a reader cannot tell:** "Seam" is a project-specific architectural term and is never defined. A reader cannot tell what interface the new seam has or what the serve wiring bullet adds.
   - **Fix:** Define "seam" once. Then list each new seam's signature in one line.

3. **Major.** Citation: "local scope + human principal", "(read)", "(local)", "gated with `requireHumanPrincipal`".
   - **What a reader cannot tell:** The access model is undefined. The document does not say what makes a route "read" or "local", what a principal is, or how a human principal is told apart from an agent. ADR-018 is cited only by number.
   - **Fix:** Add a short paragraph covering:
     - the route classes and who may call each;
     - what a human principal is and how it is established;
     - what the install endpoint returns when it rejects the caller or `confirm` is missing.

4. **Major.** Citation: "ADR-042 decides the product behaviour ("Detect and offer" + "TokenEconomizer savings" + "Sandbox")" (Why).
   - **What a reader cannot tell:** The core decision record is not linked, and the quoted decision names are not explained. The same holds for every ADR and PRD ID in Traceability and for the "OpenCode symlink exception": nothing says which rule the symlink is an exception to.
   - **Fix:** Link ADR-042 and the contracts file by path. Summarise each quoted decision in one line. State the general rule that the symlink is an exception to.

5. **Major.** Citation: "mapped to `Dashboard.tokenEconomizer`" (agentplugins bullet).
   - **What a reader cannot tell:** The document shows neither the fields of `Dashboard.tokenEconomizer` nor the `te status --json` output, so the mapping cannot be followed or checked. The same gap applies to `AgentPluginOffer` and the `plugins` entry.
   - **Fix:** Inline the three shapes and give the field-by-field mapping from `te status`.

6. **Major.** Citation: "unless a documented marker exists" / "until a documented marker exists" (What Changes; Open questions).
   - **What a reader cannot tell:** What marker this is, who documents it (EGM upstream or DevWeft), and who decides when it appears.
   - **Fix:** State exactly what is missing and what would trigger a follow-up.

7. **Major.** Citation: "from a local clone DevWeft makes at pinned commit ..." and "`~/.tokeneconomizer/bin/te` or the pinned clone".
   - **What a reader cannot tell:**
     - where the clone lives;
     - when it is created or refreshed;
     - what happens if a clone already exists at another commit;
     - which `te` wins when both locations exist;
     - which GitHub marketplace EGM is installed from.
   - **Fix:** Give the clone path, the lookup order for `te`, and the EGM marketplace identifier.

8. **Major.** Citation: "Python 3.10+" (agentplugins bullet).
   - **What a reader cannot tell:** The document lists Python 3.10+ as an effect, but it is really an unstated prerequisite. Nothing says whether it is checked before install or what the user sees if it is missing.
   - **Fix:** State the pre-install check, or its absence, and what happens when the check fails.

9. **Major.** Citation: "any change to OmniRoute/DSH/global OpenCode configuration" (Out of scope).
   - **What a reader cannot tell:** OmniRoute and DSH are not defined, so the scope boundary cannot be judged.
   - **Fix:** Expand each with a one-line definition or a link.

10. **Nit.** Citation: "per registered project × agent with TE installed". "TE" is never introduced as an abbreviation, and "registered project" is undefined. Fix: write "TokenEconomizer (TE)" on first use and define "registered project".

11. **Nit.** Citation: "Codex via `codex plugin list --json` when supported". The document does not say how support is detected. Fix: state the detection rule and the reason text that gets recorded.

12. **Nit.** Citation: "EGM review step in the roles designer, ... opening the store from the CLI". "Roles designer" and "store" are undefined. Fix: add a few words or a link for each.

13. **Nit.** Citation: "M10-01", "the spec's ordinary read-only/writable mount lists", "`openspec/specs/` ... (archived by the lead architect)". The milestone ID, the meaning of "spec" and the openspec workflow are undefined. Fix: define each in one line.

14. **Nit.** Citation: "tool pruning propose-only" / "`te config set toolprune=propose --global`". The document does not say what "propose" means in practice, or whether the consent text tells the user about the `--global` config change. Fix: define propose-only and confirm that the offer's `changes` list includes this step.

**Reviewer's closing note:** the design is readable at a high level. Its load-bearing behaviour, though, depends on ADR-042, ADR-018 and UX-API-CONTRACTS.md, which the document references but neither summarises nor links. The sealed-L2 rule appears to contradict the read-write mount (finding 1).
