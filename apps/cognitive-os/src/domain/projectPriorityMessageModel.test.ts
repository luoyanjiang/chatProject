import { describe, expect, it } from 'vitest';
import type { ChannelMessage } from './types';
import {
  buildLatestProjectEffectRecapByTitle,
  extractProjectEffectRecap,
  extractProjectEffectRecapConfirmation,
  extractProjectMessageSection,
  getLeadingPollOption,
  stripProjectMessageMarkupToText,
} from './projectPriorityMessageModel';

const createMessage = (overrides: Partial<ChannelMessage> = {}): ChannelMessage => ({
  authorId: 'member-owner',
  authorKind: 'human',
  authorName: '项目 Owner',
  authorRole: '项目负责人',
  channelId: 'channel-project-owned-cars',
  content: '',
  createdAt: '2026-06-28T09:00:00.000Z',
  id: 'message-1',
  kind: 'message',
  ...overrides,
});

describe('projectPriorityMessageModel', () => {
  it('strips message markup into plain text lines', () => {
    expect(stripProjectMessageMarkupToText('<p>效果内容</p><br/>转化率 +12%&nbsp;&amp; 稳定')).toBe(
      ' 效果内容\n\n转化率 +12% & 稳定',
    );
  });

  it('extracts a named section until the next section title', () => {
    const content = ['项目效果回收：自营收车', '', '效果内容', '转化率 +12%', '样本 2000 单', '', '对比目标', '原目标 +8%'].join('\n');

    expect(extractProjectMessageSection(content, '效果内容')).toBe('转化率 +12%\n样本 2000 单');
    expect(extractProjectMessageSection(content, '不存在的节')).toBeUndefined();
  });

  it('extracts effect recap with optional analysis link', () => {
    const recap = extractProjectEffectRecap(
      createMessage({
        content: ['项目效果回收：自营收车', '', '效果内容', '转化率 +12%', '分析链接：https://analytics.local/p1'].join('\n'),
      }),
    );

    expect(recap).toEqual({
      link: 'https://analytics.local/p1',
      messageId: 'message-1',
      projectTitle: '自营收车',
      summary: '转化率 +12%',
    });
  });

  it('reads poll confirmations only from the matching poll title', () => {
    const confirmation = extractProjectEffectRecapConfirmation(
      createMessage({
        content: '项目效果回收：自营收车\n\n效果内容\n转化率 +12%',
        poll: {
          id: 'poll-1',
          options: [
            { id: 'option-1', label: '效果已确认', voterIds: ['member-owner', 'member-pmo'] },
            { id: 'option-2', label: '数据需补充', voterIds: [] },
          ],
          selectionMode: 'single',
          title: '效果回收确认',
        },
      }),
    );

    expect(confirmation).toMatchObject({ statusLabel: '效果已确认', voteCount: 2 });
    expect(confirmation?.actionLabel).toContain('可继续生成复盘文档');
    expect(
      extractProjectEffectRecapConfirmation(createMessage({ content: '项目效果回收：自营收车' })),
    ).toBeUndefined();
  });

  it('keeps only the latest recap per project title and picks leading poll options', () => {
    const older = createMessage({
      content: '项目效果回收：自营收车\n\n效果内容\n旧数据',
      createdAt: '2026-06-20T09:00:00.000Z',
      id: 'message-old',
    });
    const newer = createMessage({
      content: '项目效果回收：自营收车\n\n效果内容\n新数据',
      createdAt: '2026-06-28T09:00:00.000Z',
      id: 'message-new',
    });

    const recapByTitle = buildLatestProjectEffectRecapByTitle([newer, older]);
    expect(recapByTitle.get('自营收车')?.messageId).toBe('message-new');

    expect(getLeadingPollOption(undefined)).toBeUndefined();
    expect(
      getLeadingPollOption(
        createMessage({
          poll: {
            id: 'poll-1',
            options: [
              { id: 'option-1', label: '通过', voterIds: ['a'] },
              { id: 'option-2', label: '退回修改', voterIds: ['b', 'c'] },
            ],
            selectionMode: 'single',
            title: '任意投票',
          },
        }),
      )?.label,
    ).toBe('退回修改');
  });
});
