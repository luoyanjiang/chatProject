# Slack Parity Sandbox Design

## Purpose

`apps/slack-parity-sandbox` is an isolated reference app copied from `/Users/luowd/Documents/slacksrc`. It preserves the crawled Slack-style interaction package so SignalHub can compare, test, and migrate Slack-specific behaviors without destabilizing the existing `apps/cognitive-os` prototype.

The sandbox is not the SignalHub production UI. It is a working reference surface for interaction parity.

## Boundary

SignalHub remains the product-owned system for communication records, draft workspaces, source references, review state, handoff intent, receipts, callbacks, and learning proposals.

The sandbox must not become canonical state for:

- OntoCore objects such as reviewed signals, opportunities, decisions, durable memory, ontology, or action permissions.
- DeliveryHub or external project-system execution truth.
- SignalHub normalized resources, audit events, resource mutation receipts, or backend APIs.

## Source Package

The copied package is a Next.js app:

- Source: `/Users/luowd/Documents/slacksrc`
- Repo copy: `apps/slack-parity-sandbox`
- Main entry: `apps/slack-parity-sandbox/src/app/page.tsx`
- Main component: `apps/slack-parity-sandbox/src/components/slack/SlackApp.tsx`
- Types: `apps/slack-parity-sandbox/src/types/slack.ts`

The package also contains root-level `app/`, `components/`, `lib/`, and `types/` copies that mirror the `src/` tree. The Next alias in `tsconfig.json` points `@/*` to `./src/*`, so `src/` is the active app tree.

## Run Commands

Run from `apps/slack-parity-sandbox`:

```bash
npm ci
npm run dev
npm run typecheck
npm run lint
npm run build
```

The copied package requires Node `>=24`. The current verified local runtime is Node `v24.14.1`.

## Verified Baseline

The copied sandbox baseline was verified with:

```bash
npm ci
npm run typecheck
npm run lint
npm run build
```

Observed result:

- Dependency install succeeded.
- TypeScript passed.
- ESLint passed.
- Next production build passed for `/`.
- `npm ci` reported 10 dependency audit vulnerabilities from the copied package. They are recorded as sandbox dependency risk and were not fixed in this baseline commit to avoid changing the reference package.

## Interaction Surfaces To Mine

The sandbox includes these Slack-style surfaces:

- Workspace rail, top rail, channel sidebar, channel header, drilldown menus, and right-side detail panel.
- Message feed, reactions, local message sending, composer formatting toolbar, slash command menu, emoji picker, mention picker, shortcut picker, audio/video clip recorder, and screen-source picker.
- Canvas page, full-screen canvas, cover editing, share menu, more menu, comments panel, text selection toolbar, block insertion, editable blocks, checklist blocks, workflow blocks, canvas-link blocks, and table blocks.
- Lists page with item editing, completion state, search, and row controls.
- Workflow Builder page with trigger picker, trigger detail modals, action picker, app/category browser, message step editor, form step editor, question editor, interactive button editor, variables menu, discard layers, and publish review.
- Huddle launcher, invite target selection, screen-share picker, huddle benefits view, and preview modal.
- Search overlay and notification banner.

## Integration Strategy

Future integration should migrate behavior in slices instead of importing the sandbox as production code:

1. **Workflow Builder**
   Map Slack trigger and step selection into SignalHub workflow templates, command preview, action queue, and audit-backed receipts.

2. **Canvas**
   Reuse interaction patterns such as full-screen mode, share/comment/more menus, block insertion, and inline selection toolbar. Keep the existing SignalHub Canvas and table engine as the production data model.

3. **Lists**
   Reuse Slack list ergonomics for search, row controls, field configuration, and workflow-to-list actions. Keep existing SignalHub Lists state and advanced field/table behavior.

4. **Composer**
   Reuse toolbar density, slash menu grouping, emoji/mention/shortcut panels, clip panels, and send behavior. Keep SignalHub command registry, message persistence, and AI/context behavior.

5. **Huddles And Clips**
   Reuse launch, target picking, screen-share picking, and recorder panels. Keep actual audio/video transport outside SignalHub unless a dedicated service is introduced.

6. **Shell And Right Panel**
   Use Slack navigation density and panel patterns as references. Do not replace SignalHub’s opportunity lifecycle, governance, inbox, search, and admin surfaces.

## Acceptance Criteria For Sandbox Phase

- `apps/slack-parity-sandbox` builds independently.
- No `apps/cognitive-os/src` files change in the sandbox baseline.
- Future work can launch or inspect the sandbox without introducing Tailwind, Next.js, or shadcn dependencies into `apps/cognitive-os`.
- The sandbox is documented as reference-only and cannot be confused with canonical SignalHub state.
