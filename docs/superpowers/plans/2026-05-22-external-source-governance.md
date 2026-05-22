# External Source Governance

## Goal

Let channel admins maintain external information sources and queue scan jobs from the channel daily-insight surface, while keeping the actual crawling/scanning workload in the independent External Scanner Service.

## Tasks

- [x] Add a domain module for channel-scoped external source creation and scanner job queueing.
- [x] Cover source creation, audit trail, and job idempotency with focused tests.
- [x] Wire channel daily insight UI to show configured sources and action buttons.
- [x] Persist new sources/jobs in the app state and expose them to the operations view.
- [x] Run targeted tests, full tests, lint, build, and browser smoke.
- [x] Commit the completed changes.
