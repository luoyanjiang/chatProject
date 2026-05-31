import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import { buildIdeaResearchDossier } from './selectors';
import {
  buildChannelCommandIdeaCandidate,
  buildChannelCommandResearchTask,
} from './channelWorkflowCommandExecutions';
import type { ChannelMessage } from './types';

const commandMessage: ChannelMessage = {
  id: 'message-channel-sales-command-idea',
  authorId: 'member-sales-owner',
  authorKind: 'human',
  authorName: '销售负责人',
  authorRole: '频道创建者',
  channelId: 'channel-sales',
  content: 'ROI 证据助手',
  createdAt: '2026-05-31T09:00:00.000Z',
  kind: 'message',
};

describe('channel workflow command executions', () => {
  it('builds a confirmable Idea candidate from an /idea command message', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-31T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];

    const candidate = buildChannelCommandIdeaCandidate({
      channel,
      message: commandMessage,
      now: '2026-05-31T09:00:00.000Z',
    });

    expect(candidate).toMatchObject({
      id: 'cic-channel-sales-command-message-channel-sales-command-idea',
      reviewStatus: 'suggested',
      sourceChannelId: 'channel-sales',
      title: 'ROI 证据助手',
    });
    expect(candidate.idea).toMatchObject({
      id: 'idea-channel-sales-command-roi-证据助手',
      sourceChannelId: 'channel-sales',
      status: 'Enriched Idea',
      title: 'ROI 证据助手',
    });
    expect(candidate.idea.evidence.map((item) => item.id)).toContain(
      'ev-message-channel-sales-command-idea',
    );
  });

  it('builds a traceable Research Playbook task from a /research command message', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-31T09:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const dossier = buildIdeaResearchDossier(
      idea,
      snapshot.cognitiveDiffs,
      snapshot.knowledgeCandidates,
      '2026-05-31T09:00:00.000Z',
    );
    const researchMessage: ChannelMessage = {
      ...commandMessage,
      id: 'message-channel-sales-command-research',
      content: '预算委员会反证',
    };

    const task = buildChannelCommandResearchTask({
      dossier,
      idea,
      message: researchMessage,
      now: '2026-05-31T09:00:00.000Z',
    });

    expect(task).toMatchObject({
      category: 'counter_evidence',
      id: 'research-task-channel-command-message-channel-sales-command-research',
      riskLevel: 'L2',
      skillId: 'counter-evidence-review',
      title: '频道调研：预算委员会反证',
    });
    expect(task.inputRefs).toEqual(
      expect.arrayContaining([
        'idea:idea-roi',
        `idea-research-dossier:${dossier.id}`,
        'channel-message:message-channel-sales-command-research',
        'channel-command:/research',
      ]),
    );
    expect(task.sourceRoutes[0]).toMatchObject({
      inputRef: 'channel-message:message-channel-sales-command-research',
      permission: 'human_confirmed',
      query: '预算委员会反证',
    });
  });
});
