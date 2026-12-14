## ADDED Requirements

### Requirement: Integration merges the task branch into ai/integration
Integrating a `reviewed` task SHALL merge its task branch into `ai/integration` in the project's source repository with `--no-ff`, creating `ai/integration` from the project's target branch when it does not exist, and SHALL never write to the target or a protected branch. (PRD DW-014, DW-022; ADR-022, ADR-028)

#### Scenario: Clean merge integrates the task
- **WHEN** the architect integrates a `reviewed` task whose branch merges cleanly
- **THEN** `ai/integration` contains the task commit via a merge commit, the target branch ref is unchanged, and the task status becomes `integrated`

#### Scenario: Missing ai/integration is created from the target branch
- **WHEN** the first task is integrated and `ai/integration` does not exist
- **THEN** `ai/integration` is created from the target branch tip and then receives the `--no-ff` merge commit

### Requirement: Integration records the merge commit
A clean integration SHALL record the merge commit SHA in the task's events (`integration-recorded` naming the target branch and task branch) and the status becomes `integrated` only with that record. (PRD DW-022; ADR-017)

#### Scenario: Merge SHA is in the event stream
- **WHEN** an integration completes cleanly
- **THEN** an `integration-recorded` event names the full merge commit SHA, `ai/integration` and the task branch

### Requirement: Conflicting integration changes nothing
A conflicting integration SHALL leave `ai/integration` and the task unchanged: status stays `reviewed`, an event names the conflicting paths, and no automatic resolution is attempted. (PRD DW-014; ADR-028)

#### Scenario: Conflict refuses and names paths
- **WHEN** the task branch conflicts with `ai/integration`
- **THEN** the task stays `reviewed`, `ai/integration` is unchanged, and the refusal names each conflicting path

### Requirement: Integration never touches the user's working tree
Integration SHALL use git plumbing so the checked-out branch and working tree are never modified; a dirty working tree on `ai/integration` SHALL refuse with a clear message and change nothing. (PRD DW-014; ADR-022, ADR-028)

#### Scenario: Dirty ai/integration working tree refuses
- **WHEN** the source repository has uncommitted changes on `ai/integration`
- **THEN** integration is refused, the working tree and every ref are unchanged, and the task stays `reviewed`

### Requirement: Integration reads the task tip from its checkout
The task tip SHALL be fetched from the task's per-task checkout — never resolved from the source repository's own task ref, which may sit at the branch base while the work commit lives only in the checkout. `merged` SHALL be reported only when `ai/integration` contains that fetched tip. (PRD DW-014, DW-022; ADR-022)

#### Scenario: Stale source ref still integrates the checkout work
- **WHEN** the source repo's task ref points at the base but the checkout holds a new work commit
- **THEN** `ai/integration` gains a merge whose second parent is that work commit, the merge SHA differs from the old tip, and the source task ref is unchanged

#### Scenario: Missing checkout refuses
- **WHEN** the task checkout is missing or invalid
- **THEN** integration is refused, `ai/integration` is unchanged, and the task stays `reviewed`

### Requirement: Checked-out ai/integration refuses integration
Whenever `ai/integration` is checked out in any worktree — main tree or a linked worktree, clean or dirty — integration SHALL refuse with a message telling the user to switch that worktree to another branch first, changing nothing. (PRD DW-014; ADR-028)

#### Scenario: Clean checked-out ai/integration refuses
- **WHEN** `ai/integration` is checked out with a clean tree
- **THEN** integration is refused, every ref and file is unchanged, and the task stays `reviewed`

#### Scenario: Linked worktree on ai/integration refuses
- **WHEN** a linked worktree has `ai/integration` checked out while the main tree is elsewhere
- **THEN** integration is refused and the linked worktree's files are unchanged
