# 03 Huddles, Clips, And Meeting Capture Requirements

## 1. Module Goal

Capture real-time and async conversation context from lightweight meetings, clips, and quick discussions so that important points can become source refs, SignalCandidates, action intents, or review material.

## 2. Slack Reference

Slack Huddles are the primary interaction reference: live audio/video inside a channel or DM, screen sharing, reactions, a thread for notes, and a Canvas for meeting notes. Slack also supports AI huddle notes, where participants are notified and notes/action items are saved into a Canvas after the huddle.

Relevant Slack docs:

- [Use huddles in Slack](https://slack.com/help/articles/4402059015315-Use-huddles-in-Slack)
- [Use AI to take huddle notes in Slack](https://slack.com/help/articles/31377193680019-Use-AI-to-take-huddle-notes-in-Slack)
- [Record audio and video clips in Slack](https://slack.com/help/articles/4406235165587-Record-audio-and-video-clips-in-Slack)
- [Security for Slack huddles](https://slack.com/help/articles/115003560786-Security-for-Slack-huddles)

## 3. Product Scope

P0 does not need to build a full audio/video stack. It should define the product surface and data contract so SignalHub can:

- Link external meeting/huddle sessions.
- Capture notes, transcripts, participants, topics, and action items.
- Store meeting-derived source refs.
- Turn meeting notes into SignalCandidates or Canvas/List items.
- Keep permissions and participant consent visible.

## 4. Required Surfaces

### 4.1 Huddle/Meeting Card In Channel

Fields:

```text
title/topic
source provider
channel id
participant ids
started by
started at
ended at
recording/transcript availability
AI notes status
permission status
linked canvas id
linked thread id
source refs
```

### 4.2 Meeting Notes Canvas

Sections:

```text
participants
topics discussed
decisions mentioned
action items
open questions
possible SignalCandidates
source transcript refs
follow-up lists
```

### 4.3 Clip Message

Requirements:

- Clip appears as a channel message with transcript status and source refs.
- Users can reply in thread.
- Users can mark a clip or transcript fragment as SignalCandidate.
- Retention follows file/media retention rules.

## 5. Consent And Notification

Requirements:

- AI notes must show explicit status: off, starting, on, paused, stopped, deleted.
- Participants must see when AI notes/transcription starts, stops, resumes, or is deleted.
- External guests or restricted contexts can disable AI notes by policy.
- Transcripts and notes inherit the channel/meeting permission scope.

## 6. AI Behavior

Allowed:

- Summarize meeting notes with source refs.
- Extract action items into Lists.
- Detect possible SignalCandidates.
- Draft follow-up questions.
- Link related OntoCore refs when permission allows.

Not allowed:

- Start recording or AI notes silently.
- Treat transcripts as official knowledge.
- Create OntoCore Decision or DeliveryHub tasks directly from a meeting.
- Expose transcript fragments outside the source permission scope.

## 7. Data Objects

```text
RealtimeSession
RealtimeSessionParticipant
RealtimeSessionArtifact
MeetingNotesCanvas
TranscriptSourceRef
ClipMessage
SignalCandidate
ActionItem intent
AuditEvent
```

Key relationships:

```text
RealtimeSession -> Channel
RealtimeSession -> Thread
RealtimeSession -> Canvas
TranscriptSourceRef -> SignalCandidate
TranscriptSourceRef -> ListItem
TranscriptSourceRef -> OntoCoreSyncReceipt
```

## 8. Acceptance Criteria

- A channel can display a linked meeting/huddle card.
- AI notes state and participant visibility are explicit.
- Meeting notes create or link to a Canvas.
- A meeting note action item can be added to a selected List.
- A transcript fragment can be marked as a SignalCandidate with audit.
- Restricted meetings do not expose transcript or notes outside permission scope.
