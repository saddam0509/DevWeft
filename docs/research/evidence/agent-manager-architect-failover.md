# Architect failover evidence

Verified 2026-12-09 on Agent Manager 0.50.0 and Codex CLI 0.174.0. This covers the tools used to develop DevWeft. The product's leadership requirements remain in the `architect-leadership` specification.

| Capability | Observation |
|---|---|
| Agent Manager connectivity | The Codex session is registered. MCP listed sessions and queue tasks, read the Claude pane, and delivered messages to the original Claude and OpenCode sessions. |
| Quota detection | Claude reported a five-hour quota stop and a 20:20 Asia/Dhaka reset. The manager reported the generic `errored` state. Its documented hooks expose state transitions and reasons, with no quota-specific event or reset timer. The live configuration has no lifecycle hook file. |
| Persistent ownership | Verified on Agent Manager 0.50.0: architect session `92f67aac` is the sole holder of lease `d633bdc7`. Codex's holder-only release request was refused because Codex is not the holder. The original session received a lease-only recovery message and again reported the quota limit; Claude's delivered release request hit quota again. |
| Interrupted task recovery | The M1-11 implementation claim stayed with the exhausted worker. After the continuation saved its work, the original worker returned and finished its own claim: IMPL `679edee1` is done and REVIEW `4e5c0d65` is pending/unblocked. The two sessions and their files were preserved. |
| Independent activation | Agent Manager can start or revive a session independently of a quota-limited architect. A pending task does not dispatch a worker. No configured mechanism maps a provider quota event to a backup activation. |
| Leadership transfer and handback | The holder can release its claim and the successor can then claim it. Session messages support delivery and acknowledgement. Quota exhaustion supplies no native lease expiry, automatic transfer or stale-holder override. |

## Operating implications

Agent Manager's upstream [stale-claim issue](https://github.com/wainmann/agent-manager/issues/1128) explains that even stopping a session leaves its claims held. Deleting a session releases them as a side effect and would remove the session record. Do not use deletion as a handover substitute. An errored pane, dead pane or reset time alone does not authorize takeover.

The safe supported path is cooperative release by the holder followed by an atomic claim and queue readback. Until release, the deputy may collect evidence and prepare review material. Architectural approval, dispatch and integration remain behind the existing lease. If the holder recovers while it still owns the lease, verify a positive response and read back ownership before it resumes. Existing approved workers may complete implementation under their own claims.

File reservations expire, but their documented role is advisory edit coordination. They cannot fence architectural approvals or take ownership of the existing queue claim. If both architects are unavailable, preserve finished IMPL tasks for review and leave downstream dependencies gated. Bounded session waits and delivery status report communication progress. A delivered message still needs an explicit reply to establish readiness.

The existing optional owner action OA-6 covers a lifecycle observation hook. A generic status hook can expose that a session entered `errored`, but does not provide reliable quota classification, claim transfer, or handback. Native unattended failover needs a supported way to reclaim ownership without removing the preserved session, with separate checks for backup readiness and primary recovery.

Sources: [Agent Manager 0.50.0 queues and sessions](https://github.com/wainmann/agent-manager/blob/v0.50.0/docs/usage.md#waiting-and-the-shared-task-list), [lifecycle hook payload](https://github.com/wainmann/agent-manager/blob/v0.50.0/docs/configuration.md#lifecycle-hooks), [ADR-039](../../decisions/ADR-039-DEVELOPMENT-OPERATIONS.md).
