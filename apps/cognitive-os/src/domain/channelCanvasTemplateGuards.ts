import {
  isFixedProjectBrdTemplateBlock,
  isProjectBrdCanvas,
} from './channelCanvasTemplates';
import type {
  ChannelCanvas,
  ChannelCanvasBlock,
} from './types';

export type ChannelCanvasBlockDeletionDecision =
  | {
      allowed: true;
    }
  | {
      allowed: false;
      message: string;
      reasonCode: 'PROJECT_BRD_FIXED_TEMPLATE_BLOCK';
    };

export const projectBrdFixedBlockDeletionMessage =
  '项目立项模板固定块不能删除，可编辑内容或新增补充块。';

export const evaluateChannelCanvasBlockDeletion = ({
  block,
  canvas,
}: {
  block: Pick<ChannelCanvasBlock, 'sourceRefs'>;
  canvas: Pick<ChannelCanvas, 'sourceRefs'>;
}): ChannelCanvasBlockDeletionDecision => {
  if (isProjectBrdCanvas(canvas) && isFixedProjectBrdTemplateBlock(block)) {
    return {
      allowed: false,
      message: projectBrdFixedBlockDeletionMessage,
      reasonCode: 'PROJECT_BRD_FIXED_TEMPLATE_BLOCK',
    };
  }

  return {
    allowed: true,
  };
};
