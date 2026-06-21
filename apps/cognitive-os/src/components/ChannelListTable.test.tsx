/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ChannelList, ChannelListItem, ChannelWorkspace } from '../domain/types';
import { ChannelListsSurface } from './ChannelListsSurface';

type TestListItemComment = {
  id: string;
  authorLabel?: string;
  createdAt: string;
  text: string;
};

type TestListItemPatch = Partial<Pick<ChannelListItem, 'status' | 'title'>> & {
  comments?: TestListItemComment[];
  fieldValues?: ChannelListItem['fieldValues'];
};

const buildList = (): ChannelList => ({
  channelId: 'channel-sales',
  createdAt: '2026-06-20T08:00:00.000Z',
  createdBy: 'member-sales-owner',
  fields: [
    { id: 'hypothesis', label: '假设', required: true, type: 'text' },
    { id: 'owner', label: '负责人', type: 'user' },
    { id: 'status', label: '状态', options: ['planned', 'review', 'running', 'done'], type: 'status' },
  ],
  id: 'list-growth',
  kind: 'experiment_tracker',
  sourceRefs: ['channel:channel-sales'],
  status: 'active',
  title: '增长实验表',
  updatedAt: '2026-06-20T08:00:00.000Z',
});

const buildWorkspace = (items: ChannelListItem[], list: ChannelList = buildList()): ChannelWorkspace => ({
  admins: [
    {
      channelId: 'channel-sales',
      id: 'member-sales-owner',
      isAdmin: true,
      kind: 'human',
      name: '销售负责人',
      presence: 'online',
      role: 'Owner',
    },
  ],
  aiParticipants: [],
  canvasBlocks: [],
  canvases: [],
  channel: {
    aiMode: '协作',
    id: 'channel-sales',
    members: 2,
    name: '增长机会',
    status: 'Active',
    summary: '跟进增长机会信号',
    type: '项目型',
  },
  contextMetrics: {
    actions: 0,
    diffs: 0,
    participants: 2,
    topics: 0,
  },
  discussions: [],
  huddleNotes: [],
  listItems: items,
  lists: [list],
  messages: [],
  participants: [
    {
      channelId: 'channel-sales',
      id: 'member-sales-analyst',
      kind: 'human',
      name: '销售分析师',
      presence: 'online',
      role: 'Analyst',
    },
  ],
  pinnedItems: [],
  relatedActions: [],
  relatedDiffs: [],
  relatedTopics: [],
  smartLinks: [],
  threads: [],
});

const buildItem = (patch: Partial<ChannelListItem> = {}): ChannelListItem =>
  ({
    channelId: 'channel-sales',
    comments: [
      {
        authorLabel: '销售分析师',
        createdAt: '2026-06-20T08:30:00.000Z',
        id: 'comment-existing',
        text: '客户访谈摘要',
      },
    ],
    createdAt: '2026-06-20T08:10:00.000Z',
    createdBy: 'member-sales-owner',
    fieldValues: {
      hypothesis: '补齐 ROI 证据',
      owner: 'Alice',
      status: 'planned',
      ...(patch.fieldValues ?? {}),
    },
    id: 'item-roi-evidence',
    linkedIdeaIds: ['idea-roi'],
    linkedSignalIds: [],
    listId: 'list-growth',
    order: 1,
    sourceRefs: ['message:message-roi', 'external:https://example.com/roi'],
    status: 'open',
    title: '补齐 ROI 证据',
    updatedAt: '2026-06-20T08:10:00.000Z',
    ...patch,
  }) as ChannelListItem;

function StatefulListHarness({
  initialItems = [buildItem()],
  initialList = buildList(),
}: {
  initialItems?: ChannelListItem[];
  initialList?: ChannelList;
}) {
  const [items, setItems] = useState<ChannelListItem[]>(initialItems);
  const [list, setList] = useState<ChannelList>(initialList);

  return (
    <ChannelListsSurface
      workspace={buildWorkspace(items, list)}
      onCreateItem={() => undefined}
      onCreateList={() => undefined}
      onDeleteItem={() => undefined}
      onUpdateItem={(itemId, patch) => {
        const nextPatch = patch as TestListItemPatch;
        setItems((current) =>
          current.map((item) =>
            item.id === itemId
              ? ({
                  ...item,
                  ...('status' in nextPatch && nextPatch.status ? { status: nextPatch.status } : {}),
                  ...('title' in nextPatch ? { title: nextPatch.title ?? '' } : {}),
                  ...(nextPatch.comments ? { comments: nextPatch.comments } : {}),
                  fieldValues: nextPatch.fieldValues ? { ...item.fieldValues, ...nextPatch.fieldValues } : item.fieldValues,
                } as ChannelListItem)
              : item,
          ),
        );
      }}
      onUpdateList={(_listId, patch) => {
        setList((current) => ({ ...current, ...patch }));
      }}
    />
  );
}

describe('ChannelListTable detail drawer', () => {
  afterEach(() => {
    cleanup();
  });

  it('opens a compact List item detail drawer with source refs and comments', async () => {
    render(<StatefulListHarness />);

    await userEvent.click(screen.getByRole('button', { name: '打开项目详情：补齐 ROI 证据' }));

    const drawer = await screen.findByRole('complementary', { name: /List item detail/ });
    expect(within(drawer).getByText('补齐 ROI 证据')).toBeTruthy();
    expect(within(drawer).getByText('message:message-roi')).toBeTruthy();
    expect(within(drawer).getByText('external:https://example.com/roi')).toBeTruthy();
    expect(within(drawer).getByText('客户访谈摘要')).toBeTruthy();
    expect(within(drawer).getByDisplayValue('Alice')).toBeTruthy();
    expect(within(drawer).getByLabelText('List item comment')).toBeTruthy();
  });

  it('adds a List item comment without replacing field editing', async () => {
    render(<StatefulListHarness />);

    await userEvent.click(screen.getByRole('button', { name: '打开项目详情：补齐 ROI 证据' }));
    const drawer = await screen.findByRole('complementary', { name: /List item detail/ });
    await userEvent.type(within(drawer).getByLabelText('List item comment'), '需要补一张结论图');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Add comment' }));

    expect(await within(drawer).findByText('需要补一张结论图')).toBeTruthy();

    const tableStatusSelect = screen.getByLabelText('编辑状态：补齐 ROI 证据') as HTMLSelectElement;
    await userEvent.selectOptions(tableStatusSelect, 'running');

    expect((screen.getByLabelText('编辑状态：补齐 ROI 证据') as HTMLSelectElement).value).toBe('running');
    expect(within(drawer).getByText('需要补一张结论图')).toBeTruthy();
  });

  it('opens a contextual List Agent card from item detail with folded feedback receipts', async () => {
    render(<StatefulListHarness />);

    await userEvent.click(screen.getByRole('button', { name: '打开项目详情：补齐 ROI 证据' }));
    const drawer = await screen.findByRole('complementary', { name: /List item detail/ });
    expect(within(drawer).queryByRole('article', { name: /Agent 输出/ })).toBeNull();

    await userEvent.click(within(drawer).getByRole('button', { name: 'Ask Agent' }));

    const outputCard = await within(drawer).findByRole('article', {
      name: 'Agent 输出：List Agent 建议 · 补齐 ROI 证据',
    });
    expect(within(outputCard).getByText('List Agent')).toBeTruthy();
    expect(within(outputCard).getByText('基于增长实验表的补齐 ROI 证据，建议优先补齐证据缺口、负责人和下一步。')).toBeTruthy();
    await userEvent.click(within(outputCard).getByRole('button', { name: '查看详情' }));
    expect(within(outputCard).getByText('List：增长实验表')).toBeTruthy();
    expect(within(outputCard).getByText('list:list-growth')).toBeTruthy();
    expect(within(outputCard).getByText('list-item:item-roi-evidence')).toBeTruthy();
    expect(within(outputCard).getByText('message:message-roi')).toBeTruthy();

    await userEvent.click(within(outputCard).getByRole('button', { name: '评价与改进' }));
    await userEvent.click(within(outputCard).getByRole('button', { name: '评价：采纳' }));
    expect(within(outputCard).getByText('Agent 反馈已记录')).toBeTruthy();

    await userEvent.click(within(outputCard).getByRole('button', { name: '推荐此 Agent' }));
    expect(within(outputCard).getByText('Agent 推荐已记录')).toBeTruthy();

    await userEvent.type(within(outputCard).getByRole('textbox', { name: '改进建议' }), '补充竞品反证');
    await userEvent.click(within(outputCard).getByRole('button', { name: '提交改进建议' }));
    expect(within(outputCard).getByText('Agent 改进建议已记录')).toBeTruthy();
  });

  it('switches between saved List views without losing field edits', async () => {
    const list = {
      ...buildList(),
      activeViewId: 'active',
      views: [
        { filter: 'all', id: 'active', title: 'Active' },
        { fieldFilters: { status: 'review' }, filter: 'all', id: 'review', title: 'Review' },
      ],
    } as ChannelList;
    const reviewItem = buildItem({
      fieldValues: {
        hypothesis: '复核试点名单',
        owner: 'Bob',
        status: 'review',
      },
      id: 'item-review-pilot',
      order: 2,
      sourceRefs: ['message:message-review'],
      title: '复核试点名单',
    });

    render(<StatefulListHarness initialItems={[buildItem(), reviewItem]} initialList={list} />);

    await userEvent.click(screen.getByRole('tab', { name: 'Review' }));
    expect(screen.getByDisplayValue('复核试点名单')).toBeTruthy();
    expect(screen.queryByDisplayValue('补齐 ROI 证据')).toBeNull();

    await userEvent.clear(screen.getByLabelText('编辑负责人：复核试点名单'));
    await userEvent.type(screen.getByLabelText('编辑负责人：复核试点名单'), 'Carol');
    await userEvent.click(screen.getByRole('tab', { name: 'Active' }));

    expect(screen.getByDisplayValue('复核试点名单')).toBeTruthy();
    expect(screen.getByDisplayValue('Carol')).toBeTruthy();
    expect(screen.getByDisplayValue('补齐 ROI 证据')).toBeTruthy();
  });
});
