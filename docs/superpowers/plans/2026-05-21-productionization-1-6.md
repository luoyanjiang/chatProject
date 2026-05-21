# Productionization 1-6 Plan

## Goal
Turn the current Cognitive OS prototype into a first production-ready backend slice for resource APIs, connector validation, external scanning, agent runtime, and identity governance while preserving the existing snapshot compatibility layer.

## Scope
- Backend persistence boundary: normalized repository/read model over snapshot-compatible data.
- Frontend API boundary: resource-specific client methods instead of only snapshot load/save.
- Plane connector polish: validation endpoint and actionable error payloads.
- External Scanner Service: independently runnable scan job that posts webhook results back.
- Agent Runtime: deterministic backend runtime actions for discussion, daily summary, and idea research.
- Identity and approvals: workspace user context, channel role resolution, and admin approval tokens.

## Steps
- [x] Add resource repository projection and tests.
- [x] Add backend resource endpoints and frontend resource API client tests.
- [x] Add Plane connector validation helper, backend endpoint, and tests.
- [x] Add external scanner service module and webhook integration test.
- [x] Add agent runtime module, backend endpoint, and tests.
- [x] Add identity/access module, backend routes, and tests.
- [x] Run full verification: tests, lint, build; browser smoke not required because this batch did not change rendered UI.
- [x] Commit the completed batch.

## Notes
- Keep snapshot API as the compatibility bridge for the existing UI.
- Do not introduce a heavy DB dependency yet; the repository layer should model tables/collections and can be backed by memory/file storage now, then swapped to Postgres later.
- New command-like routes should be idempotent where they create messages, scan runs, tokens, or audit events.
