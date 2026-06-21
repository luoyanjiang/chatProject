# SignalHub ↔ AgentHub Conversation Loop Contract v1

Status: SignalHub decision draft  
Owner: SignalHub collaboration surface  
Counterpart: AgentHub execution platform  
Updated: 2026-06-20

## Boundary

SignalHub owns the collaboration UI truth: channels, messages, threads, cards,
HITL buttons, follow-up composer placement, local audit projection, and user
permission checks. AgentHub owns execution runtime truth and exposes machine
interfaces for execution trigger, lifecycle/reply webhook, and human input
continuation.

AgentHub must not create an alternate collaboration UI. SignalHub must not
claim final AgentHub runtime status without a webhook or passback receipt.

## Decision Receipt

### Contract A: Trigger Packaging

Accepted trigger set, ordered by SignalHub product priority:

1. `@Agent` mention: first-class conversational entry.
2. Message shortcut: "Ask Agent" / "Run Agent on this message" for selected
   message context.
3. Slash command: `/agent` or channel-scoped aliases for power users and
   automation stubs.

All three map to `POST {AGENTHUB_URL}/api/executions` with:

- `agentId`: AgentHub canonical agent id. SignalHub may keep channel bindings
  or aliases, but those are projections that resolve to an AgentHub `agentId`.
- `workspaceId`: SignalHub workspace id.
- `channelId`: SignalHub channel id for reply routing.
- `requesterId`: SignalHub actor id.
- `input.message`: the user ask for this execution.
- `input.history`: chronological thread context, excluding the current ask.
- `input.injectedContext`: selected message, source refs, channel metadata,
  document/list refs, and other SignalHub-curated context.
- `input.attachments`: selected or message-attached files/images in AgentHub's
  supported attachment shape.
- `input.scopeContext`: workspace/channel/thread plus known
  project/domain/department/company coordinates.

`channelId` is required for routing, but it is not sufficient to define a
multi-turn conversation. Conversation continuity is keyed by
`threadId`/`rootMessageId` or `conversationRef`; AgentHub may store the pair
`(channelId, threadId)` as its session key.

#### A.1 `@Agent` Mention Example

```json
{
  "workspaceId": "ws-enterprise",
  "agentId": "agenthub-agent-market-analyst",
  "requesterId": "member-sales-owner",
  "channelId": "channel-sales",
  "input": {
    "message": "请根据这个线程总结预算委员会需要的 ROI 证据缺口。",
    "history": [
      {
        "role": "user",
        "content": "最近三个中型客户不是卡在价格，而是 champion 无法把价值讲给预算委员会。"
      },
      {
        "role": "user",
        "content": "我补充一个客户现场例子，champion 需要能复述的短材料。"
      }
    ],
    "injectedContext": [
      {
        "id": "ctx-channel-sales",
        "type": "channel",
        "title": "B2C",
        "sourceRef": "channel:channel-sales",
        "text": "频道主题：销售增长 / 预算审批材料 / ROI 证明。"
      },
      {
        "id": "ctx-thread-sales-roi",
        "type": "thread",
        "title": "预算材料线程",
        "sourceRef": "thread:thread-sales-roi",
        "text": "Thread root and replies are included in history."
      }
    ],
    "attachments": [],
    "scopeContext": {
      "workspaceId": "ws-enterprise",
      "channelId": "channel-sales",
      "threadId": "thread-sales-roi",
      "rootMessageId": "message-sales-root",
      "departmentId": "dept-sales",
      "domainId": "domain-growth",
      "source": "signalhub.app_mention"
    }
  }
}
```

#### A.2 Message Shortcut Example

```json
{
  "workspaceId": "ws-enterprise",
  "agentId": "agenthub-agent-default-channel-sales",
  "requesterId": "member-sales-owner",
  "channelId": "channel-sales",
  "input": {
    "message": "请分析选中消息并给出下一步行动建议。",
    "history": [
      {
        "role": "user",
        "content": "预算委员会需要一页可转述 ROI 材料。"
      }
    ],
    "injectedContext": [
      {
        "id": "ctx-selected-message-sales-1",
        "type": "message",
        "title": "Selected channel message",
        "sourceRef": "channel-message:message-sales-1",
        "text": "预算委员会需要一页可转述 ROI 材料。",
        "metadata": {
          "attachmentIds": ["attachment-roi-screenshot"],
          "authorId": "member-sales-owner",
          "channelId": "channel-sales",
          "createdAt": "2026-05-24T08:10:00.000Z"
        }
      }
    ],
    "attachments": [
      {
        "name": "roi-proof.png",
        "url": "signalhub://attachments/attachment-roi-screenshot"
      }
    ],
    "scopeContext": {
      "workspaceId": "ws-enterprise",
      "channelId": "channel-sales",
      "threadId": "thread-sales-roi",
      "rootMessageId": "message-sales-root",
      "selectedMessageId": "message-sales-1",
      "source": "signalhub.message_shortcut"
    }
  }
}
```

#### A.3 Slash Command Example

```json
{
  "workspaceId": "ws-enterprise",
  "agentId": "agenthub-agent-market-analyst",
  "requesterId": "member-sales-owner",
  "channelId": "channel-sales",
  "input": {
    "message": "找出本频道最近 7 天 ROI 证据缺口",
    "history": [],
    "injectedContext": [
      {
        "id": "ctx-command-channel-sales",
        "type": "channel_recent_context",
        "title": "Recent channel context",
        "sourceRef": "channel:channel-sales",
        "text": "SignalHub-selected recent messages and work artifacts."
      }
    ],
    "attachments": [],
    "scopeContext": {
      "workspaceId": "ws-enterprise",
      "channelId": "channel-sales",
      "source": "signalhub.slash_command",
      "command": "/agent"
    }
  }
}
```

### Contract B: Reply Card And Follow-Up

SignalHub accepts AgentHub's proposed `event: "execution.replied"` as the
first-class user-visible reply event. Keep `execution.status_changed` for
lifecycle compatibility; use `execution.replied` when there is content that
should become a conversation card.

Webhook envelope remains:

```json
{
  "id": "content-derived-stable-id",
  "idempotencyKey": "content-derived-stable-id",
  "event": "execution.replied",
  "timestamp": "2026-06-20T09:00:00.000Z",
  "data": {
    "executionId": "exec-agenthub-123",
    "agentId": "agenthub-agent-market-analyst",
    "channelId": "channel-sales",
    "threadId": "thread-sales-roi",
    "rootMessageId": "message-sales-root",
    "status": "completed",
    "text": "预算委员会材料缺口主要是可复述 ROI 证据和反证处理。",
    "citations": [
      {
        "title": "客户现场消息",
        "sourceRef": "channel-message:message-sales-1",
        "excerpt": "预算委员会需要一页可转述 ROI 材料。"
      }
    ],
    "actions": [
      {
        "id": "write-canvas-block",
        "kind": "workflow_action",
        "label": "写入文档",
        "value": "signalhub:write_canvas_block",
        "variant": "secondary",
        "description": "由 SignalHub 作为人工确认后的本地写入动作处理。"
      }
    ]
  }
}
```

SignalHub will render this as a message card in the target thread. Card UI is
not Block Kit in the machine contract. AgentHub should send a neutral schema:

- `text`: main answer.
- `citations[]`: `{ title, sourceRef?, url?, excerpt? }`.
- `actions[]`: neutral actions compatible with SignalHub's
  `ChannelWorkflowStepButton` shape:
  `{ id?, kind, label, value, href?, description?, statusLabel?, variant? }`.

Reason: SignalHub may fan out to Slack/Teams later, but the canonical UI truth
is SignalHub. Block Kit or Teams Adaptive Card translation belongs in adapters,
not in the AgentHub ↔ SignalHub core contract.

### Follow-Up Contract

When a user replies under an AgentHub result card, SignalHub triggers another
`POST /api/executions` call:

- same `channelId`;
- same `threadId` / `rootMessageId` / `conversationRef`;
- `input.message` = new follow-up text;
- `input.history` = chronological thread messages and prior AgentHub card
  texts, with AgentHub replies represented as `{ "role": "assistant" }`;
- `input.injectedContext` carries prior `executionId`, card citations,
  selected source refs, and any newly selected messages/attachments.

Example:

```json
{
  "workspaceId": "ws-enterprise",
  "agentId": "agenthub-agent-market-analyst",
  "requesterId": "member-sales-owner",
  "channelId": "channel-sales",
  "input": {
    "message": "请把上面的结论压缩成三条可执行行动。",
    "history": [
      {
        "role": "user",
        "content": "请根据这个线程总结预算委员会需要的 ROI 证据缺口。"
      },
      {
        "role": "assistant",
        "content": "预算委员会材料缺口主要是可复述 ROI 证据和反证处理。"
      }
    ],
    "injectedContext": [
      {
        "id": "ctx-prev-execution-exec-agenthub-123",
        "type": "agent_execution",
        "title": "Previous AgentHub reply",
        "sourceRef": "agenthub-execution:exec-agenthub-123",
        "text": "Previous reply and citation refs are already represented in history/citations."
      }
    ],
    "attachments": [],
    "scopeContext": {
      "workspaceId": "ws-enterprise",
      "channelId": "channel-sales",
      "threadId": "thread-sales-roi",
      "rootMessageId": "message-sales-root",
      "conversationRef": "signalhub:channel-sales:thread-sales-roi",
      "source": "signalhub.agent_reply_followup"
    }
  }
}
```

## HITL Decision Callback

HITL buttons must route through SignalHub first, not directly from the browser
to AgentHub.

SignalHub endpoint:

- `POST /api/workspaces/:workspaceId/agenthub/executions/:executionId/human-input`
- compatibility alias: `POST /api/executions/:executionId/approve`

SignalHub responsibilities before forwarding:

1. Resolve the blocked local `agent_runtime_runs` projection by
   `agenthub-execution:{executionId}`.
2. Verify the user can act in the linked SignalHub channel or has enterprise
   `approval.decide`.
3. Deduplicate by deterministic SignalHub idempotency key.
4. Persist local audit event and mutation receipt.
5. Forward machine-to-machine to
   `POST {AGENTHUB_URL}/api/executions/:executionId/human-input`.
6. Keep the local run blocked until AgentHub sends continuation/completion
   webhook truth.

SignalHub button payload shape:

```json
{
  "actorId": "member-sales-owner",
  "decision": "approve",
  "comment": "已确认，可以继续。",
  "input": {
    "editedText": "可选：用户编辑后的继续输入或参数。"
  }
}
```

For the shared triad contract, machine-to-machine authentication should use the
same shared-secret header family as AgentHub `POST /api/executions` and
SignalHub webhook signing. Existing SignalHub local implementation also has a
service-token path; the triad integration should standardize the exact header
name before live sandbox proof.

## SignalHub-Local Feedback Projection

AgentHub reply cards should expose a compact feedback surface inside the
SignalHub message, but feedback truth remains a SignalHub-local collaboration
projection unless and until an external Agent management system accepts it.

SignalHub stores:

- `agentFeedbackRecords[]` for output usefulness, incomplete/incorrect/unsafe
  ratings, critique, and improvement suggestions.
- `agentRecommendationProposals[]` for "recommend this Agent to a channel/team"
  proposals with target channel, topic context, confidence, and source refs.
- `audit_events[]` for the operator-readable trail.

Required source refs:

- `channel:{channelId}`
- `channel-message:{messageId}`
- `agenthub:execution:{executionId}` when the feedback is attached to an
  AgentHub reply card.

Idempotency keys are SignalHub-local and content-derived from
`workspace/channel/agent/output/actor/rating` or
`workspace/channel/agent/output/actor/recommendation`. They must prevent double
clicks from creating duplicate local records, but they do not imply AgentHub
runtime state changes.

UI behavior:

- Default view shows a one-line `评价` affordance on the compact card.
- Full controls are behind the existing collapsible feedback panel.
- Submitting feedback or recommendation returns an inline receipt such as
  `Agent 反馈已记录` or `Agent 推荐已记录`.
- Raw evaluation metadata remains folded; the message stream should not become
  an analytics dashboard.

### Document and List Contexts

Document and List feedback follows the same local projection rule, but the
entry point must be contextual and quiet:

- Document Agent output appears inside the document Agent conversation panel
  after a user explicitly invokes a role/managed Agent from the document.
- List Agent output appears inside the List item detail drawer after a user
  explicitly opens `Ask Agent`; List tables do not render Agent cards inline by
  default.
- Source refs should include the work object and item/block refs, for example
  `canvas:{canvasId}`, `canvas-block:{blockId}`, `list:{listId}`, and
  `list-item:{itemId}`, plus any inherited message, file, or execution refs.
- Feedback controls stay folded on compact cards and emit in-card receipts:
  `Agent 反馈已记录`, `Agent 推荐已记录`, or `Agent 改进建议已记录`.
- These receipts confirm SignalHub-local capture only. They do not imply the
  AgentHub execution, agent lifecycle, or external evaluation truth changed.

## Minimal Stub Timeline

Yes. SignalHub can support a minimal "trigger + reply" stub before full triad
environment exists:

1. **Stub 1: fixed channel + channel default agent.**
   - Trigger via `/agent` or `@Agent` in `channel-sales`.
   - Resolve to the channel's active managed agent projection, falling back to a
     default stub `agentId` when no binding exists.
   - Send `POST /api/executions` with `message`, empty or minimal `history`,
     `channelId`, `requesterId`, and `scopeContext`.
2. **Stub 2: webhook reply card.**
   - Accept `execution.replied` on existing `POST /api/webhooks/agenthub`.
   - Render a SignalHub message card in the originating thread/channel using
     neutral `{ text, citations[], actions[] }`.
3. **Stub 3: follow-up.**
   - User replies under the card.
   - SignalHub sends the next `POST /api/executions` with same `channelId` and
     same `threadId`/`conversationRef`, plus `history`.
4. **Stub 4: HITL button passback.**
   - Render compact approve/reject buttons on `paused_for_human` AgentHub
     cards when the SignalHub backend command API is available.
   - Use existing SignalHub human-input endpoint.
   - Forward to AgentHub's human-input endpoint with shared machine auth and
     deterministic idempotency.

The first live联调 slice should only prove `/agent` or `@Agent` trigger and
`execution.replied` rendering. HITL and rich attachment packaging can follow
after the reply card path is stable.

## Open Implementation Notes

- `execution.status_changed` remains supported for completed/failed/paused
  lifecycle events. `execution.replied` is additive.
- Local SignalHub backend now accepts `execution.replied` on
  `POST /api/webhooks/agenthub`, renders the reply as a threaded
  `ai_insight` channel message, maps `citations[]` into `sourceRefs`, maps
  semantic `actions[]` into compact workflow actions, and updates the local
  AgentHub run projection.
- Local SignalHub backend now triggers the fixed-channel stub from
  `POST /api/workspaces/:workspaceId/channels/channel-sales/messages` when the
  message starts with `/agent` or `@Agent`. The stub first resolves a channel
  managed agent via `managedAgents` and `channelMembers`, falls back to
  `agenthub-agent-default-channel-sales`, sends `workspaceId`, `requesterId`,
  `channelId`, sanitized `input.message`, minimal `history`, `sourceEvent`, and
  `scopeContext.rootMessageId`, and leaves final replies to AgentHub webhooks.
- Local SignalHub backend now triggers the fixed-channel follow-up stub when a
  user replies under an AgentHub reply card. It sends the new follow-up text as
  `input.message`, excludes the current message from `history`, keeps prior
  AgentHub card text as assistant history, carries the previous execution in
  `input.injectedContext`, and sets `scopeContext.rootMessageId`,
  `parentMessageId`, and `previousExecutionId`.
- Local SignalHub frontend now exposes AgentHub reply follow-up as an explicit
  compact `追问 Agent` CTA on messages carrying `agenthub:execution:*` source
  refs. The CTA reuses the existing reply composer, so the backend follow-up
  trigger remains the same reply-under-card contract.
- When that CTA opens the composer, SignalHub now switches the reply preview
  into compact `AgentHub 追问` mode and changes the placeholder to make clear
  that sending the reply will trigger the next AgentHub execution. This is a UI
  affordance only; routing still depends on the same `replyToMessageId` backend
  contract.
- Local SignalHub backend now exposes a selected-message shortcut stub at
  `POST /api/workspaces/:workspaceId/channels/:channelId/messages/:messageId/agenthub-executions`.
  It validates channel membership, resolves the channel managed AgentHub agent,
  injects the selected message as `signalhub_assets` context, maps selected
  message attachments into the current lightweight `{name,url}` request shape,
  and returns a compact trigger receipt. The stub remains fixed to
  `channel-sales`.
- Local SignalHub frontend exposes that selected-message stub as a Slack-style
  `Ask Agent` message toolbar action in `channel-sales` when backend writes are
  available. The action opens a compact prompt dialog, submits through the
  command API, and shows only a local receipt on the source message while final
  content still depends on AgentHub reply webhooks.
- Multi-channel bindings, agent selection UI, and richer thread selection
  remain follow-ups before full triad integration.
- Local SignalHub frontend now upgrades AgentHub `human_input` workflow actions
  into compact approve/reject buttons in the message card when backend writes
  are available. The buttons open an in-message confirmation dialog, call
  SignalHub's workspace-scoped human-input endpoint through the command API,
  refresh the local snapshot, and show only a compact local receipt in the
  card. Offline fallback keeps the older non-submitting "人工确认" hint.
- AgentHub should include `threadId` or `rootMessageId` in reply webhooks when
  SignalHub supplied it in `scopeContext`; otherwise SignalHub may create or
  infer a thread from the original trigger record.
- `actions[]` should not contain UI layout instructions. Use semantic action
  kinds and let SignalHub render compact cards, dialogs, or buttons.
- `edit` HITL is represented as `decision: "approve"` plus `input` overrides
  unless AgentHub requires a distinct `"edit"` decision. Current SignalHub local
  passback accepts `approve | reject`; adding explicit `edit` is a follow-up if
  AgentHub's `human_confirm` node needs it.
