export type AgentModelProviderKind = 'hosted' | 'local';
export type AgentModelProviderProtocol =
  | 'openai-compatible'
  | 'anthropic-messages'
  | 'gemini-native'
  | 'azure-openai'
  | 'bedrock-converse';
export type AgentModelCapability =
  | 'chat'
  | 'reasoning'
  | 'long_context'
  | 'tool_use'
  | 'coding'
  | 'embedding'
  | 'local_private';
export type AgentModelWorkload =
  | 'discussion'
  | 'daily_summary'
  | 'idea_research'
  | 'project_planning'
  | 'local_private';
export type AgentModelCredentialStatus = 'reference_only' | 'configured' | 'missing' | 'disabled';
export type AgentModelDryRunStatus = 'ready' | 'not_configured' | 'blocked' | 'failed';

export interface AgentModelProviderCatalogItem {
  id: string;
  displayName: string;
  kind: AgentModelProviderKind;
  protocol: AgentModelProviderProtocol;
  defaultBaseUrl: string;
  credentialHint: string;
  defaultModels: string[];
  capabilities: AgentModelCapability[];
  deploymentNote: string;
}

export interface AgentModelRoute {
  id: AgentModelWorkload;
  agentWorkload: AgentModelWorkload;
  label: string;
  providerId: string;
  model: string;
  fallbackProviderId?: string;
  fallbackModel?: string;
  credentialRef: string;
  policy: {
    allowExternalData: boolean;
    requiresApprovalForSensitiveData: boolean;
    maxOutputTokens: number;
  };
}

export interface AgentModelServiceCredential {
  id: string;
  providerId: string;
  serviceAccountId: string;
  secretRef: string;
  status: AgentModelCredentialStatus;
  scopes: AgentModelWorkload[];
  createdAt?: string;
  rotatedAt?: string;
  /**
   * 前端直连（自托管/内网 OpenAI 兼容网关）用的明文 API Key 与 Base URL。可选，仅在用户显式选择
   * 「前端直连」时填写；⚠️ 明文保存在浏览器 localStorage 快照里，安全性弱于服务端 secret ref，仅建议
   * 自托管/内网可信环境使用。为空时走既有的 secretRef / 服务端路径。
   */
  apiKey?: string;
  baseUrl?: string;
  metadata: {
    allowExternalData: boolean;
    providerKind: AgentModelProviderKind;
  };
}

export interface AgentModelRouteRuntime {
  credential: AgentModelServiceCredential;
  provider: AgentModelProviderCatalogItem;
  route: AgentModelRoute;
}

export interface AgentModelDryRunRequest {
  actor?: string;
  model?: string;
  providerId?: string;
  workload: AgentModelWorkload;
}

export interface AgentModelDryRunResult {
  actor?: string;
  baseUrl?: string;
  checkedAt: string;
  credentialRef?: string;
  errorCode?: string;
  errorMessage?: string;
  missingFields: string[];
  model?: string;
  providerId?: string;
  status: AgentModelDryRunStatus;
  workload: AgentModelWorkload;
}

export const buildAgentModelProviderCatalog = (): AgentModelProviderCatalogItem[] => [
  {
    id: 'openai',
    displayName: 'OpenAI',
    kind: 'hosted',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'https://api.openai.com/v1',
    credentialHint: 'secret://llm/openai-api-key',
    defaultModels: ['gpt-5.5', 'gpt-5.4', 'gpt-5.4-mini'],
    capabilities: ['chat', 'reasoning', 'tool_use', 'coding', 'embedding'],
    deploymentNote: '适合通用 Agent、工具调用、代码生成和多步骤推理。',
  },
  {
    id: 'azure-openai',
    displayName: 'Azure OpenAI',
    kind: 'hosted',
    protocol: 'azure-openai',
    defaultBaseUrl: 'https://{resource}.openai.azure.com/openai/v1',
    credentialHint: 'secret://llm/azure-openai-api-key',
    defaultModels: ['gpt-5.5', 'gpt-5.4-mini', 'o4-mini'],
    capabilities: ['chat', 'reasoning', 'tool_use', 'coding', 'embedding'],
    deploymentNote: '适合已经采用 Azure 租户、私网和企业合规策略的组织。',
  },
  {
    id: 'anthropic',
    displayName: 'Anthropic Claude',
    kind: 'hosted',
    protocol: 'anthropic-messages',
    defaultBaseUrl: 'https://api.anthropic.com',
    credentialHint: 'secret://llm/anthropic-api-key',
    defaultModels: ['claude-opus-4-7', 'claude-sonnet-4-6', 'claude-haiku-4-5'],
    capabilities: ['chat', 'reasoning', 'long_context', 'tool_use', 'coding'],
    deploymentNote: '适合长文本分析、复杂调研、方案批判和高质量写作。',
  },
  {
    id: 'google-gemini',
    displayName: 'Google Gemini',
    kind: 'hosted',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    credentialHint: 'secret://llm/google-gemini-api-key',
    defaultModels: ['gemini-2.5-pro', 'gemini-2.5-flash'],
    capabilities: ['chat', 'reasoning', 'long_context', 'tool_use'],
    deploymentNote: '适合多模态和长上下文摘要，也可走 OpenAI-compatible 接口统一适配。',
  },
  {
    id: 'deepseek',
    displayName: 'DeepSeek',
    kind: 'hosted',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'https://api.deepseek.com',
    credentialHint: 'secret://llm/deepseek-api-key',
    defaultModels: ['deepseek-v4-flash', 'deepseek-v4-pro'],
    capabilities: ['chat', 'reasoning', 'coding'],
    deploymentNote: '适合成本敏感的推理、代码和中文业务分析场景。',
  },
  {
    id: 'qwen',
    displayName: '通义千问 Qwen / DashScope',
    kind: 'hosted',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    credentialHint: 'secret://llm/qwen-dashscope-api-key',
    defaultModels: ['qwen3.7-max', 'qwen3.6-plus', 'qwen-turbo'],
    capabilities: ['chat', 'reasoning', 'long_context', 'coding', 'embedding'],
    deploymentNote: '适合中文企业场景、国内云资源和通义生态集成。',
  },
  {
    id: 'doubao',
    displayName: '火山方舟 / 豆包',
    kind: 'hosted',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    credentialHint: 'secret://llm/doubao-ark-api-key',
    defaultModels: ['doubao-seed-1.6', 'doubao-seed-1.6-thinking', 'doubao-1.5-pro'],
    capabilities: ['chat', 'reasoning', 'long_context', 'tool_use'],
    deploymentNote: '适合国内业务场景、内容理解、多模态和火山方舟企业接入。',
  },
  {
    id: 'baidu-wenxin',
    displayName: '百度千帆 / 文心',
    kind: 'hosted',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'https://qianfan.baidubce.com/v2',
    credentialHint: 'secret://llm/baidu-qianfan-api-key',
    defaultModels: ['ernie-4.5', 'ernie-4.5-turbo', 'ernie-x1'],
    capabilities: ['chat', 'reasoning', 'long_context', 'embedding'],
    deploymentNote: '适合中文知识问答、企业搜索增强和百度云内模型治理。',
  },
  {
    id: 'tencent-hunyuan',
    displayName: '腾讯混元',
    kind: 'hosted',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'https://api.hunyuan.cloud.tencent.com/v1',
    credentialHint: 'secret://llm/tencent-hunyuan-api-key',
    defaultModels: ['hunyuan-turbos-latest', 'hunyuan-large', 'hunyuan-lite'],
    capabilities: ['chat', 'reasoning', 'tool_use', 'long_context'],
    deploymentNote: '适合腾讯云内企业应用、会议协作和中文业务分析。',
  },
  {
    id: 'moonshot-kimi',
    displayName: 'Moonshot Kimi',
    kind: 'hosted',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'https://api.moonshot.cn/v1',
    credentialHint: 'secret://llm/moonshot-kimi-api-key',
    defaultModels: ['kimi-k2', 'moonshot-v1-128k', 'moonshot-v1-32k'],
    capabilities: ['chat', 'reasoning', 'long_context', 'coding'],
    deploymentNote: '适合长文档阅读、中文业务文档生成和复杂上下文问答。',
  },
  {
    id: 'zhipu',
    displayName: '智谱 GLM',
    kind: 'hosted',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    credentialHint: 'secret://llm/zhipu-glm-api-key',
    defaultModels: ['glm-4.5', 'glm-4.5-air', 'glm-z1-air'],
    capabilities: ['chat', 'reasoning', 'tool_use', 'coding'],
    deploymentNote: '适合中文推理、工具调用和国产模型合规接入。',
  },
  {
    id: 'minimax',
    displayName: 'MiniMax',
    kind: 'hosted',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'https://api.minimax.chat/v1',
    credentialHint: 'secret://llm/minimax-api-key',
    defaultModels: ['MiniMax-M1', 'abab6.5s-chat', 'MiniMax-Text-01'],
    capabilities: ['chat', 'reasoning', 'long_context'],
    deploymentNote: '适合中文内容生成、客服助手和多轮对话场景。',
  },
  {
    id: 'aws-bedrock',
    displayName: 'AWS Bedrock',
    kind: 'hosted',
    protocol: 'bedrock-converse',
    defaultBaseUrl: 'https://bedrock-runtime.{region}.amazonaws.com',
    credentialHint: 'secret://llm/aws-bedrock-credentials',
    defaultModels: ['anthropic.claude-sonnet-4-6', 'amazon.nova-pro', 'meta.llama-3.3-70b-instruct'],
    capabilities: ['chat', 'reasoning', 'long_context', 'tool_use'],
    deploymentNote: '适合 AWS 账户内多模型治理、IAM 权限和私有网络接入。',
  },
  {
    id: 'openai-compatible-custom',
    displayName: 'OpenAI-compatible 自定义网关',
    kind: 'hosted',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'https://llm-gateway.example.com/v1',
    credentialHint: 'secret://llm/custom-openai-compatible-api-key',
    defaultModels: ['default-chat-model', 'default-reasoning-model'],
    capabilities: ['chat', 'reasoning', 'tool_use', 'coding', 'embedding'],
    deploymentNote: '适合企业内统一模型网关、代理层、灰度路由和私有厂商适配。',
  },
  {
    id: 'ollama',
    displayName: 'Ollama 本地模型',
    kind: 'local',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'http://localhost:11434/v1',
    credentialHint: 'secret://llm/local-ollama',
    defaultModels: ['gpt-oss:20b', 'qwen3.5', 'deepseek-r1'],
    capabilities: ['chat', 'coding', 'local_private'],
    deploymentNote: '适合本机或内网私有数据处理，默认不发送外部数据。',
  },
  {
    id: 'lm-studio',
    displayName: 'LM Studio 本地服务',
    kind: 'local',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'http://localhost:1234/v1',
    credentialHint: 'secret://llm/local-lm-studio',
    defaultModels: ['local-model'],
    capabilities: ['chat', 'coding', 'local_private'],
    deploymentNote: '适合桌面原型、人工调试和 OpenAI-compatible 本地模型验证。',
  },
  {
    id: 'vllm',
    displayName: 'vLLM / 内网开源模型',
    kind: 'local',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'http://localhost:8000/v1',
    credentialHint: 'secret://llm/local-vllm',
    defaultModels: ['qwen2.5-72b-instruct', 'llama-3.1-70b-instruct'],
    capabilities: ['chat', 'reasoning', 'coding', 'local_private'],
    deploymentNote: '适合企业内网 GPU 推理集群和统一 OpenAI-compatible 网关。',
  },
];

export const buildDefaultAgentModelRoutes = (): AgentModelRoute[] => [
  {
    id: 'discussion',
    agentWorkload: 'discussion',
    label: '频道讨论与即时插话',
    providerId: 'openai',
    model: 'gpt-5.4-mini',
    fallbackProviderId: 'qwen',
    fallbackModel: 'qwen3.6-plus',
    credentialRef: 'secret://llm/openai-api-key',
    policy: {
      allowExternalData: true,
      requiresApprovalForSensitiveData: true,
      maxOutputTokens: 2000,
    },
  },
  {
    id: 'daily_summary',
    agentWorkload: 'daily_summary',
    label: 'Daily Diff 与每日洞察',
    providerId: 'google-gemini',
    model: 'gemini-2.5-flash',
    fallbackProviderId: 'openai',
    fallbackModel: 'gpt-5.4-mini',
    credentialRef: 'secret://llm/google-gemini-api-key',
    policy: {
      allowExternalData: true,
      requiresApprovalForSensitiveData: true,
      maxOutputTokens: 3000,
    },
  },
  {
    id: 'idea_research',
    agentWorkload: 'idea_research',
    label: 'Idea 可行性调研',
    providerId: 'anthropic',
    model: 'claude-sonnet-4-6',
    fallbackProviderId: 'deepseek',
    fallbackModel: 'deepseek-v4-pro',
    credentialRef: 'secret://llm/anthropic-api-key',
    policy: {
      allowExternalData: true,
      requiresApprovalForSensitiveData: true,
      maxOutputTokens: 6000,
    },
  },
  {
    id: 'project_planning',
    agentWorkload: 'project_planning',
    label: '立项包拆解与生产计划',
    providerId: 'openai',
    model: 'gpt-5.5',
    fallbackProviderId: 'anthropic',
    fallbackModel: 'claude-sonnet-4-6',
    credentialRef: 'secret://llm/openai-api-key',
    policy: {
      allowExternalData: true,
      requiresApprovalForSensitiveData: true,
      maxOutputTokens: 5000,
    },
  },
  {
    id: 'local_private',
    agentWorkload: 'local_private',
    label: '本地敏感材料预处理',
    providerId: 'ollama',
    model: 'qwen3.5',
    credentialRef: 'secret://llm/local-ollama',
    policy: {
      allowExternalData: false,
      requiresApprovalForSensitiveData: false,
      maxOutputTokens: 2000,
    },
  },
];

const credentialIdFromSecretRef = (secretRef: string) => secretRef.replace(/^secret:\/\//, '').replace(/[^a-z0-9]+/gi, '-');

export const buildDefaultAgentModelServiceCredentials = (): AgentModelServiceCredential[] =>
  buildAgentModelProviderCatalog().map((provider) => ({
    id: credentialIdFromSecretRef(provider.credentialHint),
    metadata: {
      allowExternalData: provider.kind === 'hosted',
      providerKind: provider.kind,
    },
    providerId: provider.id,
    scopes: buildDefaultAgentModelRoutes()
      .filter((route) => route.providerId === provider.id || route.fallbackProviderId === provider.id)
      .map((route) => route.agentWorkload),
    secretRef: provider.credentialHint,
    serviceAccountId: `llm-${provider.id}`,
    status: provider.kind === 'local' ? 'configured' : 'reference_only',
  }));

export const mergeAgentModelProviderCatalog = (
  storedProviders: AgentModelProviderCatalogItem[],
  defaultProviders = buildAgentModelProviderCatalog(),
): AgentModelProviderCatalogItem[] => {
  const storedById = new Map(storedProviders.map((provider) => [provider.id, provider]));
  const defaultIds = new Set(defaultProviders.map((provider) => provider.id));
  const mergedProviders = defaultProviders.map((provider) => storedById.get(provider.id) ?? provider);
  const customProviders = storedProviders.filter((provider) => !defaultIds.has(provider.id));

  return [...mergedProviders, ...customProviders];
};

export const mergeAgentModelServiceCredentials = (
  storedCredentials: AgentModelServiceCredential[],
  defaultCredentials = buildDefaultAgentModelServiceCredentials(),
): AgentModelServiceCredential[] => {
  const firstStoredByProviderId = new Map<string, AgentModelServiceCredential>();
  for (const credential of storedCredentials) {
    if (!firstStoredByProviderId.has(credential.providerId)) {
      firstStoredByProviderId.set(credential.providerId, credential);
    }
  }

  const defaultProviderIds = new Set(defaultCredentials.map((credential) => credential.providerId));
  const usedStoredCredentialIds = new Set<string>();
  const mergedCredentials = defaultCredentials.map((credential) => {
    const storedCredential = firstStoredByProviderId.get(credential.providerId);
    if (!storedCredential) {
      return credential;
    }
    usedStoredCredentialIds.add(storedCredential.id);
    return storedCredential;
  });
  const additionalStoredCredentials = storedCredentials.filter(
    (credential) => !usedStoredCredentialIds.has(credential.id) || !defaultProviderIds.has(credential.providerId),
  );

  return [...mergedCredentials, ...additionalStoredCredentials];
};

export const resolveAgentModelRouteRuntime = ({
  credentials,
  providers,
  routes,
  workload,
}: {
  credentials: AgentModelServiceCredential[];
  providers: AgentModelProviderCatalogItem[];
  routes: AgentModelRoute[];
  workload: AgentModelWorkload;
}): AgentModelRouteRuntime => {
  const route = routes.find((item) => item.id === workload || item.agentWorkload === workload);
  if (!route) {
    throw new Error(`Agent model route ${workload} was not found.`);
  }

  const provider = providers.find((item) => item.id === route.providerId);
  if (!provider) {
    throw new Error(`Agent model provider ${route.providerId} was not found.`);
  }

  const credential = credentials.find(
    (item) => item.providerId === provider.id && item.secretRef === route.credentialRef,
  );
  if (!credential) {
    throw new Error(`Agent model credential ${route.credentialRef} was not found.`);
  }

  return {
    credential,
    provider,
    route,
  };
};

export const dryRunAgentModelRoute = async ({
  credentials,
  now,
  providers,
  request,
  routes,
}: {
  credentials: AgentModelServiceCredential[];
  now: string;
  providers: AgentModelProviderCatalogItem[];
  request: AgentModelDryRunRequest;
  routes: AgentModelRoute[];
}): Promise<AgentModelDryRunResult> => {
  try {
    const baseRoute = routes.find(
      (item) => item.id === request.workload || item.agentWorkload === request.workload,
    );
    if (!baseRoute) {
      return {
        actor: request.actor,
        checkedAt: now,
        errorCode: 'AGENT_MODEL_ROUTE_NOT_FOUND',
        errorMessage: `Agent model route ${request.workload} was not found.`,
        missingFields: ['route'],
        status: 'blocked',
        workload: request.workload,
      };
    }
    const route: AgentModelRoute = {
      ...baseRoute,
      model: request.model ?? baseRoute.model,
      providerId: request.providerId ?? baseRoute.providerId,
    };
    const provider = providers.find((item) => item.id === route.providerId);
    if (!provider) {
      return {
        actor: request.actor,
        checkedAt: now,
        errorCode: 'AGENT_MODEL_PROVIDER_NOT_FOUND',
        errorMessage: `Agent model provider ${route.providerId} was not found.`,
        missingFields: ['provider'],
        model: route.model,
        providerId: route.providerId,
        status: 'blocked',
        workload: route.agentWorkload,
      };
    }
    const credential =
      credentials.find((item) => item.providerId === provider.id && item.secretRef === route.credentialRef) ??
      credentials.find((item) => item.providerId === provider.id);
    const missingFields = [
      ...(credential ? [] : ['credential']),
      ...(credential && credential.status !== 'configured' ? ['resolvedSecret'] : []),
    ];

    return {
      actor: request.actor,
      baseUrl: provider.defaultBaseUrl,
      checkedAt: now,
      credentialRef: credential?.secretRef ?? route.credentialRef,
      missingFields,
      model: route.model,
      providerId: provider.id,
      status: missingFields.length > 0 ? 'not_configured' : 'ready',
      workload: route.agentWorkload,
    };
  } catch (error) {
    return {
      actor: request.actor,
      checkedAt: now,
      errorCode: 'AGENT_MODEL_DRY_RUN_FAILED',
      errorMessage: error instanceof Error ? error.message : 'Agent model dry-run failed.',
      missingFields: [],
      status: 'failed',
      workload: request.workload,
    };
  }
};

export const summarizeAgentModelProviderCatalog = (catalog: AgentModelProviderCatalogItem[]) => ({
  hostedCount: catalog.filter((provider) => provider.kind === 'hosted').length,
  localCount: catalog.filter((provider) => provider.kind === 'local').length,
  openAiCompatibleCount: catalog.filter((provider) => provider.protocol === 'openai-compatible').length,
  total: catalog.length,
});
