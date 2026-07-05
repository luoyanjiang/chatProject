import type { ChannelCanvasBlock, ChannelCanvasRoleAgentKey } from '../domain/types';

export type { ChannelCanvasRoleAgentKey } from '../domain/types';

export const channelCanvasDefaultBlockTitleByKind: Record<ChannelCanvasBlock['kind'], string> = {
  assumption: '无标题假设',
  attachment: '附件',
  decision: '无标题决策',
  evidence: '无标题证据',
  experiment: '无标题实验',
  image: '图片',
  list_ref: 'List',
  note: '',
  package_ref: '无标题立项引用',
};

export const createUiTemporalIdPart = () => Date.now();

export const channelCanvasRoleAgentProfiles: Record<
  ChannelCanvasRoleAgentKey,
  {
    focus: string;
    label: string;
    prompt: string;
    title: string;
  }
> = {
  architect: {
    focus: '补充系统边界、依赖、集成风险、扩展性和技术约束',
    label: '架构师 Agent',
    prompt: '请从架构师视角检查方案是否存在系统边界不清、依赖不可控、数据流缺口或非功能风险。',
    title: '架构师 Agent 产出',
  },
  data_analyst: {
    focus: '补充指标口径、数据来源、实验设计、样本量和验证方法',
    label: '数据分析师 Agent',
    prompt: '请从数据分析师视角补齐度量体系、归因方式、数据可得性和实验判断标准。',
    title: '数据分析师 Agent 产出',
  },
  developer: {
    focus: '补充实现路径、接口契约、边界用例、测试点和交付风险',
    label: '开发工程师 Agent',
    prompt: '请从开发工程师视角拆解可实现性、工程依赖、测试覆盖和上线风险。',
    title: '开发工程师 Agent 产出',
  },
  product_manager: {
    focus: '补充用户、场景、成功指标和决策口径',
    label: '产品经理 Agent',
    prompt: '请从产品经理视角补齐目标用户、关键场景、价值假设、成功指标和决策口径。',
    title: '产品经理 Agent 产出',
  },
  ued: {
    focus: '补充用户旅程、信息架构、关键交互、可用性风险和验收体验',
    label: 'UED Agent',
    prompt: '请从 UED 视角检查信息架构、交互负担、视觉层级和关键路径体验。',
    title: 'UED Agent 产出',
  },
};

export const channelCanvasRoleAgentKeys: ChannelCanvasRoleAgentKey[] = [
  'product_manager',
  'data_analyst',
  'ued',
  'architect',
  'developer',
];

/** 文档场景默认 Agent（清单首位）：选区 AI 改写、空行 Ask AI 等未显式选角色的入口使用。 */
export const channelCanvasDefaultDocumentAgentKey: ChannelCanvasRoleAgentKey = channelCanvasRoleAgentKeys[0];

export const normalizeChannelDocumentTitle = (title: string) => title.replaceAll('Canvas', '文档').replaceAll('画布', '文档');

export const formatChannelDocumentTitle = (title: string | undefined, fallback = '未命名文档') => {
  const normalizedTitle = title?.trim();
  return normalizedTitle ? normalizeChannelDocumentTitle(normalizedTitle) : fallback;
};
