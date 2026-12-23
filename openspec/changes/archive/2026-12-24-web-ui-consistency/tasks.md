## 1. Page headers
- [x] 1.1 One `.page-title` rule (size, weight, brand gradient, forced-colours fallback); tab-page subtitle rule
- [x] 1.2 Tasks, Overview (loading, failure, hero) and Reviews loading headings use `.page-title`
- [x] 1.3 Header spacing rule; Tasks and Learn ledes; Setup duplicate heading and eyebrow removed

## 2. Sections and cards
- [x] 2.1 `.section-title` accent bar; one size for panel headings
- [x] 2.2 Settings card on `.ov-entry` outside the Overview rail; vault entries; framed task/project tables; uppercase table headers

## 3. Buttons and colours
- [x] 3.1 Setup, project detail, device, security, provider-registry buttons on the `btn` family; Save key normal width
- [x] 3.2 Hard-coded banner/chip/button colours replaced with tokens

## 4. Task Activity
- [x] 4.1 Conversation card, log max-height `min(60vh, 560px)`, primary Send

## 5. Verification
- [x] 5.1 Test: every page header uses `.page-title`; one title rule; btn family; conversation height
- [x] 5.2 typecheck, web tests, web build, `openspec validate --all --strict`
