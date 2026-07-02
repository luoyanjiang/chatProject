# Project Management P2 Closure Implementation Plan

## Goal

Complete P2 by turning the P1 project lifecycle and Agent queue into governed operations that PMO can hand off, audit, and replay without flattening every project detail into the main work area.

## Scope

1. Governed action packets
   - Convert lifecycle attention items and project management Agent queue items into deduped action packets.
   - Preserve target surface, source refs, human approval policy, risk level, and idempotency key.
   - Prefer project channels, committee review, external delivery sync, and OntoCore learning handoff as explicit targets.

2. Operational export snapshot
   - Build a compact export-ready snapshot from lifecycle projection, Agent queue, and action packets.
   - Include stage counts, attention count, Agent task count, approval count, high-risk action count, source refs, and redaction notes.
   - Avoid raw credentials, raw LLM output, or broad project content dumps.

3. Workbench P2 handoff surface
   - Add a compact P2 section to the project management overview.
   - Show only action summary, top controlled action packets, and export/audit metadata.
   - Keep the main work area spacious and avoid tables in this section.

## Verification

1. Add failing domain tests for action packet generation and operational export.
2. Add failing UI test for the P2 handoff surface.
3. Implement domain modules, UI wiring, and CSS.
4. Run targeted tests, full test suite, build, and lint before committing.
