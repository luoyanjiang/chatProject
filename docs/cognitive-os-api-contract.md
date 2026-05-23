# Cognitive OS API Contract

This contract is generated in code by `server/apiContract.ts` and exposed at:

`GET /api/contracts/cognitive-os`

Core endpoint groups:

- `resources`: channels, messages, ideas, normalized resource table reads and mutable resource writes.
- `commands`: workflow-safe mutations for Idea, project approval, handoff, work orders, channel invitations, AI role additions, and learning sync.
- `external-scanner`: independent scanner webhook and source reads.
- `agent-runtime`: deterministic AI runtime tasks.
- `identity`: channel context and scoped admin approval tokens.
- `connectors`: Plane validation and connector job execution.
- `post-launch-review`: analysis model, SQL metric model, review session, and knowledge intake bundle.

The snapshot API remains a compatibility boundary for the current frontend, but new integrations should prefer resource and command endpoints.

Current backend-owned hard boundaries:

- `PATCH /api/workspaces/:workspaceId/resources/:tableName/:resourceId` updates native mutable tables such as `channels`, `channel_members`, `channel_messages`, `ideas`, `actions`, outbox rows, worker runs and `agent_runtime_runs`. Generated read models such as `project_initiation_packages` reject direct writes.
- `POST /api/workspaces/:workspaceId/channels/:channelId/invitations` creates a pending human channel invitation, appends an IM action-card message and writes an audit event.
- `POST /api/workspaces/:workspaceId/channels/:channelId/ai-roles` adds a channel AI role, appends an IM action-card message, writes an audit event, and persists the normalized resource mutation batch.
- `POST /api/workspaces/:workspaceId/channels/:channelId/invitations/:memberId/decision` accepts or rejects a pending invitation and persists the membership state change.
- `POST /api/workspaces/:workspaceId/agent-runtime/run` now returns and persists an `AgentRuntimeRun` with task kind, actor, scope refs, output refs, audit event id, risk level and approval status.
