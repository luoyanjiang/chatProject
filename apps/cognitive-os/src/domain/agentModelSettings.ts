export type AgentModelProviderKind = 'hosted' | 'local';
export type AgentModelProviderProtocol = 'openai-compatible' | 'anthropic-messages' | 'gemini-native';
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

export const summarizeAgentModelProviderCatalog = (catalog: AgentModelProviderCatalogItem[]) => ({
  hostedCount: catalog.filter((provider) => provider.kind === 'hosted').length,
  localCount: catalog.filter((provider) => provider.kind === 'local').length,
  openAiCompatibleCount: catalog.filter((provider) => provider.protocol === 'openai-compatible').length,
  total: catalog.length,
});
