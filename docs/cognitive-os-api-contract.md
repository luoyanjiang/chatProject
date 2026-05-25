# Cognitive OS API Contract

This contract is generated in code by `server/apiContract.ts` and exposed at:

`GET /api/contracts/cognitive-os`

Published schema/example handoff artifacts are indexed at:

`docs/contracts/production-contract-artifacts.json`

Core endpoint groups:

- `resources`: channels, messages, ideas, normalized resource table reads and mutable resource writes.
- `commands`: workflow-safe mutations for Idea, project approval, handoff, work orders, channel invitations, AI role additions, learning sync, learning impact, knowledge-platform callbacks, and project-management status callbacks.
- `external-scanner`: independent scanner webhook and source reads.
- `agent-runtime`: deterministic AI runtime tasks.
- `identity`: channel context and scoped admin approval tokens.
- `connectors`: Plane validation and connector job execution.
- `post-launch-review`: analysis model, SQL metric model, review session, and knowledge intake bundle.

The snapshot API remains a compatibility boundary for the current frontend, but new integrations should prefer resource and command endpoints.

Current backend-owned hard boundaries:

- `PATCH /api/workspaces/:workspaceId/resources/:tableName/:resourceId` updates native mutable tables such as `channels`, `channel_members`, `channel_messages`, `ideas`, `actions`, outbox rows, worker runs and `agent_runtime_runs`. Generated read models such as `project_initiation_packages` reject direct writes.
- `GET /api/workspaces/:workspaceId/resources/agent_traces` returns the generated `AgentTrace` read model derived from `AgentRuntimeRun` and channel AI roles. It is read-only and explains tool calls, approval policy, risk level and next handoff action.
- `POST /api/workspaces/:workspaceId/channels/:channelId/invitations` creates a pending human channel invitation, appends an IM action-card message and writes an audit event.
- `POST /api/workspaces/:workspaceId/channels/:channelId/messages` creates an auditable channel IM message, writes `ChannelMessage` and `AuditEvent`, and persists the mutation receipt through the normalized resource boundary. Request body is `{ actorId, content, kind?, replyToMessageId?, sharedPost? }`; when `replyToMessageId` is provided, the target must exist in the same channel and the created message stores reply author and content-preview context. When `sharedPost` is provided, the message is stored as `kind=shared_post` with structured title, URL and optional source label.
- `GET /api/workspaces/:workspaceId/channels/:channelId/daily-diffs` and `POST /api/workspaces/:workspaceId/channels/:channelId/daily-diffs` read and create channel Daily Diff facts backed by the mutable `cognitive_diffs` resource table.
- `POST /api/workspaces/:workspaceId/channels/:channelId/ai-roles` adds a channel AI role, appends an IM action-card message, writes an audit event, and persists the normalized resource mutation batch.
- `POST /api/workspaces/:workspaceId/channels/:channelId/invitations/:memberId/decision` accepts or rejects a pending invitation and persists the membership state change.
- `POST /api/workspaces/:workspaceId/agent-runtime/run` now returns and persists an `AgentRuntimeRun` with task kind, actor, scope refs, output refs, audit event id, risk level and approval status. `idea_research` runs include `research-playbook:*` in `inputRefs`, `outputSummary`, and `researchArtifacts`; worker-materialized Research Playbook task runs use the same artifact contract.
- `POST /api/workspaces/:workspaceId/governance-approvals/:outboxItemId/decision` closes human approval outbox rows and persists the affected target resources, including channel member governance changes, `ActionItem` approval/rejection state, knowledge interaction review state, related Signals and audit events.
- `POST /api/workspaces/:workspaceId/commands/approved-action-idea-promotion` turns an approved Daily Diff action into a traceable `IdeaRecord`, completes the source `ActionItem`, creates a candidate knowledge packet and writes the `cognitive_diff.idea_created` audit event.
- `POST /api/workspaces/:workspaceId/commands/validation-experiment-action-queue` turns a Validation Lab experiment card into a traceable `ActionItem`, preserving `origin.sourceRefs` and persisting the action plus audit event through resource mutation batches.
- `POST /api/workspaces/:workspaceId/commands/research-playbook-task-action-queue` turns a Research Playbook task into a traceable `ActionItem`, preserving `researchTaskId`, `playbookId`, `skillId` and `origin.sourceRefs`; it also queues an `agent_run` workflow outbox item so backend workers can materialize an `AgentRuntimeRun` with structured `researchArtifacts`, complete the source action and write `research_playbook_task.action_completed`. Duplicate requests return `idempotentReplay` and replay the original resource mutation receipt/outbox item instead of writing duplicates.
- `POST /api/workspaces/:workspaceId/commands/agent-research-artifact-acceptance` accepts one worker-materialized `AgentRuntimeResearchArtifact` into the target Idea only when its research quality scorecard is `ready_for_human_review`. The backend validates `{ ideaId, runId, artifact, actor? }`, upserts the updated `IdeaRecord` and `agent_research_artifact.accepted` audit event through a normalized resource mutation batch, and returns `idempotentReplay` for repeat accepts of the same artifact. If the scorecard needs more evidence or counter-evidence, the command returns `agent_research_artifact.acceptance_blocked`, persists the blocked audit event, and does not write `ev-agent-artifact-*` evidence.
- `POST /api/workspaces/:workspaceId/commands/idea-owner-assignment` assigns a human member from the Idea source channel as Owner, advances raw/enriched Ideas into `Researching`, enforces channel-admin approval and persists the `idea.owner_assigned` audit event.
- `POST /api/workspaces/:workspaceId/commands/learning-impact` applies a post-launch review back into the opportunity lifecycle by updating Idea status, Opportunity review state, review-derived Signals and an append-only audit event.
- `POST /api/workspaces/:workspaceId/commands/review-knowledge-intake-sync` turns the post-launch review knowledge intake bundle into an outgoing `KnowledgeInteractionRecord` and a `knowledge_sync` outbox row for the external knowledge platform.
- `POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback` receives knowledge platform callbacks such as ontology conflicts, knowledge gaps, similar cases and reusable patterns. It writes a `KnowledgeInteractionRecord`, generates permission-scoped Signals, links the Opportunity when provided, queues human approval for conflict callbacks, verifies optional HMAC signatures, and returns `idempotentReplay` for duplicate callback ids.
- `POST /api/workspaces/:workspaceId/commands/project-management-status-callback` receives Plane/Jira/Feishu-style project status callbacks. It verifies optional HMAC signatures, updates the matching connector job receipt, external project/document ids, production work order statuses, handoff sent state, Idea production state and audit event, and returns `idempotentReplay` for duplicate callback ids.
- The project handoff UI can trigger the same status callback contract after a connector job succeeds, which gives local preview and backend deployments the same route into production work-order updates and the review loop.
- `GET /api/workspaces/:workspaceId/worker-operations` returns the backend worker operating slice plus a computed `overview`: cycles, outbox items, connector jobs, agent runs, concrete resource mutation audit trails, validation experiment action status summary, Research Playbook task action status summary, audit events, production work orders, project status callback health, project-level review readiness, document sync rate, waiting/overdue callback counts, next actions, blocked/failed project status signals, and 24-hour overdue callback signals for accepted external projects that have not reported status.
- `GET /api/workspaces/:workspaceId/metrics` returns Prometheus text metrics from the same worker operations read model. Current gauges/counters cover worker health, outbox status counts, due retries, dead letters, stale worker count, active leases, approval queue depth, connector job counts by target/status, failure signals and enterprise authorization denials.
- `GET /api/workspaces/:workspaceId/post-launch-reviews/:ideaId` builds the post-launch review bundle from resourceized connector jobs, production work orders, project package status and learning entries, so status callbacks immediately affect production analysis and review readiness.
- `GET /api/workspaces/:workspaceId/operations/innovation` returns the innovation operations slice: Signal, Opportunity, knowledge interaction and AgentTrace summary plus failure signals with owner role, affected object, retryability and severity.

Frontend orchestration rule: when a backend-mode channel IM message contains `@AI`, the app first calls the channel message command, then calls `POST /api/workspaces/:workspaceId/agent-runtime/run` with `kind=discussion_intervention`. This keeps human discussion capture append-only while making AI intervention auditable as a separate runtime fact.

External scanner deployment rule: the scanner runs as a separate service. It pulls `external_scanner_jobs` and `external_information_sources` from the backend resource API, posts normalized packets to `POST /api/external-scanner/webhooks/results`, and the backend marks the corresponding scanner job `accepted` or `failed` while storing the `ExternalInformationScanRun`.

Enterprise resource write rule: normalized resource writes and resource mutation batches are not a low-level bypass. When enterprise RBAC is configured, `PATCH|POST|PUT|DELETE /api/workspaces/:workspaceId/resources/:tableName/:resourceId?` and `POST /api/workspaces/:workspaceId/resource-mutations/run-batch` both map each affected resource to the same authorization gate before writes, idempotent replays or receipt reads. Batch steps are checked one by one, so a caller must have permission for every protected target in the batch. `role_bindings` is a governed resource and requires `rbac.manage`; once written, persisted role bindings are loaded by subsequent enterprise authorization decisions together with bootstrap bindings.

Enterprise resource read rule: in enterprise mode, `GET /api/workspaces/:workspaceId/resources/:tableName/:resourceId?` also goes through the authorization gate for protected resources. Reads map to `channel.read`, `idea.read`, `project_package.read`, `knowledge.query`, `scanner.*`, `connector.*`, `audit.read` or `rbac.manage` depending on table semantics, and allowed/denied decisions are written to `audit_events`. Channel-scoped resource tables (`channels`, `channel_members`, `channel_messages`, `channel_knowledge_packets`, `cognitive_diffs`) support row-level filtering for list reads and row-derived channel authorization for detail reads. `ideas` filter by `sourceChannelId`; `signals` and `opportunities` filter by any visible `channelIds`; `project_initiation_packages` inherit read context from their source Idea. Sensitive operations tables such as audit, outbox, worker and RBAC remain whole-table authorization checks.

Agent worker deployment rule: Agent workers also run outside the frontend and outside the request/response path. The backend queues `agent_run` work through `workflow_outbox_items`; workers read the referenced Idea, Research Playbook, knowledge/ontology context and `ExternalInformationScanRun` summaries, then append an `AgentRuntimeRun`. `idea_research` worker results must include `researchArtifacts` with `findings`, `evidenceRefs`, `riskSignals`, `nextActions` and `confidence`. The UI may show local mock runs in development, but production acceptance must come from this append-only callback/resource boundary.

Research artifact acceptance rule: `AgentRuntimeResearchArtifact` is not automatically trusted. Cognitive OS runs `buildResearchArtifactQualityScorecard`; only `ready_for_human_review` artifacts can be accepted into Idea evidence through `POST /api/workspaces/:workspaceId/commands/agent-research-artifact-acceptance`. Artifacts that need more evidence or counter-evidence create remediation actions and stay out of the project package traceability until a human accepts an improved artifact.

Important normalized resources:

| Resource | Aggregate | Write model | Notes |
| --- | --- | --- | --- |
| `signals` | `Signal` | command controlled | External scanner, knowledge callbacks and learning impact create opportunity signals with permission scope. |
| `cognitive_diffs` | `CognitiveDiff` | command controlled | Channel Daily Diff facts with theme change, evidence count, confidence and recommended action. |
| `actions` | `ActionItem` | approval required | Queue items include optional `origin` metadata so validation experiments, Research Playbook tasks and review actions remain traceable to source refs. Research task actions create agent runtime outbox work and close to `Completed` after worker success. |
| `role_bindings` | `EnterpriseRoleBinding` | approval required | Enterprise RBAC bindings for user, group, service account and AI principals; writes require `rbac.manage`, are loaded by the runtime authorization gate for later requests, and are mirrored into the typed Postgres `role_bindings` table. |
| `opportunities` | `Opportunity` | approval required | Aggregates signals, ontology refs, hypotheses and knowledge interactions before Idea/project conversion. |
| `project_initiation_packages` | `ProjectInitiationPackage` | approval required | Generated from Idea and opportunity traceability; direct writes are rejected unless through command/resource mutation. |
| `agent_runtime_runs` | `AgentRuntimeRun` | append-only audit | Durable AI runtime facts, including worker-materialized Research Playbook task runs and optional `researchArtifacts` with findings, evidence refs, risk signals, next actions and confidence. |
| `agent_traces` | `AgentTrace` | read model | Generated projection for AI role, tools, approval policy and handoff. |

`IdeaResearchDossier` includes an optional `researchPlaybook` snapshot containing the recommended playbook id, skill snapshots, output sections, evaluation criteria and source refs. This makes the research method auditable without requiring the backend to execute arbitrary external skill code.
| `workflow_outbox_items` | `WorkflowOutboxItem` | outbox worker | All external side effects are queued, retried and dead-lettered here. |

Current implementation status:

- The generated API contract is built by [apiContract.ts](../apps/cognitive-os/server/apiContract.ts) and uses capability contracts from [backendResources.ts](../apps/cognitive-os/src/domain/backendResources.ts).
- `approved-action-idea-promotion`, `validation-experiment-action-queue`, `research-playbook-task-action-queue`, `agent-research-artifact-acceptance`, `idea-owner-assignment`, `learning-impact`, `review-knowledge-intake-sync`, `knowledge-platform-callback`, `project-management-status-callback`, `agent_traces`, and `operations/innovation` are backed by service tests in [backendService.test.ts](../apps/cognitive-os/server/backendService.test.ts).
- Knowledge platform conflicts can block project submission through `knowledgeConflictRefs`; the Package view displays the concrete conflict ids.
- Approved or rejected knowledge conflict callbacks close their human approval outbox item, update the `KnowledgeInteractionRecord`, triage or dismiss the generated risk Signal, and remove resolved conflicts from project package quality gates.
