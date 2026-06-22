# Channel List Saved View Creation

## Status

- [x] Spec accepted for implementation
- [x] Red test added
- [x] UI and state wiring implemented
- [x] Targeted and full verification passed

## Goal

Close the Notion-style List view gap in SignalHub by letting a user save the current compact List working state as a reusable view without leaving the channel workspace.

## Scope

SignalHub owns this slice:

- Add a conditional, compact saved-view creation entry to the channel List toolbar.
- Persist saved view metadata on `ChannelList.views` through the existing `onUpdateList` path.
- Keep saved view rendering in SignalHub as tabs above the List table.

Out of scope:

- No OntoCore, DeliveryHub, AgentHub, or NotebookLLM behavior.
- No new backend endpoint or new persistence abstraction.
- No broad List permission or versioning redesign.

## Interaction Spec

1. User configures the current List through existing controls:
   - base view: all/open/done
   - optional quick search
   - optional field filters
   - optional sort
2. User clicks `保存当前视图` in the List toolbar.
3. SignalHub opens an inline save panel directly under the toolbar.
4. User enters a view name and clicks `保存视图`.
5. SignalHub creates a saved view, makes it active, and shows it as a compact tab.
6. User can switch saved views through tabs.
7. Selecting a base view from the existing view menu clears the saved-view selection and returns to the base List controls.

## Data Contract

Saved view metadata remains local to SignalHub:

```ts
type ChannelListSavedView = {
  id: string;
  title: string;
  filter: 'all' | 'open' | 'done';
  fieldFilters?: Record<string, string>;
  searchQuery?: string;
  sort?: {
    direction: 'asc' | 'desc';
    fieldId: string;
  };
};
```

## UX Principles

- Keep the default List surface dense and scannable.
- Show save controls only after explicit user action.
- Use an inline panel, not a full page or large modal.
- Saved views are user-facing working context, not canonical ontology or project truth.
- Do not auto-apply the first saved view unless the List has an explicit `activeViewId`.

## Acceptance

- A user can save current search/filter/sort/base-view state as a named view.
- The new view appears as a saved-view tab and remains active immediately after saving.
- Switching back to a base view clears the saved-view selection.
- Existing List search, filter, sort, row edit, version, and config behaviors continue to pass.
