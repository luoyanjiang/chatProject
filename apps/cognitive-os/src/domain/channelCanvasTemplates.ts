import { createManualChannelCanvas } from './channelWorkArtifacts';
import { fixedProjectBrdSections } from './projectChannelGovernance';
import type {
  ChannelCanvas,
  ChannelCanvasBlock,
} from './types';

export type ChannelCanvasTemplateId = 'opportunity_brief' | 'decision_record' | 'project_brd' | 'retro_note';

export const projectBrdTemplateSourceRef = 'template:channel_canvas:project_brd';
export const projectBrdTemplateBlockSourceRefPrefix = 'template_block:channel_canvas:project_brd:';
export const projectBrdSubmittedSourceRef = 'project_initiation:submitted';

export interface ChannelCanvasTemplate {
  blocks: Array<{
    body: string;
    kind: ChannelCanvasBlock['kind'];
    title: string;
  }>;
  description: string;
  directoryPath: string[];
  id: ChannelCanvasTemplateId;
  purpose: ChannelCanvas['purpose'];
  title: string;
}

export interface ChannelCanvasTemplateCreationInput {
  actorId: string;
  channelId: string;
  now: string;
  templateId: ChannelCanvasTemplateId;
}

export interface ChannelCanvasTemplateCreationResult {
  blocks: ChannelCanvasBlock[];
  canvas: ChannelCanvas;
  template: ChannelCanvasTemplate;
}

export const channelCanvasTemplates: readonly ChannelCanvasTemplate[] = [
  {
    blocks: [
      {
        body: '一句话定义机会、目标用户、当前触发信号和需要验证的关键判断。',
        kind: 'note',
        title: '机会摘要',
      },
      {
        body: '列出已有证据、缺口证据、风险信号和需要补充的来源。',
        kind: 'evidence',
        title: '证据与缺口',
      },
      {
        body: '写清最小验证动作、成功指标、owner 和下一次复盘时间。',
        kind: 'experiment',
        title: '验证计划',
      },
    ],
    description: '把松散讨论整理为机会判断、证据缺口和验证动作。',
    directoryPath: ['频道文档', '机会档案'],
    id: 'opportunity_brief',
    purpose: 'opportunity_discovery',
    title: '机会 Brief',
  },
  {
    blocks: [
      {
        body: '记录待决事项、可选方案、约束条件和决策时限。',
        kind: 'decision',
        title: '决策问题',
      },
      {
        body: '对比方案收益、风险、依赖和需要升级的治理问题。',
        kind: 'evidence',
        title: '方案与依据',
      },
      {
        body: '写入结论、批准人、后续交接对象和需要追踪的指标。',
        kind: 'decision',
        title: '结论与后续',
      },
    ],
    description: '沉淀决策问题、选项、依据和后续交接口径。',
    directoryPath: ['频道文档', '决策记录'],
    id: 'decision_record',
    purpose: 'custom',
    title: '决策记录',
  },
  {
    blocks: fixedProjectBrdSections.map((section, index) => ({
      body: `${section.prompt}\n\nAI 可根据频道讨论、已有 Canvas 文档、List、数据分析、用户调研、市场调研和竞对调研辅助补齐。本模板块为项目立项固定块，不建议删除。`,
      kind: (index === 3 ? 'evidence' : index === 9 ? 'experiment' : index === 10 ? 'assumption' : 'note') as ChannelCanvasBlock['kind'],
      title: section.title,
    })),
    description: '在项目频道 Canvas 中沉淀业务需求文档，提交后映射到项目管理频道立项池。',
    directoryPath: ['频道文档', '项目立项'],
    id: 'project_brd',
    purpose: 'custom',
    title: '项目业务需求文档',
  },
  {
    blocks: [
      {
        body: '概述上线、活动或项目结果，并标注目标与实际差异。',
        kind: 'note',
        title: '结果摘要',
      },
      {
        body: '记录有效做法、异常信号、客户反馈和数据证据。',
        kind: 'evidence',
        title: '学习证据',
      },
      {
        body: '提炼改进项、owner、时限，以及需要反馈给 OntoCore 或 DeliveryHub 的学习建议。',
        kind: 'package_ref',
        title: '改进行动',
      },
    ],
    description: '把结果、证据和改进行动压缩成可回流的复盘材料。',
    directoryPath: ['频道文档', '复盘'],
    id: 'retro_note',
    purpose: 'post_launch_review',
    title: '复盘笔记',
  },
];

const uniqueStrings = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

export function isProjectBrdCanvas(canvas?: Pick<ChannelCanvas, 'sourceRefs'>): boolean {
  return Boolean(canvas?.sourceRefs.includes(projectBrdTemplateSourceRef));
}

export function isFixedProjectBrdTemplateBlock(block: Pick<ChannelCanvasBlock, 'sourceRefs'>): boolean {
  return block.sourceRefs.some((sourceRef) => sourceRef.startsWith(projectBrdTemplateBlockSourceRefPrefix));
}

export function findChannelCanvasTemplate(templateId: ChannelCanvasTemplateId) {
  return channelCanvasTemplates.find((template) => template.id === templateId);
}

export function createChannelCanvasFromTemplate({
  actorId,
  channelId,
  now,
  templateId,
}: ChannelCanvasTemplateCreationInput): ChannelCanvasTemplateCreationResult | undefined {
  const template = findChannelCanvasTemplate(templateId);
  if (!template) {
    return undefined;
  }

  const { canvas, firstBlock } = createManualChannelCanvas({
    actorId,
    channelId,
    now,
  });
  const sourceRefs = uniqueStrings([
    ...canvas.sourceRefs,
    `channel:${channelId}`,
    template.id === 'project_brd' ? projectBrdTemplateSourceRef : `template:channel_canvas:${template.id}`,
  ]);
  const templatedCanvas: ChannelCanvas = {
    ...canvas,
    directoryPath: template.directoryPath,
    purpose: template.purpose,
    sourceRefs,
    title: template.title,
  };
  const blocks = template.blocks.map((templateBlock, index): ChannelCanvasBlock => {
    const baseBlock = index === 0
      ? firstBlock
      : {
          ...firstBlock,
          id: `canvas-block-${canvas.id}-template-${index + 1}`,
        };

    return {
      ...baseBlock,
      body: templateBlock.body,
      kind: templateBlock.kind,
      order: index + 1,
      sourceRefs: uniqueStrings([
        ...sourceRefs,
        `canvas:${canvas.id}`,
        template.id === 'project_brd'
          ? `${projectBrdTemplateBlockSourceRefPrefix}${index + 1}`
          : `template_block:channel_canvas:${template.id}:${index + 1}`,
      ]),
      title: templateBlock.title,
      updatedAt: now,
    };
  });

  return {
    blocks,
    canvas: templatedCanvas,
    template,
  };
}
