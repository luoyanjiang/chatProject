import type {
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelList,
  ChannelListItem,
  ChannelTemplateKind,
} from './types';

export interface MaterializeChannelWorkArtifactsInput {
  actorId: string;
  channelId: string;
  now: string;
  sourceRefs?: string[];
  templateKind: ChannelTemplateKind;
}

export interface MaterializedChannelWorkArtifacts {
  canvases: ChannelCanvas[];
  canvasBlocks: ChannelCanvasBlock[];
  lists: ChannelList[];
  listItems: ChannelListItem[];
}

const uniqueStrings = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

const baseCanvas = ({
  actorId,
  channelId,
  now,
  purpose,
  sourceRefs,
  title,
}: {
  actorId: string;
  channelId: string;
  now: string;
  purpose: ChannelCanvas['purpose'];
  sourceRefs: string[];
  title: string;
}): ChannelCanvas => ({
  id: `canvas-${channelId}-${purpose}`,
  channelId,
  createdAt: now,
  createdBy: actorId,
  purpose,
  sourceRefs,
  status: 'active',
  title,
  updatedAt: now,
});

const canvasBlock = ({
  actorId,
  body,
  canvasId,
  channelId,
  kind,
  now,
  order,
  sourceRefs,
  title,
}: {
  actorId: string;
  body: string;
  canvasId: string;
  channelId: string;
  kind: ChannelCanvasBlock['kind'];
  now: string;
  order: number;
  sourceRefs: string[];
  title: string;
}): ChannelCanvasBlock => ({
  id: `canvas-block-${canvasId}-${order}`,
  body,
  canvasId,
  channelId,
  createdAt: now,
  createdBy: actorId,
  kind,
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order,
  sourceRefs,
  title,
  updatedAt: now,
});

const list = ({
  actorId,
  channelId,
  fields,
  kind,
  now,
  sourceRefs,
  title,
}: Pick<ChannelList, 'channelId' | 'fields' | 'kind' | 'sourceRefs' | 'title'> & {
  actorId: string;
  now: string;
}): ChannelList => ({
  id: `list-${channelId}-${kind}`,
  channelId,
  createdAt: now,
  createdBy: actorId,
  fields,
  kind,
  sourceRefs,
  status: 'active',
  title,
  updatedAt: now,
});

const empty = (): MaterializedChannelWorkArtifacts => ({
  canvasBlocks: [],
  canvases: [],
  listItems: [],
  lists: [],
});

export function materializeChannelWorkArtifactsForTemplate({
  actorId,
  channelId,
  now,
  sourceRefs = [],
  templateKind,
}: MaterializeChannelWorkArtifactsInput): MaterializedChannelWorkArtifacts {
  const refs = uniqueStrings([`channel:${channelId}`, `template:${templateKind}`, ...sourceRefs]);

  if (templateKind === 'opportunity_discovery') {
    const canvas = baseCanvas({
      actorId,
      channelId,
      now,
      purpose: 'opportunity_discovery',
      sourceRefs: refs,
      title: '机会发现画布',
    });
    const signalList = list({
      actorId,
      channelId,
      fields: [
        { id: 'source', label: '来源', type: 'text', required: true },
        { id: 'confidence', label: '置信度', type: 'number' },
        { id: 'owner', label: '负责人', type: 'user' },
        { id: 'status', label: '状态', type: 'status', options: ['new', 'triaging', 'promoted', 'rejected'] },
      ],
      kind: 'signal_tracker',
      now,
      sourceRefs: refs,
      title: '信号追踪表',
    });

    return {
      canvasBlocks: [
        canvasBlock({
          actorId,
          body: '收集频道消息、外部扫描和知识库回调中的弱信号，按证据强度和业务影响推进。',
          canvasId: canvas.id,
          channelId,
          kind: 'note',
          now,
          order: 1,
          sourceRefs: refs,
          title: '发现范围',
        }),
        canvasBlock({
          actorId,
          body: '把重复信号合并为 Opportunity 前，需要保留原始来源和权限边界。',
          canvasId: canvas.id,
          channelId,
          kind: 'evidence',
          now,
          order: 2,
          sourceRefs: refs,
          title: '证据规则',
        }),
      ],
      canvases: [canvas],
      listItems: [],
      lists: [signalList],
    };
  }

  if (templateKind === 'idea_validation') {
    const canvas = baseCanvas({
      actorId,
      channelId,
      now,
      purpose: 'idea_validation',
      sourceRefs: refs,
      title: 'Idea 验证画布',
    });
    const experimentList = list({
      actorId,
      channelId,
      fields: [
        { id: 'hypothesis', label: '假设', type: 'text', required: true },
        { id: 'metric', label: '成功指标', type: 'text', required: true },
        { id: 'owner', label: '负责人', type: 'user' },
        { id: 'status', label: '状态', type: 'status', options: ['planned', 'running', 'done', 'blocked'] },
      ],
      kind: 'experiment_tracker',
      now,
      sourceRefs: refs,
      title: '验证实验表',
    });
    const decisionList = list({
      actorId,
      channelId,
      fields: [
        { id: 'decision', label: '决策', type: 'text', required: true },
        { id: 'risk', label: '风险等级', type: 'select', options: ['L0', 'L1', 'L2', 'L3', 'L4'] },
        { id: 'owner', label: '负责人', type: 'user' },
        { id: 'status', label: '状态', type: 'status', options: ['draft', 'approved', 'rejected'] },
      ],
      kind: 'decision_tracker',
      now,
      sourceRefs: refs,
      title: '验证决策表',
    });

    return {
      canvasBlocks: [
        canvasBlock({
          actorId,
          body: '明确待验证假设、目标用户、关键证据和退出标准。',
          canvasId: canvas.id,
          channelId,
          kind: 'assumption',
          now,
          order: 1,
          sourceRefs: refs,
          title: '验证假设',
        }),
        canvasBlock({
          actorId,
          body: '实验完成后将结论同步回 Idea 证据、风险和项目立项包。',
          canvasId: canvas.id,
          channelId,
          kind: 'experiment',
          now,
          order: 2,
          sourceRefs: refs,
          title: '实验闭环',
        }),
      ],
      canvases: [canvas],
      listItems: [],
      lists: [experimentList, decisionList],
    };
  }

  return empty();
}
