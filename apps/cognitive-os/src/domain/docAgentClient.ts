/**
 * 文档内「问 AI 主理」——把 Docmost 文档里发起的提问路由到真实的 AgentHub 主理 Agent
 * （复用 assistantApiClient 的执行/流式通道），后端不可用时回退到确定性草案。
 *
 * 与 M7「复用 OpenAI + 确定性回退，溯源不伪造」同一约定：backend 模式且有可对话 Agent 时
 * 走真 LLM；否则给出**明确标注为离线草案**的结构化脚手架（不假装是模型输出）。
 */
import {
  createAssistantExecution,
  fetchAssistantResult,
  listAssistantAgents,
  streamAssistantExecution,
  type AssistantAgent,
} from './assistantApiClient';

export interface DocAgentRequest {
  question: string;
  sectionTitle?: string;
  sectionText?: string;
  channelName?: string;
}

export interface DocAgentAnswer {
  agentId: string;
  agentName: string;
  answer: string;
  /** true = 后端/Agent 不可用，返回的是确定性离线草案（非模型输出）。 */
  fallback: boolean;
}

/** 优先选常驻「主理」类 Agent；否则退回列表首个。 */
export function pickResidentAgent(agents: AssistantAgent[]): AssistantAgent | null {
  if (agents.length === 0) return null;
  const byName = agents.find((a) => /主理|resident|pmo|steward|host/i.test(`${a.name} ${a.id}`));
  return byName ?? agents[0];
}

function buildPrompt(req: DocAgentRequest): string {
  const parts: string[] = [];
  if (req.channelName) parts.push(`频道：${req.channelName}`);
  if (req.sectionTitle) parts.push(`当前小节：${req.sectionTitle}`);
  if (req.sectionText) parts.push(`小节现有内容：\n${req.sectionText}`);
  parts.push(`请求：${req.question}`);
  parts.push(
    '要求：给出可直接落进本节的中文要点或草案；如引用数据请标明来源，不要编造具体数字。',
  );
  return parts.join('\n\n');
}

/** 后端不可用时的确定性草案——明确标注离线，不伪造模型语气或具体数据。 */
export function buildDeterministicDraft(req: DocAgentRequest): string {
  const title = req.sectionTitle?.trim();
  const lines: string[] = [];
  lines.push(
    title
      ? `以下为「${title}」的离线结构化草案（AI 主理未接入，供人工完善）：`
      : '以下为离线结构化草案（AI 主理未接入，供人工完善）：',
  );
  lines.push('');
  lines.push('- 结论 / 主张：一句话说明本节要点（待补）。');
  lines.push('- 支撑证据：列出关键数据与来源，用文档内「标注来源」挂上引用（待补）。');
  lines.push('- 风险 / 假设：本节结论依赖的前提与待验证项（待补）。');
  lines.push('- 下一步：需要谁在何时补齐哪些内容（待补）。');
  return lines.join('\n');
}

/**
 * 执行一次文档内 Agent 提问。domain 层不碰 import.meta：base（后端地址，null=非 backend 模式）
 * 与 actor 由 app 层注入。返回统一的 DocAgentAnswer（真回答或离线草案）。
 */
export async function askDocumentAgent(
  base: string | null,
  actor: string,
  req: DocAgentRequest,
  signal: AbortSignal,
): Promise<DocAgentAnswer> {
  if (base !== null) {
    try {
      const agents = await listAssistantAgents(base, actor);
      const agent = pickResidentAgent(agents);
      if (agent) {
        const conversationId = `doc-agent-${agent.id}-${actor}`;
        const { executionId } = await createAssistantExecution({
          baseUrl: base,
          actor,
          agentId: agent.id,
          message: buildPrompt(req),
          history: [],
          conversationId,
        });
        let acc = '';
        const finalized = await streamAssistantExecution(
          base,
          executionId,
          actor,
          conversationId,
          {
            onToken: (delta) => {
              acc += delta;
            },
            onDone: (finalContent) => {
              if (finalContent) acc = finalContent;
            },
          },
          signal,
        );
        if (!finalized) {
          const pulled = await fetchAssistantResult(base, executionId, actor);
          if (pulled) acc = pulled;
        }
        if (acc.trim()) {
          return { agentId: agent.id, agentName: agent.name, answer: acc.trim(), fallback: false };
        }
      }
    } catch {
      // 真通道失败 → 回退确定性草案（下方），不抛错以免中断文档编辑。
    }
  }
  return {
    agentId: 'offline-draft',
    agentName: '主理（离线草案）',
    answer: buildDeterministicDraft(req),
    fallback: true,
  };
}
