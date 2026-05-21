# Cognitive OS API Contract

This contract is generated in code by `server/apiContract.ts` and exposed at:

`GET /api/contracts/cognitive-os`

Core endpoint groups:

- `resources`: channels, messages, ideas, resource tables, worker operations.
- `commands`: workflow-safe mutations for Idea, project approval, handoff, work orders, and learning sync.
- `external-scanner`: independent scanner webhook and source reads.
- `agent-runtime`: deterministic AI runtime tasks.
- `identity`: channel context and scoped admin approval tokens.
- `connectors`: Plane validation and connector job execution.
- `post-launch-review`: analysis model, SQL metric model, review session, and knowledge intake bundle.

The snapshot API remains a compatibility boundary for the current frontend, but new integrations should prefer resource and command endpoints.
