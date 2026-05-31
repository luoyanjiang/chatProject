import type { ResearchPlaybookTask } from './researchPlaybooks';
import type {
  Channel,
  ChannelIdeaCandidate,
  ChannelMessage,
  IdeaRecord,
  IdeaResearchDossier,
  Priority,
  ResearchSkillCategory,
  RiskLevel,
} from './types';

const compactIdPart = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);

const uniqueStrings = (values: string[]) => [...new Set(values.filter((value) => value.length > 0))];

const productTypeFor = (title: string): IdeaRecord['productType'] =>
  /AI|Agent|助手|自动化|模型|智能/i.test(title) ? 'AI Agent/自动化型' : '运营实验型';

export function buildChannelCommandIdeaCandidate({
  channel,
  message,
  now = new Date(0).toISOString(),
}: {
  channel: Channel;
  message: ChannelMessage;
  now?: string;
}): ChannelIdeaCandidate {
  const title = message.content.trim();
  const messageIdPart = compactIdPart(message.id);
  const titleIdPart = compactIdPart(title || message.id);
  const candidateId = `cic-${channel.id}-command-${messageIdPart}`;
  const ideaId = `idea-${channel.id}-command-${titleIdPart}`;

  return {
    id: candidateId,
    sourceChannelId: channel.id,
    sourceChannelName: channel.name,
    sourceKnowledgePacketId: `channel-command:${message.id}`,
    reviewStatus: 'suggested',
    title,
    rationale: [
      `频道成员通过 /idea 明确提出机会：${title}`,
      `来源消息保留在 ${channel.name} 频道，便于后续追溯讨论语境。`,
      '该候选仍需要在 Idea 池补充反证、成功指标和 Owner。',
    ],
    researchQuestions: [
      `哪些证据能证明“${title}”值得进入下一轮调研或实验？`,
      `“${title}”的最小可验证场景、失败条件和预算语言是什么？`,
    ],
    nextAction: '进入 Idea 池后，由频道管理员或 Idea Owner 补充证据并启动 AI 辅助调研。',
    confidence: 0.72,
    idea: {
      id: ideaId,
      title,
      status: 'Enriched Idea',
      summary: `由 ${channel.name} 频道通过 /idea 生成的候选 Idea：${title}。需要继续补齐证据、反证、成功指标和试点边界。`,
      sourceChannelId: channel.id,
      relatedTopicIds: [],
      evidence: [
        {
          id: `ev-${message.id}`,
          label: `频道消息：${message.content}`,
          strength: 0.74,
        },
      ],
      assumptions: [
        {
          id: `asm-${ideaId}-value`,
          label: `${title} 能够解决当前频道正在讨论的业务阻塞或机会缺口。`,
          status: 'unverified',
        },
        {
          id: `asm-${ideaId}-scope`,
          label: `${title} 可以被设计成一次低成本验证，而不是立即进入完整项目。`,
          status: 'needs-experiment',
        },
      ],
      successMetrics: ['证据补齐率', 'Owner 确认率', '验证实验完成率'],
      risks: ['当前仅来自单条频道命令，需要补充反证和跨角色确认。'],
      knowledgeLinks: [`channel-message:${message.id}`],
      productType: productTypeFor(title),
    },
    createdAt: now,
  };
}

const researchShapeFor = (payload: string): {
  category: ResearchSkillCategory;
  ownerRole: string;
  priority: Priority;
  riskLevel: RiskLevel;
  skillId: string;
  skillName: string;
} => {
  if (/反证|风险|失败|阻塞|替代解释/.test(payload)) {
    return {
      category: 'counter_evidence',
      ownerRole: 'AI 风险审查员',
      priority: 'P1',
      riskLevel: 'L2',
      skillId: 'counter-evidence-review',
      skillName: '反证审查',
    };
  }

  return {
    category: 'evidence_review',
    ownerRole: 'AI 调研员',
    priority: 'P2',
    riskLevel: 'L1',
    skillId: 'evidence-review',
    skillName: '证据综述',
  };
};

export function buildChannelCommandResearchTask({
  dossier,
  idea,
  message,
}: {
  dossier: IdeaResearchDossier;
  idea: IdeaRecord;
  message: ChannelMessage;
  now?: string;
}): ResearchPlaybookTask {
  const payload = message.content.trim();
  const shape = researchShapeFor(payload);
  const playbookId = dossier.researchPlaybook?.id ?? `research-playbook-${dossier.id}`;
  const taskId = `research-task-channel-command-${compactIdPart(message.id)}`;
  const inputRefs = uniqueStrings([
    `idea:${idea.id}`,
    `idea-research-dossier:${dossier.id}`,
    `research-playbook:${playbookId}`,
    `channel-message:${message.id}`,
    'channel-command:/research',
    ...idea.evidence.map((evidence) => `evidence:${evidence.id}`),
  ]);

  return {
    id: taskId,
    playbookId,
    skillId: shape.skillId,
    skillName: shape.skillName,
    category: shape.category,
    title: `频道调研：${payload}`,
    summary: `根据频道 /research 命令发起调研：${payload}`,
    ownerRole: shape.ownerRole,
    priority: shape.priority,
    riskLevel: shape.riskLevel,
    sourceRoutes: [
      {
        kind: 'human_review',
        label: '频道命令',
        inputRef: `channel-message:${message.id}`,
        query: payload,
        permission: 'human_confirmed',
      },
    ],
    inputRefs,
    outputRefs: [`agent-research-artifact:${taskId}`],
    acceptanceCriteria: ['保留来源消息引用', '列出关键证据和反证', '给出下一步验证动作'],
    requiresHumanApproval: shape.riskLevel === 'L2' || shape.riskLevel === 'L3' || shape.riskLevel === 'L4',
  };
}
