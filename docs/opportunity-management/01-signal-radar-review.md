# SignalHub Signal Radar And Review Product Design

## 1. Goal

Signal Radar turns channel messages, external scan callbacks, OntoCore callbacks, DeliveryHub callbacks, review-derived signals, and business metric alerts into a governed SignalCandidate review queue. It is not a new inbox for all content. It only handles items that may become opportunity evidence after review and OntoCore promotion.

## 2. Existing Foundation

Current repo already includes:

- Compatibility `Signal` type with source ref, channel ids, evidence refs, ontology refs, confidence, heat, permission, status, and recommended action.
- Builders for channel-message signals, external-scan signals, and manual message marking.
- `promoteSignalsToOpportunity()` and `mergeSignalsIntoOpportunity()`.
- Channel `/signal` command and message action.
- Daily Diff and external scanner governance.

P0 should build product workflow on top of these while naming new state as SignalHub review state. Canonical ReviewedSignal records belong to OntoCore.

## 3. Screens

### 3.1 Signal Stream

Organization-level list of active SignalCandidates and OntoCore-linked reviewed signals.

Fields:

```text
Signal title
Signal type
Source channel/source service
Confidence
Heat
Sensitivity
Trust level
Status
Recommended action
Owner or reviewer
Created/updated time
```

Primary actions:

```text
Review
Merge
Promote to Opportunity
Dismiss as noise
Request AI research
Restrict cross-channel visibility
```

### 3.2 Cluster Review

AI may suggest clusters of related SignalCandidates. A cluster is a review proposal, not an official Opportunity.

Cluster card:

```text
Suggested cluster title
Why these signals belong together
Source channels
Evidence count
Duplicate risk
Permission status
Recommended Opportunity title
```

Actions:

```text
Accept cluster
Remove signal from cluster
Merge into existing OntoCore Opportunity
Submit Opportunity creation/link request to OntoCore
Reject cluster
```

### 3.3 Evidence Drawer

Shows source refs without overexposing restricted content.

Rules:

- Same-channel users can see original message snippets if allowed by channel permission.
- Cross-channel users see L1/L2 summaries unless both source and target admins approve deeper access.
- External scan refs show source, run id, published date, URL, and compliance status.
- OntoCore callback refs show callback id, proposal status, and external system receipt.

### 3.4 Noise And Rejection Queue

Dismissed signals stay queryable for audit and model improvement. They do not enter Opportunity scoring.

Dismiss reasons:

```text
duplicate
not_actionable
insufficient_evidence
wrong_channel
policy_restricted
already_handled
```

## 4. Data Additions

Use existing `Signal` as a compatibility projection. Add only SignalHub workflow metadata when implementing:

```ts
interface SignalCandidateReviewState {
  signalCandidateId: string;
  reviewerId?: string;
  reviewStatus: 'unreviewed' | 'reviewed' | 'dismissed' | 'merged' | 'promoted';
  dismissalReason?: 'duplicate' | 'not_actionable' | 'insufficient_evidence' | 'wrong_channel' | 'policy_restricted' | 'already_handled';
  mergedIntoSignalCandidateId?: string;
  ontocoreReviewedSignalId?: string;
  ontocoreOpportunityId?: string;
  ontocoreSyncReceiptId?: string;
  reviewedAt?: string;
}

interface SignalClusterSuggestion {
  id: string;
  signalCandidateIds: string[];
  title: string;
  rationale: string[];
  sourceChannelIds: string[];
  permissionState: 'visible' | 'summary_only' | 'requires_admin_confirmation';
  suggestedOpportunityTitle: string;
  status: 'suggested' | 'accepted' | 'rejected';
  createdAt: string;
}
```

These are SignalHub review objects. They are not OntoCore semantic objects.

## 5. AI Behavior

Allowed:

- Propose Signal candidates.
- Explain why a Signal matters.
- Suggest duplicate/cluster candidates.
- Recommend promotion or dismissal.
- Request evidence or reviewer attention.

Not allowed:

- Promote a SignalCandidate to OntoCore ReviewedSignal or Opportunity without human confirmation.
- Bypass source channel permissions.
- Write canonical knowledge, ontology, or Decision truth.

## 6. Acceptance Criteria

- Reviewer can filter unreviewed SignalCandidates by channel, type, confidence, sensitivity, and source.
- Reviewer can merge duplicates and preserve source refs.
- Reviewer can dismiss a SignalCandidate with reason and audit event.
- Reviewer can submit one or more reviewed SignalCandidates to OntoCore as ReviewedSignal and Opportunity creation/link requests.
- Cross-channel Signal summaries follow permission level and do not reveal raw restricted messages by default.
