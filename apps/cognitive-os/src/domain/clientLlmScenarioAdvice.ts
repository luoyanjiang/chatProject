import type {
  AgentModelProviderCatalogItem,
  AgentModelRoute,
  AgentModelServiceCredential,
} from './agentModelSettings';
import type {
  CognitiveOsBackendScenarioAdviceRequest,
  CognitiveOsBackendScenarioAdviceResponse,
} from './backendApi';
import { scenarioAdviceScenarioLabels } from './scenarioAdvice';

/**
 * 前端直连大模型（自托管/内网 OpenAI 兼容网关）的「AI 建议」提供方。
 *
 * 背景：默认前端跑 localStorage mock、无后端时「AI 建议」优雅降级为本地规则。若用户在设置里为某个
 * OpenAI 兼容厂商填了明文 API Key + Base URL（前端直连），本模块用它从浏览器直调 `/chat/completions`，
 * 让 AI 建议真的由模型生成——无需后端。⚠️ 需要该端点允许浏览器 CORS（自托管/内网网关通常可配）。
 *
 * 设计原则：请求构造与解析是纯函数、可判定；网络 fetch 通过参数注入，便于测试。诚实标注来源为真实模型，
 * 失败时抛错，交由既有 hook 降级到本地规则（绝不伪造）。
 */

export interface ClientLlmConnection {
  apiKey: string;
  baseUrl: string;
  model: string;
}

const SYSTEM_PROMPT =
  '你是 SignalHub 的项目管理顾问，只在下方「确定性结论」之上补充一层简短建议，不替委员会做最终决策，' +
  '也不编造未给出的数据；请引用给定条目，用中文输出 3–5 条可执行建议。';

/** 把有界的场景建议请求拼成给模型的用户消息（纯函数、可判定）。 */
export function buildScenarioAdvicePromptMessage(request: CognitiveOsBackendScenarioAdviceRequest): string {
  const label = scenarioAdviceScenarioLabels[request.scenario];
  const lines: string[] = [`场景「${label}」。`];

  if (request.contextSummary) {
    lines.push(`场景说明：${request.contextSummary}`);
  }

  if (request.items.length > 0) {
    lines.push('确定性结论条目：');
    request.items.forEach((item, index) => {
      const metrics = item.metrics && item.metrics.length > 0 ? `（指标：${item.metrics.join('、')}）` : '';
      const detail = item.detail ? `：${item.detail}` : '';
      lines.push(`${index + 1}. ${item.title}${detail}${metrics}`);
    });
  } else {
    lines.push('暂无确定性结论条目。');
  }

  lines.push('请据以上结论给出补充建议。');
  return lines.join('\n');
}

/**
 * 从设置里的厂商 / 路由 / 凭证解析出「前端直连」连接：取第一个填了明文 apiKey 且状态为 configured 的凭证，
 * 用其（或厂商默认）baseUrl 与对应路由（或厂商首个默认）模型。没有可用连接时返回 undefined（走既有路径）。
 */
export function resolveClientLlmConnection(input: {
  credentials: AgentModelServiceCredential[];
  providers: AgentModelProviderCatalogItem[];
  routes: AgentModelRoute[];
}): ClientLlmConnection | undefined {
  for (const credential of input.credentials) {
    const apiKey = credential.apiKey?.trim();
    if (!apiKey || credential.status !== 'configured') {
      continue;
    }

    const provider = input.providers.find((candidate) => candidate.id === credential.providerId);
    if (!provider || provider.protocol !== 'openai-compatible') {
      continue;
    }

    const baseUrl = (credential.baseUrl?.trim() || provider.defaultBaseUrl).trim();
    if (!baseUrl) {
      continue;
    }

    const route = input.routes.find((candidate) => candidate.providerId === provider.id);
    const model = route?.model?.trim() || provider.defaultModels[0];
    if (!model) {
      continue;
    }

    return { apiKey, baseUrl, model };
  }

  return undefined;
}

/**
 * 构造一个前端直连的 scenarioAdviceApi（形状与后端命令 API 的 generateScenarioAdvice 一致），
 * 可直接注入 useProjectScenarioAdvice。fetch 通过参数注入以便测试。
 */
export function createClientScenarioAdviceApi(
  connection: ClientLlmConnection,
  fetchImpl: typeof fetch = fetch,
): { generateScenarioAdvice: (request: CognitiveOsBackendScenarioAdviceRequest) => Promise<CognitiveOsBackendScenarioAdviceResponse> } {
  const chatUrl = `${connection.baseUrl.replace(/\/$/, '')}/chat/completions`;

  return {
    async generateScenarioAdvice(request) {
      const response = await fetchImpl(chatUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${connection.apiKey}`,
        },
        body: JSON.stringify({
          model: connection.model,
          temperature: 0.3,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: buildScenarioAdvicePromptMessage(request) },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`前端直连大模型失败：HTTP ${response.status}`);
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        model?: string;
      };
      const advice = data?.choices?.[0]?.message?.content?.trim();
      if (!advice) {
        throw new Error('前端直连大模型返回为空');
      }

      return {
        advice,
        model: data?.model?.trim() || connection.model,
        provider: 'openai-compatible-chat',
      };
    },
  };
}
