# App TSX First Split Plan

> This split is intentionally small and single-agent: move stable presentation code out of `App.tsx` first, then continue future feature work from a cleaner base.

**Goal:** Reduce `apps/cognitive-os/src/App.tsx` by extracting stable shared UI primitives and the Agent management workspace into focused files.

**Architecture:** Keep behavior unchanged. Move presentation-only helpers to `src/components/commonUi.tsx`, then move `AgentManagementView` to `src/components/AgentManagementView.tsx` with explicit props and existing domain types.

**Tech Stack:** React, TypeScript, Vite, Vitest, ESLint, lucide-react.

---

### Task 1: Extract Shared UI Primitives

**Files:**
- Create: `apps/cognitive-os/src/components/commonUi.tsx`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] **Step 1: Create common UI component exports**

Create `PanelHeader`, `StructuredList`, and `Badge` in `commonUi.tsx` while preserving the existing DOM shape and class names:

```tsx
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function PanelHeader({ icon: Icon, title, detail }: { icon: LucideIcon; title: string; detail: string }) {
  return (
    <div className="panel-header">
      <div className="panel-title">
        <Icon size={18} aria-hidden="true" />
        <h2>{title}</h2>
      </div>
      <span>{detail}</span>
    </div>
  );
}

export function StructuredList({ items }: { items: Array<[string, string]> }) {
  return (
    <dl className="structured-list">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || '暂无'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'positive' | 'warn' }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
```

- [x] **Step 2: Import common UI components from App**

Add to `App.tsx`:

```ts
import { Badge, PanelHeader, StructuredList } from './components/commonUi';
```

Remove the in-file `PanelHeader`, `StructuredList`, and `Badge` definitions from `App.tsx`.

- [x] **Step 3: Verify compile**

Run: `npm run build`

Expected: TypeScript and Vite build exit 0.

### Task 2: Extract Agent Management View

**Files:**
- Create: `apps/cognitive-os/src/components/AgentManagementView.tsx`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] **Step 1: Move AgentManagementView**

Create `AgentManagementView.tsx` with the current `AgentManagementView` body and these imports:

```ts
import { useState, type FormEvent } from 'react';
import { ArrowRight, Bot, Cog, Network, Plus, Users } from 'lucide-react';
import type { AgentModelProviderCatalogItem, AgentModelRoute, AgentModelServiceCredential } from '../domain/agentModelSettings';
import type { AgentRoleTemplate, ManagedAgentDefinition } from '../domain/types';
import { Badge, PanelHeader, StructuredList } from './commonUi';
```

- [x] **Step 2: Import AgentManagementView from App**

Add to `App.tsx`:

```ts
import { AgentManagementView } from './components/AgentManagementView';
```

Remove the in-file `AgentManagementView` definition from `App.tsx`.

- [x] **Step 3: Run focused regression**

Run: `npm test -- src/App.channelSuite.test.tsx -t "Agent"`

Expected: matching Agent management tests pass.

### Task 3: Final Verification

**Files:**
- Verify all modified files.

- [x] **Step 1: Run full tests**

Run: `npm test`

Expected: all Vitest files pass.

- [x] **Step 2: Run production build**

Run: `npm run build`

Expected: build exits 0; Vite chunk-size warning is acceptable.

- [x] **Step 3: Run lint**

Run: `npm run lint`

Expected: ESLint exits 0.

### Task 4: Extract Header and Channel Navigation

**Files:**
- Create: `apps/cognitive-os/src/components/AppHeader.tsx`
- Create: `apps/cognitive-os/src/components/ChannelWorkspaceTabs.tsx`
- Create: `apps/cognitive-os/src/components/OpportunityLifecycleSpineBanner.tsx`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] **Step 1: Move top header**

Move `Header` and its private `ContextStat` helper into `AppHeader.tsx`.

- [x] **Step 2: Move channel workspace tabs**

Move `ChannelWorkspaceTabs` and the private channel tab icon map into `ChannelWorkspaceTabs.tsx`.

- [x] **Step 3: Move opportunity lifecycle banner**

Move `OpportunityLifecycleSpineBanner` and its private lifecycle target view map into `OpportunityLifecycleSpineBanner.tsx`.

- [x] **Step 4: Verify compile**

Run: `npm run build`

Expected: build exits 0; Vite chunk-size warning is acceptable.

### Task 5: Extract Channel Work Artifacts

**Files:**
- Create: `apps/cognitive-os/src/components/ChannelWorkArtifacts.tsx`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] **Step 1: Move document and List work surfaces**

Move the Slack/Notion-style document editor, document discussion, rich text blocks, todo blocks, table blocks, embedded Lists, and standalone Lists surface into `ChannelWorkArtifacts.tsx`.

- [x] **Step 2: Preserve explicit API boundary**

Pass the backend document-agent API into `ChannelCanvasSurface` as `documentAgentApi` instead of relying on the `App.tsx` module-level command API.

- [x] **Step 3: Export shared artifact types**

Export `ChannelCanvasPatch`, `ChannelCanvasBlockPatch`, `ChannelListPatch`, `ChannelListItemPatch`, `ChannelListCreateOptions`, role-agent constants, and document title helpers from the artifact module.

- [x] **Step 4: Verify compile**

Run: `npm run build`

Expected: build exits 0; Vite chunk-size warning is acceptable.

### Task 6: Extract Channel Insight and Opportunity Panels

**Files:**
- Create: `apps/cognitive-os/src/components/ChannelInsightPanels.tsx`
- Create: `apps/cognitive-os/src/components/OpportunityRadarView.tsx`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] **Step 1: Move channel insight panels**

Move `ChannelSmartPanel`, daily insight, governance, knowledge packet preview, Idea candidate preview, Daily Diff, research playbook panels, validation sections, and action queue into `ChannelInsightPanels.tsx`.

- [x] **Step 2: Move opportunity radar and scope picker**

Move `OpportunityRadarView` and `OrganizationScopeBar` into `OpportunityRadarView.tsx`.

- [x] **Step 3: Verify compile**

Run: `npm run build`

Expected: build exits 0; Vite chunk-size warning is acceptable.
