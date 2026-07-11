/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectInitiationSnapshot } from '../domain/projectChannelGovernance';
import type { ChannelList, ChannelListItem, ChannelMessage, IdeaRecord, Opportunity } from '../domain/types';
import { ProjectPriorityWorkbench } from './ProjectPriorityWorkbench';

afterEach(() => {
  cleanup();
});

// #5：项目总览默认只展示「组合健康 + 需关注 + 组合表」，PMO 雷达 / 治理节奏 / 会前议程 / P1 / P2 /
// 自动化等治理看板收进默认折叠、按需展开的「治理与运营工具」抽屉。查询这些看板前先展开它。
const expandOverviewGovernance = async (
  user: ReturnType<typeof userEvent.setup>,
  workbench: HTMLElement,
): Promise<void> => {
  await user.click(within(workbench).getByRole('button', { name: '治理与运营工具' }));
};

const createSubmittedInitiationSnapshot = (
  overrides: Partial<ProjectInitiationSnapshot> = {},
): ProjectInitiationSnapshot => ({
  auditId: 'audit-initiation-channel-project-owned-cars-2026-06-24T09-00-00-000Z',
  brdDocumentId: 'brd-channel-project-owned-cars',
  brdVersion: 1,
  committeeReviewerIds: ['member-pmo', 'member-tech-lead'],
  evidenceRefs: ['canvas:project-brd-channel-project-owned-cars'],
  id: 'initiation-channel-project-owned-cars-2026-06-24T09-00-00-000Z',
  involvedDomainIds: ['channel-owned'],
  milestones: ['M1 方案评审', 'M2 灰度上线'],
  ownerId: 'member-owner',
  partnerIds: ['member-product'],
  projectChannelId: 'channel-project-owned-cars',
  projectTitle: '自营收车',
  projectType: 'scale_growth',
  resourceEstimate: '产品 1、研发 3、测试 1',
  status: 'submitted',
  submittedAt: '2026-06-24T09:00:00.000Z',
  submittedBy: 'member-owner',
  ...overrides,
});

const createReviewSignalsForSnapshot = (
  snapshot: ProjectInitiationSnapshot,
  voteOptions = [
    { label: '通过', votes: 1 },
    { label: '有条件通过', votes: 0 },
    { label: '退回修改', votes: 0 },
    { label: '不通过', votes: 0 },
  ],
  myVoteOptionLabel?: string,
) => ({
  [snapshot.id]: {
    leadingVoteOptionLabel: voteOptions.toSorted((left, right) => right.votes - left.votes)[0]?.label,
    messageId: `message-${snapshot.id}`,
    myVoteOptionLabel,
    totalVotes: voteOptions.reduce((sum, option) => sum + option.votes, 0),
    voteOptions,
  },
});

const createProjectRequirementList = (channelId = 'channel-project-owned-cars'): ChannelList => ({
  channelId,
  createdAt: '2026-06-24T10:00:00.000Z',
  createdBy: 'member-owner',
  fields: [
    { id: 'title', label: '标题', required: true, type: 'text' },
    { id: 'key', label: 'Key', required: true, type: 'text' },
    { id: 'status', label: '状态', required: true, type: 'status' },
  ],
  id: `list-${channelId}-requirements`,
  kind: 'custom',
  sourceRefs: [`project-requirements:${channelId}`],
  status: 'active',
  title: '自营收车 需求 List',
  updatedAt: '2026-06-24T10:00:00.000Z',
  updatedBy: 'member-owner',
});

const createProjectRequirementItems = (listId = 'list-channel-project-owned-cars-requirements'): ChannelListItem[] => [
  {
    channelId: 'channel-project-owned-cars',
    createdAt: '2026-06-24T10:00:00.000Z',
    createdBy: 'member-owner',
    fieldValues: { key: 'OWN-REQ-001', status: 'done', title: '车源数据聚合' },
    id: 'item-owned-req-001',
    linkedIdeaIds: [],
    linkedSignalIds: [],
    listId,
    order: 1,
    sourceRefs: ['project-requirement:OWN-REQ-001'],
    status: 'done',
    title: '车源数据聚合',
    updatedAt: '2026-06-24T10:00:00.000Z',
  },
  {
    channelId: 'channel-project-owned-cars',
    createdAt: '2026-06-24T10:00:00.000Z',
    createdBy: 'member-owner',
    fieldValues: { key: 'OWN-REQ-002', status: 'done', title: '高价值评分规则' },
    id: 'item-owned-req-002',
    linkedIdeaIds: [],
    linkedSignalIds: [],
    listId,
    order: 2,
    sourceRefs: ['project-requirement:OWN-REQ-002'],
    status: 'done',
    title: '高价值评分规则',
    updatedAt: '2026-06-24T10:00:00.000Z',
  },
  {
    channelId: 'channel-project-owned-cars',
    createdAt: '2026-06-24T10:00:00.000Z',
    createdBy: 'member-owner',
    fieldValues: { key: 'OWN-REQ-003', status: 'open', title: '门店负责人确认 List' },
    id: 'item-owned-req-003',
    linkedIdeaIds: [],
    linkedSignalIds: [],
    listId,
    order: 3,
    sourceRefs: ['project-requirement:OWN-REQ-003'],
    status: 'open',
    title: '门店负责人确认 List',
    updatedAt: '2026-06-24T10:00:00.000Z',
  },
];

// 战略层实时数据（strategyLiveOpportunities / strategyLiveIdeas）测试夹具：构造与 demo 主题不同的
// 「实时」机会 / 想法，以证明战略层拆解、覆盖摘要、可行性、路线图确实来自注入的实时数据而非 demo 常量。
const makeLiveOpportunity = (
  overrides: Partial<Opportunity> & Pick<Opportunity, 'id' | 'title' | 'summary' | 'businessImpact'>,
): Opportunity => ({
  status: 'triaged',
  channelIds: ['channel-project-management'],
  signalIds: [],
  sourceRefs: [],
  evidenceRefs: [],
  ontologyRefs: [],
  relatedIdeaIds: [],
  hypothesisIds: [],
  knowledgeInteractionIds: [],
  heatScore: 70,
  evidenceStrength: 0.7,
  knowledgeSupport: 0.7,
  riskLevel: 'L1',
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
  ...overrides,
});

const makeLiveIdea = (
  overrides: Partial<IdeaRecord> & Pick<IdeaRecord, 'id' | 'title' | 'summary'>,
): IdeaRecord => ({
  status: 'Validated',
  sourceChannelId: 'channel-project-management',
  relatedTopicIds: [],
  evidence: [],
  assumptions: [],
  successMetrics: [],
  risks: [],
  knowledgeLinks: [],
  productType: '产品功能型',
  ...overrides,
});

describe('ProjectPriorityWorkbench', () => {
  it('renders the priority table, labeled matrix, and detail inspector', () => {
    render(<ProjectPriorityWorkbench channelId="channel-sales" channelName="销售增长项目" selectedModelId="rice" />);

    expect(screen.getByRole('region', { name: '项目优先级工作台' })).toBeTruthy();
    const table = screen.getByRole('table', { name: '项目优先级表' });
    expect(table).toBeTruthy();
    expect(screen.queryByText('SignalHub Project Priority')).toBeNull();
    expect(screen.queryByRole('heading', { name: '销售增长项目 项目优先级' })).toBeNull();
    expect(screen.queryByRole('heading', { name: '项目优先级表' })).toBeNull();
    expect(within(table).queryByRole('columnheader', { name: 'Model' })).toBeNull();
    // A · 分歧决策台：评估值/AI建议分/委员会分三列并成「AI↔委员会 对比条 + 校准」两列，RICE 降为项目名下小字。
    expect(within(table).queryByRole('columnheader', { name: '评估值' })).toBeNull();
    expect(within(table).getByRole('columnheader', { name: 'AI 建议分 ↔ 委员会分' })).toBeTruthy();
    expect(within(table).getByRole('columnheader', { name: '校准' })).toBeTruthy();
    expect(screen.getByRole('region', { name: '项目优先级矩阵' })).toBeTruthy();
    expect(screen.getByRole('complementary', { name: '项目优先级详情' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '新建立项' }).className).toContain('project-priority-create-fab');

    for (const projectName of ['自营收车', '品类动效', 'DCN', '门店销售', '加盟商专项', '经销模式专项', 'C2C专项']) {
      expect(within(table).getByText(projectName)).toBeTruthy();
    }

    const matrix = screen.getByRole('region', { name: '项目优先级矩阵' });
    expect(within(matrix).getByRole('button', { name: '矩阵选择项目：自营收车' })).toBeTruthy();
    expect(within(matrix).getByRole('button', { name: '矩阵选择项目：C2C专项' })).toBeTruthy();
  });

  it('selects projects from table rows and matrix labels', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-sales" channelName="销售增长项目" selectedModelId="rice" />);

    await user.click(screen.getByRole('button', { name: '选择项目：加盟商专项' }));
    expect(within(screen.getByRole('complementary', { name: '项目优先级详情' })).getByDisplayValue('加盟商专项')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '矩阵选择项目：C2C专项' }));
    expect(within(screen.getByRole('complementary', { name: '项目优先级详情' })).getByDisplayValue('C2C专项')).toBeTruthy();
  });

  it('switches scoring framework in place and edits weighted weights (⑤)', async () => {
    const user = userEvent.setup();
    const handleModelChange = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-sales"
        channelName="销售增长项目"
        onSelectedModelIdChange={handleModelChange}
        selectedModelId="weighted"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });

    // 就近的评分框架切换器，含新增的 ICE 与加权评分两个框架。
    const select = within(workbench).getByRole('combobox', { name: '选择评分框架' }) as HTMLSelectElement;
    expect(select.value).toBe('weighted');
    expect(within(select).getByRole('option', { name: 'ICE' })).toBeTruthy();
    expect(within(select).getByRole('option', { name: '加权评分' })).toBeTruthy();

    // 切换框架回调给 App（与频道治理面板共用同一状态）。
    await user.selectOptions(select, 'ice');
    expect(handleModelChange).toHaveBeenCalledWith('ice');

    // 加权模型下出现可编辑权重，缺省等权；改权重后输入值更新，不崩溃。
    const bvWeight = within(workbench).getByRole('spinbutton', { name: '权重：Business value' }) as HTMLInputElement;
    expect(bvWeight.value).toBe('1');
    await user.clear(bvWeight);
    await user.type(bvWeight, '3');
    expect(bvWeight.value).toBe('3');
  });

  it('uses the channel-selected model values and recalculates after edits', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-sales" channelName="销售增长项目" selectedModelId="wsjf" />);

    const table = screen.getByRole('table', { name: '项目优先级表' });
    expect(within(table).getAllByText(/Business value/)).toHaveLength(7);
    expect(screen.queryByText('频道管理模型：WSJF')).toBeNull();

    const inspector = screen.getByRole('complementary', { name: '项目优先级详情' });
    const scoreBefore = within(inspector).getByLabelText('当前优先级分数').textContent;
    await user.click(within(inspector).getByRole('tab', { name: '评分' }));
    const jobSizeInput = within(inspector).getByRole('spinbutton', { name: 'Job size' });

    await user.clear(jobSizeInput);
    await user.type(jobSizeInput, '40');

    expect(within(inspector).getByLabelText('当前优先级分数').textContent).not.toBe(scoreBefore);
    expect(within(table).queryByText('RICE')).toBeNull();
  });

  it('applies committee calibration averages to priority model fields', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-sales" channelName="销售增长项目" selectedModelId="rice" />);

    await user.click(screen.getByRole('button', { name: '选择项目：品类动效' }));

    const inspector = screen.getByRole('complementary', { name: '项目优先级详情' });
    const scoreBefore = within(inspector).getByLabelText('当前优先级分数').textContent;
    await user.click(within(inspector).getByRole('tab', { name: '评分' }));
    const impactInput = within(inspector).getByRole('spinbutton', { name: 'Impact' }) as HTMLInputElement;

    expect(impactInput.value).toBe('2');
    expect(within(inspector).getByRole('region', { name: '委员会参数校准' })).toBeTruthy();

    await user.click(within(inspector).getByRole('button', { name: '应用委员会均值：Impact' }));

    expect(impactInput.value).toBe('2.7');
    expect(within(inspector).getByLabelText('当前优先级分数').textContent).not.toBe(scoreBefore);
  });

  it('keeps project management scenario-first instead of flattening every surface', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    expect(within(workbench).getByRole('tablist', { name: '项目管理场景' })).toBeTruthy();
    expect(within(workbench).getByRole('tab', { name: '项目总览' }).getAttribute('aria-selected')).toBe('true');
    expect(within(workbench).getByRole('region', { name: '项目组合总览' })).toBeTruthy();
    expect(within(workbench).queryByRole('region', { name: 'S级项目进展图' })).toBeNull();
    // 风险 / 资源两张条形图已并进组合表切面（Design C），默认呈现切面切换器而非并列长条。
    expect(within(workbench).queryByRole('region', { name: '资源压力图' })).toBeNull();
    expect(within(workbench).getByRole('group', { name: '组合表切面' })).toBeTruthy();
    expect(within(workbench).getByRole('region', { name: 'AI 项目组合洞察' })).toBeTruthy();
    expect(within(workbench).queryByRole('button', { name: '编辑业务方案' })).toBeNull();

    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    expect(within(workbench).getByRole('region', { name: '立项审核池' })).toBeTruthy();
    expect(within(workbench).getByRole('button', { name: '打开项目频道：门店销售' })).toBeTruthy();
    expect(within(workbench).getByRole('button', { name: '从立项池打开项目频道：品类动效' })).toBeTruthy();
    expect(within(workbench).queryByRole('table', { name: '项目优先级表' })).toBeNull();
    expect(within(workbench).queryByRole('region', { name: '业务方案画布' })).toBeNull();
    expect(within(workbench).queryByRole('button', { name: '编辑业务方案' })).toBeNull();
    expect(
      within(within(workbench).getByRole('complementary', { name: 'AI 预审队列' })).getByRole('button', {
        name: '新建立项',
      }),
    ).toBeTruthy();

    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    expect(within(workbench).getByRole('heading', { name: '项目跟进', level: 3 })).toBeTruthy();
    // 内容优先重构：verbose 说明改为一行内联指标（项数 / 需求完成均值 / 高风险 / 效果回收）。
    expect(within(workbench).getByText(/项跟进 · 需求完成均值 \d+% · 高风险/)).toBeTruthy();
  });

  it('keeps a single header lifecycle spine whose stages filter instead of navigating scenarios', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    expect(screen.getAllByRole('navigation', { name: '项目生命周期动线' })).toHaveLength(1);

    const lifecycle = within(workbench).getByRole('navigation', { name: '项目生命周期动线' });
    for (const stage of ['讨论 · BRD', '申请立项', '评审 · 投票', '立项通过', '优先级发布', '跟进', '效果回收', '复盘']) {
      expect(within(lifecycle).getByRole('button', { name: `按生命周期阶段过滤：${stage}` })).toBeTruthy();
    }

    const effectRecoveryNode = within(lifecycle).getByRole('button', { name: '按生命周期阶段过滤：效果回收' });
    await user.click(effectRecoveryNode);

    expect(effectRecoveryNode.getAttribute('aria-pressed')).toBe('true');
    expect(within(workbench).getByRole('status')).toBeTruthy();
    expect(within(workbench).getByText('过滤中：效果回收 · 1 个项目')).toBeTruthy();
    expect(within(workbench).getByRole('tab', { name: '项目总览' }).getAttribute('aria-selected')).toBe('true');

    const portfolioTable = within(workbench).getByRole('table', { name: '项目组合表' });
    expect(within(portfolioTable).getByRole('button', { name: '查看项目详情：自营收车' })).toBeTruthy();
    expect(within(portfolioTable).queryByRole('button', { name: '查看项目详情：品类动效' })).toBeNull();

    await user.click(within(workbench).getByRole('button', { name: '清除生命周期阶段过滤' }));

    expect(effectRecoveryNode.getAttribute('aria-pressed')).toBe('false');
    expect(within(workbench).queryByText('过滤中：效果回收 · 1 个项目')).toBeNull();
    expect(
      within(within(workbench).getByRole('table', { name: '项目组合表' })).getByRole('button', {
        name: '查看项目详情：品类动效',
      }),
    ).toBeTruthy();
  });

  it('hides the project lifecycle spine on strategy scenarios but keeps it on portfolio/execution', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    // 默认落在「项目总览」（组合组）→ 生命周期动线默认展开在场（P2 折叠式：可由用户收起）。
    expect(within(workbench).getByRole('navigation', { name: '项目生命周期动线' })).toBeTruthy();

    // 战略层三页尚无具体项目，动线属噪音 → 应被 gate 掉。
    for (const strategyTab of ['战略拆解', '路线图', '可行性']) {
      await user.click(within(workbench).getByRole('tab', { name: strategyTab }));
      expect(within(workbench).queryByRole('navigation', { name: '项目生命周期动线' })).toBeNull();
    }

    // 回到执行组（项目跟进）→ 动线仍在（跟进页默认收成细条，内容优先），展开后动线恢复。
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));
    await user.click(within(workbench).getByRole('button', { name: '展开项目生命周期动线' }));
    expect(within(workbench).getByRole('navigation', { name: '项目生命周期动线' })).toBeTruthy();
  });

  it('toggles the priority table between 排名 and Focus views over the same projects (④⑤⑧)', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    const sortSwitch = within(workbench).getByRole('tablist', { name: '优先级排序视图' });
    // 默认「排名」（委员会权威名次）。
    expect(within(sortSwitch).getByRole('tab', { name: /^排名/ }).getAttribute('aria-selected')).toBe('true');
    expect(within(sortSwitch).getByRole('tab', { name: /^Focus/ }).getAttribute('aria-selected')).toBe('false');

    const table = within(workbench).getByRole('table', { name: '项目优先级表' });
    const projectNames = () =>
      within(table)
        .getAllByRole('button', { name: /^选择项目：/ })
        .map((button) => button.getAttribute('aria-label'));
    const rankNames = projectNames();
    expect(rankNames.length).toBeGreaterThan(1);

    // 切到 Focus：同一批项目仍在（只重排呈现顺序），toggle 状态切换。
    await user.click(within(sortSwitch).getByRole('tab', { name: /^Focus/ }));
    expect(within(sortSwitch).getByRole('tab', { name: /^Focus/ }).getAttribute('aria-selected')).toBe('true');
    expect(new Set(projectNames())).toEqual(new Set(rankNames));
  });

  it('filters the priority ranking table by clicked spine stage and toggles the filter off', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    const lifecycle = within(workbench).getByRole('navigation', { name: '项目生命周期动线' });
    const priorityReleaseNode = within(lifecycle).getByRole('button', { name: '按生命周期阶段过滤：优先级发布' });
    await user.click(priorityReleaseNode);

    const table = within(workbench).getByRole('table', { name: '项目优先级表' });
    expect(priorityReleaseNode.getAttribute('aria-pressed')).toBe('true');
    expect(within(workbench).getByText('过滤中：优先级发布 · 3 个项目')).toBeTruthy();
    expect(within(table).getByRole('button', { name: '选择项目：品类动效' })).toBeTruthy();
    expect(within(table).getByRole('button', { name: '选择项目：DCN' })).toBeTruthy();
    expect(within(table).getByRole('button', { name: '选择项目：加盟商专项' })).toBeTruthy();
    expect(within(table).queryByRole('button', { name: '选择项目：自营收车' })).toBeNull();
    expect(within(table).queryByRole('button', { name: '选择项目：门店销售' })).toBeNull();

    await user.click(within(lifecycle).getByRole('button', { name: '按生命周期阶段过滤：效果回收' }));

    expect(within(table).getByRole('button', { name: '选择项目：自营收车' })).toBeTruthy();
    expect(within(table).queryByRole('button', { name: '选择项目：品类动效' })).toBeNull();

    await user.click(within(lifecycle).getByRole('button', { name: '按生命周期阶段过滤：申请立项' }));

    expect(within(table).getByText('当前阶段没有匹配的项目，清除过滤后可查看全部排序。')).toBeTruthy();

    await user.click(within(lifecycle).getByRole('button', { name: '按生命周期阶段过滤：申请立项' }));

    expect(within(lifecycle).getByRole('button', { name: '按生命周期阶段过滤：申请立项' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    expect(within(workbench).queryByRole('button', { name: '清除生命周期阶段过滤' })).toBeNull();
    expect(within(table).getByRole('button', { name: '选择项目：自营收车' })).toBeTruthy();
    expect(within(table).getByRole('button', { name: '选择项目：品类动效' })).toBeTruthy();
  });

  it('renders the P1 lifecycle and agent loop without flattening project details', async () => {
    const user = userEvent.setup();
    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await expandOverviewGovernance(user, workbench);
    const p1Loop = within(workbench).getByRole('region', { name: '项目 P1 闭环' });

    expect(within(p1Loop).getByRole('heading', { name: '项目 P1 闭环', level: 3 })).toBeTruthy();
    expect(within(p1Loop).getByRole('region', { name: '生命周期计数' })).toBeTruthy();
    expect(within(p1Loop).getByRole('region', { name: 'P1 注意队列' })).toBeTruthy();
    expect(within(p1Loop).getByRole('region', { name: '项目管理 Agent 任务队列' })).toBeTruthy();
    expect(within(p1Loop).getByText('tracking_risk_review')).toBeTruthy();
    expect(within(p1Loop).getByText(/PMO 确认风险动作/)).toBeTruthy();
    expect(within(p1Loop).getByText(/来源引用/)).toBeTruthy();
    expect(within(p1Loop).queryByRole('table')).toBeNull();
  });

  it('renders the P2 governed operations handoff without flattening project details', async () => {
    const user = userEvent.setup();
    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await expandOverviewGovernance(user, workbench);
    const p2Handoff = within(workbench).getByRole('region', { name: '项目 P2 运营交接' });

    expect(within(p2Handoff).getByRole('heading', { name: '项目 P2 运营交接', level: 3 })).toBeTruthy();
    expect(within(p2Handoff).getByRole('region', { name: '动作包摘要' })).toBeTruthy();
    expect(within(p2Handoff).getByRole('region', { name: '受控动作包' })).toBeTruthy();
    expect(within(p2Handoff).getByRole('region', { name: '运营导出快照' })).toBeTruthy();
    expect(within(p2Handoff).getAllByText(/需审批/).length).toBeGreaterThan(0);
    expect(within(p2Handoff).getAllByText(/committee_review/).length).toBeGreaterThan(0);
    expect(within(p2Handoff).getByText(/审计幂等键/)).toBeTruthy();
    expect(within(p2Handoff).getByText(/project-management-operational-export-default/)).toBeTruthy();
    expect(within(p2Handoff).getAllByText(/来源引用/).length).toBeGreaterThan(0);
    expect(within(p2Handoff).queryByRole('table')).toBeNull();
  });

  it('keeps tracking spacious until selection and lets users close the detail drawer', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    expect(within(tracking).queryByRole('complementary', { name: '项目跟进详情' })).toBeNull();

    await user.click(within(tracking).getByRole('button', { name: '查看项目跟进：自营收车' }));

    const detail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });
    expect(within(detail).getByRole('heading', { name: '自营收车' })).toBeTruthy();

    await user.click(within(detail).getByRole('button', { name: '关闭项目跟进详情' }));

    expect(within(tracking).queryByRole('complementary', { name: '项目跟进详情' })).toBeNull();
  });

  it('renders overview, tracking, and retrospective detail rails through one shared wrapper (F5)', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });

    // 项目总览：点选一行 → 详情栏走共享骨架，关闭件统一为“关闭详情”。
    await user.click(within(workbench).getByRole('tab', { name: '项目总览' }));
    await user.click(
      within(within(workbench).getByRole('table', { name: '项目组合表' })).getByRole('button', {
        name: '查看项目详情：自营收车',
      }),
    );
    const overviewDetail = within(workbench).getByRole('complementary', { name: '项目总览详情' });
    expect(overviewDetail.getAttribute('data-testid')).toBe('project-detail-rail');
    expect(overviewDetail.className).toContain('project-detail-rail');
    expect(within(overviewDetail).getByRole('heading', { name: '自营收车' })).toBeTruthy();
    const overviewClose = within(overviewDetail).getByRole('button', { name: '关闭项目总览详情' });
    expect(overviewClose.textContent).toBe('关闭详情');

    // 项目跟进：同一手势 → 同一详情骨架 + 同一“关闭详情”关闭件。
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));
    await user.click(within(workbench).getByRole('button', { name: '查看项目跟进：自营收车' }));
    const trackingDetail = within(workbench).getByRole('complementary', { name: '项目跟进详情' });
    expect(trackingDetail.getAttribute('data-testid')).toBe('project-detail-rail');
    expect(trackingDetail.className).toContain('project-detail-rail');
    const trackingClose = within(trackingDetail).getByRole('button', { name: '关闭项目跟进详情' });
    expect(trackingClose.textContent).toBe('关闭详情');

    // 项目复盘：常驻详情也走同一骨架（内容天然不同、外观成为一个系统）。
    await user.click(within(workbench).getByRole('tab', { name: '复盘管理' }));
    const retrospectiveDetail = within(workbench).getByRole('complementary', { name: '项目复盘详情' });
    expect(retrospectiveDetail.getAttribute('data-testid')).toBe('project-detail-rail');
    expect(retrospectiveDetail.className).toContain('project-detail-rail');
    expect(within(retrospectiveDetail).getByRole('heading', { name: '自营收车' })).toBeTruthy();
  });

  it('guides the retrospective through ordered phases with a derived confidence score (Parabol/Tability)', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '复盘管理' }));
    const detail = within(workbench).getByRole('complementary', { name: '项目复盘详情' });

    // 引导流程：四个有序阶段（收集读数 → 复盘沉淀 → 确认回流 → 归档闭环），Parabol 式分阶段。
    const flow = within(detail).getByRole('region', { name: '复盘引导流程' });
    const phases = within(flow).getAllByRole('listitem');
    expect(phases).toHaveLength(4);
    for (const label of ['收集读数', '复盘沉淀', '确认回流', '归档闭环']) {
      expect(within(flow).getByText(label)).toBeTruthy();
    }

    // 信心分：Tability 式置信读数，且诚实标注「据完成度派生」，绝不冒充人工/AI 自评。
    expect(within(flow).getByLabelText(/^复盘信心分 \d+/)).toBeTruthy();
    expect(within(flow).getByText(/信心分据复盘完成度派生（非人工\/AI 自评）/)).toBeTruthy();
  });

  it('connects project tracking to each project channel execution surface without flattening details', async () => {
    const user = userEvent.setup();
    const handleOpenProjectChannel = vi.fn();
    const externalSnapshot = createSubmittedInitiationSnapshot({
      brdDocumentId: 'brd-channel-project-dcn',
      id: 'initiation-channel-project-dcn-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-dcn',
      projectTitle: 'DCN',
      projectType: 'infrastructure',
      status: 'approved_for_priority',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onOpenProjectChannel={handleOpenProjectChannel}
        selectedModelId="rice"
        submittedInitiations={[externalSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    const table = within(tracking).getByRole('table', { name: '项目跟进项目表' });
    expect(within(table).getByRole('columnheader', { name: '阶段' })).toBeTruthy();
    expect(within(table).getByRole('row', { name: /自营收车/ }).textContent).toContain('内置 List');
    expect(within(table).getByRole('row', { name: /DCN/ }).textContent).toContain('外接 Jira');

    await user.click(within(tracking).getByRole('button', { name: '查看项目跟进：自营收车' }));

    const detail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });
    const executionSurface = within(detail).getByRole('region', { name: '项目工作入口' });
    expect(within(executionSurface).getByText('当前执行源：内置 List')).toBeTruthy();
    expect(within(executionSurface).getByText('租户统一工作流：项目需求交付')).toBeTruthy();
    expect(within(executionSurface).getByText(/Key、标题、PRD 链接、负责人、状态/)).toBeTruthy();

    await user.click(within(executionSurface).getByRole('button', { name: '打开需求 List：自营收车' }));
    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-owned-cars');

    await user.click(within(executionSurface).getByRole('button', { name: '打开 BRD Canvas：自营收车' }));
    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-owned-cars');

    await user.click(within(executionSurface).getByRole('button', { name: '回到项目讨论：自营收车' }));
    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-owned-cars');
  });

  it('filters project tracking by PMO operational views and closes stale details', async () => {
    const user = userEvent.setup();
    const externalSnapshot = createSubmittedInitiationSnapshot({
      brdDocumentId: 'brd-channel-project-dcn',
      id: 'initiation-channel-project-dcn-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-dcn',
      projectTitle: 'DCN',
      projectType: 'infrastructure',
      status: 'approved_for_priority',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        submittedInitiations={[externalSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    const filters = within(tracking).getByRole('toolbar', { name: '项目跟进视图筛选' });
    expect(
      within(filters).getByRole('button', { name: '筛选项目跟进：全部，2 项' }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(within(filters).getByRole('button', { name: '筛选项目跟进：待效果，2 项' })).toBeTruthy();
    expect(within(filters).getByRole('button', { name: '筛选项目跟进：内置 List，1 项' })).toBeTruthy();
    expect(within(filters).getByRole('button', { name: '筛选项目跟进：外接 Jira，1 项' })).toBeTruthy();
    expect(within(filters).getByRole('button', { name: /筛选项目跟进：高风险，\d+ 项/ })).toBeTruthy();

    await user.click(within(tracking).getByRole('button', { name: '查看项目跟进：自营收车' }));
    expect(within(tracking).getByRole('complementary', { name: '项目跟进详情' })).toBeTruthy();

    await user.click(within(filters).getByRole('button', { name: '筛选项目跟进：外接 Jira，1 项' }));

    const jiraTable = within(tracking).getByRole('table', { name: '项目跟进项目表' });
    expect(within(jiraTable).getByRole('row', { name: /DCN/ })).toBeTruthy();
    expect(within(jiraTable).queryByRole('row', { name: /自营收车/ })).toBeNull();
    expect(within(tracking).queryByRole('complementary', { name: '项目跟进详情' })).toBeNull();

    await user.click(within(filters).getByRole('button', { name: '筛选项目跟进：内置 List，1 项' }));

    const listTable = within(tracking).getByRole('table', { name: '项目跟进项目表' });
    expect(within(listTable).getByRole('row', { name: /自营收车/ })).toBeTruthy();
    expect(within(listTable).queryByRole('row', { name: /DCN/ })).toBeNull();
  });

  it('switches project tracking between the dense table and a triage card list of the same data (⑦⑧⑩)', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));
    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });

    // 默认表格视图：密表在，列头齐全。
    expect(within(tracking).getByRole('table', { name: '项目跟进项目表' })).toBeTruthy();

    // 切到列表视图：同一批数据以分诊卡呈现，表格消失。
    const viewswitch = within(tracking).getByRole('tablist', { name: '项目跟进视图' });
    await user.click(within(viewswitch).getByRole('tab', { name: '列表' }));
    expect(within(tracking).queryByRole('table', { name: '项目跟进项目表' })).toBeNull();
    const trackingCards = within(tracking).getAllByRole('button', { name: /^查看项目跟进：/ });
    expect(trackingCards.length).toBeGreaterThan(0);

    // 卡片里仍能点项目打开同一份共享详情栏（F5）。
    await user.click(trackingCards[0]);
    expect(within(tracking).getByRole('complementary', { name: '项目跟进详情' })).toBeTruthy();

    // 切回表格：密表回来。
    await user.click(within(viewswitch).getByRole('tab', { name: '表格' }));
    expect(within(tracking).getByRole('table', { name: '项目跟进项目表' })).toBeTruthy();
  });

  it('turns a zero-result tracking filter into a guided empty state with a clear-filter CTA (NN/g)', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));
    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    const filters = within(tracking).getByRole('toolbar', { name: '项目跟进视图筛选' });

    // 默认种子里没有外接 Jira 项目，选中该 0 结果筛选会触发空态。
    await user.click(within(filters).getByRole('button', { name: /筛选项目跟进：外接 Jira，0 项/ }));
    expect(within(tracking).queryByRole('table', { name: '项目跟进项目表' })).toBeNull();

    // 空态不是死路：说清为什么空 + 给一个真实可点的下一步（清空筛选）。
    expect(within(tracking).getByText('当前筛选没有匹配项目')).toBeTruthy();
    const clearCta = within(tracking).getByRole('button', { name: '查看全部项目' });
    await user.click(clearCta);

    // 清空筛选后回到全部，项目重新出现。
    expect(
      within(filters).getByRole('button', { name: /筛选项目跟进：全部/ }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(within(tracking).getByRole('table', { name: '项目跟进项目表' })).toBeTruthy();
  });

  it('surfaces tenant execution-system configuration under execution monitoring (#10 moved out of tracking)', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    // #10：执行系统配置/映射已从项目跟进迁到执行监控（折叠在「租户执行系统配置与映射」里）。
    await user.click(within(workbench).getByRole('tab', { name: '执行监控' }));
    await user.click(within(workbench).getByText('租户执行系统配置与映射'));

    const config = within(workbench).getByRole('region', { name: '执行系统配置' });
    expect(within(config).getByText('SignalHub 内置 List')).toBeTruthy();
    expect(within(config).getByText('Jira')).toBeTruthy();
    expect(within(config).getByText('外部项目管理系统')).toBeTruthy();

    const mapping = within(workbench).getByRole('region', { name: '执行系统映射' });
    expect(within(mapping).getByText('配置可用')).toBeTruthy();
    expect(within(mapping).getByText('映射完整，可先进行试运行再提交到外部系统。')).toBeTruthy();
  });

  it('switches the tenant execution-system configuration and shows the field mapping impact', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '执行监控' }));
    await user.click(within(workbench).getByText('租户执行系统配置与映射'));

    const config = within(workbench).getByRole('region', { name: '执行系统配置' });
    await user.click(within(config).getByRole('button', { name: '选择执行系统：Jira' }));

    expect(within(config).getByRole('button', { name: '选择执行系统：Jira' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    const mapping = within(workbench).getByRole('region', { name: '执行系统映射' });
    expect(within(mapping).getByText('Jira')).toBeTruthy();
    expect(within(mapping).getByText('需要修复')).toBeTruthy();
    expect(within(mapping).getByText('补充 Jira 项目 Key，避免动作包进入错误项目。')).toBeTruthy();
    expect(within(mapping).getByText('配置 Jira issueType 映射，区分 Epic、需求和子任务。')).toBeTruthy();

    const impact = within(workbench).getByRole('region', { name: '执行配置影响' });
    expect(within(impact).getByText('当前默认执行系统：Jira')).toBeTruthy();
    expect(within(impact).getByText('新通过立项项目将默认创建 Jira 对接任务。')).toBeTruthy();
    expect(within(impact).getByText('项目跟进列表会继续显示真实执行来源，避免把租户默认配置误当成项目事实。')).toBeTruthy();
  });

  it('surfaces PMO follow-up actions that focus projects and reuse discussion drafts', async () => {
    const user = userEvent.setup();
    const handleDraftProjectTrackingSync = vi.fn();
    const externalSnapshot = createSubmittedInitiationSnapshot({
      brdDocumentId: 'brd-channel-project-dcn',
      id: 'initiation-channel-project-dcn-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-dcn',
      projectTitle: 'DCN',
      projectType: 'infrastructure',
      status: 'approved_for_priority',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectTrackingSync={handleDraftProjectTrackingSync}
        selectedModelId="rice"
        submittedInitiations={[externalSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    // #10：PMO 待办归入「概览」子节点。
    await user.click(within(tracking).getByRole('tab', { name: '概览' }));
    const followUps = within(tracking).getByRole('region', { name: 'PMO 跟进待办' });
    expect(within(followUps).getByRole('article', { name: '跟进待办：高风险协调' }).textContent).toContain('DCN');
    expect(within(followUps).getByRole('article', { name: '跟进待办：效果回收' }).textContent).toContain('自营收车');
    expect(within(followUps).getByRole('article', { name: '跟进待办：外部同步' }).textContent).toContain('DCN');

    await user.click(within(followUps).getByRole('button', { name: '查看待办项目：高风险协调 DCN' }));
    const detail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });
    expect(within(detail).getByRole('heading', { name: 'DCN' })).toBeTruthy();

    await user.click(within(followUps).getByRole('button', { name: '生成待办草稿：高风险协调 DCN' }));
    expect(handleDraftProjectTrackingSync).toHaveBeenLastCalledWith(
      expect.objectContaining({ sourceLabel: '项目风险处理 · DCN' }),
    );

    await user.click(within(followUps).getByRole('button', { name: '生成待办草稿：效果回收 自营收车' }));
    expect(handleDraftProjectTrackingSync).toHaveBeenLastCalledWith(
      expect.objectContaining({ sourceLabel: '项目效果回收 · 自营收车' }),
    );
  });

  it('exposes one consistent AI-assist entry that routes each scenario to its real draft downstream (F6)', async () => {
    const user = userEvent.setup();
    const handleDraftProjectPriorityAnnouncement = vi.fn();
    const handleDraftProjectTrackingSync = vi.fn();
    const handleDraftProjectRetrospectiveNote = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectPriorityAnnouncement={handleDraftProjectPriorityAnnouncement}
        onDraftProjectRetrospectiveNote={handleDraftProjectRetrospectiveNote}
        onDraftProjectTrackingSync={handleDraftProjectTrackingSync}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });

    // 优先级场景：读只读洞察卡旁的一致入口 → 真实的优先级发布草稿下游（沿用既有 build*Draft）。
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));
    const priorityInsights = within(workbench).getByRole('region', { name: 'AI 项目组合洞察' });
    const priorityAssist = within(priorityInsights).getByRole('button', { name: '在讨论区追问 AI' });
    expect(priorityAssist.hasAttribute('disabled')).toBe(false);
    await user.click(priorityAssist);
    expect(handleDraftProjectPriorityAnnouncement).toHaveBeenCalledTimes(1);
    const priorityDraft = handleDraftProjectPriorityAnnouncement.mock.calls[0][0];
    // 内容全部来自既有 buildProjectPriorityAnnouncementDraft，不编造任何 AI 文本。
    expect(priorityDraft.sourceLabel).toMatch(/^项目优先级排序 · /);
    expect(priorityDraft.body).toContain('项目优先级发布');
    expect(handleDraftProjectTrackingSync).not.toHaveBeenCalled();
    expect(handleDraftProjectRetrospectiveNote).not.toHaveBeenCalled();

    // 跟进场景：同一入口、同一措辞 → 真实的项目跟进同步草稿下游。
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));
    const trackingInsights = within(workbench).getByRole('region', { name: 'AI 项目组合洞察' });
    // 跟进页默认收起 AI 组合洞察（内容优先），展开后追问入口恢复。
    await user.click(within(trackingInsights).getByRole('button', { name: '展开 AI 组合洞察' }));
    const trackingAssist = within(trackingInsights).getByRole('button', { name: '在讨论区追问 AI' });
    expect(trackingAssist.hasAttribute('disabled')).toBe(false);
    await user.click(trackingAssist);
    expect(handleDraftProjectTrackingSync).toHaveBeenCalledTimes(1);
    const trackingDraft = handleDraftProjectTrackingSync.mock.calls[0][0];
    expect(trackingDraft.sourceLabel).toMatch(/^项目跟进 · /);
    expect(trackingDraft.body).toContain('项目跟进同步：');

    // 复盘场景：同一入口 → 真实的项目复盘文档草稿下游。
    await user.click(within(workbench).getByRole('tab', { name: '复盘管理' }));
    const learningInsights = within(workbench).getByRole('region', { name: 'AI 项目组合洞察' });
    const learningAssist = within(learningInsights).getByRole('button', { name: '在讨论区追问 AI' });
    expect(learningAssist.hasAttribute('disabled')).toBe(false);
    await user.click(learningAssist);
    expect(handleDraftProjectRetrospectiveNote).toHaveBeenCalledTimes(1);
    expect(handleDraftProjectRetrospectiveNote.mock.calls[0][0].sourceLabel).toMatch(/^项目频道复盘文档 · /);

    // 立项场景：没有对应的既有讨论草稿下游 → 显式禁用并给出原因，而非伪造 AI 回复或静默 no-op。
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));
    const intakeInsights = within(workbench).getByRole('region', { name: 'AI 项目组合洞察' });
    const intakeAssist = within(intakeInsights).getByRole('button', { name: '在讨论区追问 AI' });
    expect(intakeAssist.hasAttribute('disabled')).toBe(true);
    expect(within(intakeInsights).getByText(/立项材料在下方/)).toBeTruthy();
  });

  it('decomposes strategy into 必赢战役 with coverage, shared detail rail, and F6 AI-assist (strategy scenario)', async () => {
    const user = userEvent.setup();
    const handleDraftProjectPriorityAnnouncement = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectPriorityAnnouncement={handleDraftProjectPriorityAnnouncement}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });

    // 战略拆解是第一支场景（top-down，先于立项）。
    await user.click(within(workbench).getByRole('tab', { name: '战略拆解' }));
    const panel = within(workbench).getByRole('region', { name: '战略拆解工作台' });

    // 战略语句输入。
    expect(within(panel).getByRole('textbox', { name: '本季度战略 / OKR' })).toBeTruthy();

    // 3–6 支必赢战役。
    const bets = within(panel).getByRole('region', { name: '必赢战役' });
    const betButtons = within(bets).getAllByRole('button', { name: /^选择必赢战役：/ });
    expect(betButtons.length).toBeGreaterThanOrEqual(3);
    expect(betButtons.length).toBeLessThanOrEqual(6);

    // 覆盖摘要：覆盖 vs 孤儿机会（top-down meets bottom-up 信号）。
    const coverage = within(panel).getByRole('group', { name: '战略覆盖摘要' });
    expect(within(coverage).getByText(/孤儿/)).toBeTruthy();

    // 点选一支战役 → 复用共享详情栏（F5）。
    await user.click(betButtons[0]);
    const rail = within(panel).getByTestId('project-detail-rail');
    expect(within(rail).getByText(/对齐/)).toBeTruthy();

    // F6：同一「在讨论区追问 AI」入口 → 真实 onDraftProjectPriorityAnnouncement 下游（不伪造 AI）。
    const insights = within(workbench).getByRole('region', { name: 'AI 项目组合洞察' });
    const assist = within(insights).getByRole('button', { name: '在讨论区追问 AI' });
    expect(assist.hasAttribute('disabled')).toBe(false);
    await user.click(assist);
    expect(handleDraftProjectPriorityAnnouncement).toHaveBeenCalledTimes(1);
  });

  it('creates a project under a must-win battle and links it (top-down 战略 → 组合)', async () => {
    const user = userEvent.setup();
    const handleScenarioChange = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onScenarioChange={handleScenarioChange}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '战略拆解' }));
    const panel = within(workbench).getByRole('region', { name: '战略拆解工作台' });
    await user.click(
      within(within(panel).getByRole('region', { name: '必赢战役' })).getAllByRole('button', {
        name: /^选择必赢战役：/,
      })[0],
    );

    const rail = within(panel).getByTestId('project-detail-rail');
    const linked = within(rail).getByRole('region', { name: '关联项目' });
    expect(within(linked).getByText(/关联项目（0）/)).toBeTruthy();

    // 在此战役下自上而下新建项目 → 跳到立项场景。
    await user.click(within(linked).getByRole('button', { name: /^在此战役下新建项目：/ }));
    expect(handleScenarioChange).toHaveBeenCalledWith('intake');

    // 回到战略拆解、重选该战役 → 新项目已结构化挂在其下（关联覆盖生效，非伪造）。
    await user.click(within(workbench).getByRole('tab', { name: '战略拆解' }));
    const panel2 = within(workbench).getByRole('region', { name: '战略拆解工作台' });
    await user.click(
      within(within(panel2).getByRole('region', { name: '必赢战役' })).getAllByRole('button', {
        name: /^选择必赢战役：/,
      })[0],
    );
    const linked2 = within(within(panel2).getByTestId('project-detail-rail')).getByRole('region', {
      name: '关联项目',
    });
    expect(within(linked2).getByText(/关联项目（1）/)).toBeTruthy();
    expect(within(linked2).getByRole('button', { name: /^查看关联项目：/ })).toBeTruthy();
    expect(within(linked2).getByRole('button', { name: /^解除关联：/ })).toBeTruthy();
  });

  it('derives 必赢战役 from LIVE injected opportunities/ideas, not the demo seed (strategy scenario)', async () => {
    const user = userEvent.setup();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        strategyLiveOpportunities={[
          makeLiveOpportunity({
            id: 'live-opp-owned-car',
            title: '自营收车履约实时提速机会',
            summary: '实时监控自营收车线索响应，按车源价值分级履约',
            businessImpact: 84,
          }),
          makeLiveOpportunity({
            id: 'live-opp-store-sales',
            title: '门店销售转化实时提升机会',
            summary: '门店销售实时跟进，统一转化动作',
            businessImpact: 76,
          }),
        ]}
        strategyLiveIdeas={[
          makeLiveIdea({
            id: 'live-idea-data-network',
            title: '数据协同网络实时口径想法',
            summary: '统一数据协同事件口径支撑复盘取数',
          }),
        ]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '战略拆解' }));
    const panel = within(workbench).getByRole('region', { name: '战略拆解工作台' });

    // 覆盖摘要机会总数 = 注入的实时机会数（2），而非 demo 的 6，证明数据源已切到实时。
    const coverage = within(panel).getByRole('group', { name: '战略覆盖摘要' });
    expect(within(coverage).getByText('机会 2')).toBeTruthy();

    // 实时机会 / 想法的标题以关联标签渲染到必赢战役上（证明它们真的驱动了拆解）。
    expect(within(panel).getByText(/自营收车履约实时提速机会/)).toBeTruthy();
    expect(within(panel).getByText(/门店销售转化实时提升机会/)).toBeTruthy();
    expect(within(panel).getByText(/数据协同网络实时口径想法/)).toBeTruthy();

    // demo 机会不再出现（未与实时数据混用）。
    expect(within(panel).queryByText(/自营收车高价值车源履约机会/)).toBeNull();
  });

  it('falls back to the demo opportunity/idea seed when LIVE arrays are empty (strategy scenario)', async () => {
    const user = userEvent.setup();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        strategyLiveOpportunities={[]}
        strategyLiveIdeas={[]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '战略拆解' }));
    const panel = within(workbench).getByRole('region', { name: '战略拆解工作台' });

    // 空实时数组 → 回退到 demo 机会集（6 条），保留 demo 故事与既有截图 / 测试。
    const coverage = within(panel).getByRole('group', { name: '战略覆盖摘要' });
    expect(within(coverage).getByText('机会 6')).toBeTruthy();
    expect(within(panel).getByText(/自营收车高价值车源履约机会/)).toBeTruthy();
  });

  it('sequences 必赢战役 into quarter lanes with dependencies, shared detail rail, and F6 AI-assist (roadmap scenario)', async () => {
    const user = userEvent.setup();
    const handleDraftProjectPriorityAnnouncement = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectPriorityAnnouncement={handleDraftProjectPriorityAnnouncement}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });

    // 路线图排在战略拆解之后、可行性之前（漏斗顺序）。
    await user.click(within(workbench).getByRole('tab', { name: '路线图' }));
    const panel = within(workbench).getByRole('region', { name: '路线图工作台' });

    // 季度/周期泳道：每期一条泳道，同源于战略拆解派生的必赢战役。
    const lanes = within(panel).getByRole('region', { name: '季度泳道' });
    expect(within(lanes).getByRole('region', { name: '本季度泳道' })).toBeTruthy();
    expect(within(lanes).getByRole('region', { name: '下季度泳道' })).toBeTruthy();
    expect(within(lanes).getByRole('region', { name: '后续泳道' })).toBeTruthy();
    const betCards = within(lanes).getAllByRole('button', { name: /^选择路线图战役：/ });
    expect(betCards.length).toBeGreaterThanOrEqual(3);

    // 排期健康信号：每期计数 + 依赖边总数。
    const summary = within(panel).getByRole('group', { name: '路线图排期摘要' });
    expect(within(summary).getByText(/依赖/)).toBeTruthy();
    // 至少有一张卡片显示依赖指示（低对齐战役依赖更靠前的地基战役）。
    expect(within(lanes).getAllByText(/^依赖：/).length).toBeGreaterThan(0);

    // 点选一支战役 → 复用共享详情栏（F5）。
    await user.click(betCards[0]);
    const rail = within(panel).getByTestId('project-detail-rail');
    expect(within(rail).getByText(/排序依据/)).toBeTruthy();

    // F6：同一「在讨论区追问 AI」入口 → 真实 onDraftProjectPriorityAnnouncement 下游（不伪造 AI）。
    const insights = within(workbench).getByRole('region', { name: 'AI 项目组合洞察' });
    const assist = within(insights).getByRole('button', { name: '在讨论区追问 AI' });
    expect(assist.hasAttribute('disabled')).toBe(false);
    await user.click(assist);
    expect(handleDraftProjectPriorityAnnouncement).toHaveBeenCalledTimes(1);
  });

  it('reschedules a roadmap bet across periods and flags broken dependency order red (②)', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '路线图' }));
    const panel = within(workbench).getByRole('region', { name: '路线图工作台' });

    // 自动排布下依赖顺序天然成立：无排期风险横幅。
    expect(within(panel).queryByRole('status', { name: '路线图排期风险' })).toBeNull();

    // 把泳道最靠前的地基战役改到「后续」→ 依赖它的下游战役排期顺序被破坏。
    const reschedulers = within(panel).getAllByRole('combobox', { name: /^改期：/ });
    expect(reschedulers.length).toBeGreaterThanOrEqual(3);
    await user.selectOptions(reschedulers[0], '后续');

    // 排期风险横幅出现，且至少一支战役被标为排期风险（红）。
    expect(within(panel).getByRole('status', { name: '路线图排期风险' })).toBeTruthy();
    expect(within(panel).getAllByText('排期风险').length).toBeGreaterThan(0);
  });

  it('records an explicit human stage-gate decision on feasibility candidates (P2-③)', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '可行性' }));
    const panel = within(workbench).getByRole('region', { name: '可行性评估工作台' });

    // 门摘要：初始无人过门。
    const summary = within(panel).getByRole('group', { name: '可行性摘要' });
    expect(within(summary).getByText('已过门 0')).toBeTruthy();

    // 每个候选都有独立于 AI 建议的人工闸门决策（通过门/暂缓/否决）。
    const approveButtons = within(panel).getAllByRole('button', { name: /^已通过门：/ });
    expect(approveButtons.length).toBeGreaterThan(0);
    expect(approveButtons[0].getAttribute('aria-pressed')).toBe('false');

    // 拍板通过门 → 该候选门状态置为已通过门，门摘要计数 +1。
    await user.click(approveButtons[0]);
    expect(approveButtons[0].getAttribute('aria-pressed')).toBe('true');
    expect(within(summary).getByText('已过门 1')).toBeTruthy();
  });

  it('assesses candidates on four dimensions and seeds a real initiation snapshot from a go candidate (feasibility scenario)', async () => {
    const user = userEvent.setup();
    const handleUpsertSubmittedInitiation = vi.fn();
    const handleDraftProjectPriorityAnnouncement = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectPriorityAnnouncement={handleDraftProjectPriorityAnnouncement}
        onUpsertSubmittedInitiation={handleUpsertSubmittedInitiation}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });

    // 可行性是战略拆解之后、立项之前的评估门。
    await user.click(within(workbench).getByRole('tab', { name: '可行性' }));
    const panel = within(workbench).getByRole('region', { name: '可行性评估工作台' });

    // 每个候选都带四维评估（市场/技术/资源/风险）与 go/hold/no-go 建议。
    const dimensionGroups = within(panel).getAllByRole('group', { name: /^四维评估：/ });
    expect(dimensionGroups.length).toBeGreaterThan(0);
    expect(within(dimensionGroups[0]).getByText('市场')).toBeTruthy();
    expect(within(dimensionGroups[0]).getByText('风险')).toBeTruthy();
    expect(within(panel).getAllByLabelText(/^建议：/).length).toBe(dimensionGroups.length);

    // 点选候选 → 复用共享详情栏（F5），展开四个维度的评分与理由。
    const candidateButtons = within(panel).getAllByRole('button', { name: /^选择可行性候选：/ });
    await user.click(candidateButtons[0]);
    const rail = within(panel).getByTestId('project-detail-rail');
    expect(within(rail).getByRole('region', { name: '市场维度' })).toBeTruthy();
    expect(within(rail).getByRole('region', { name: '风险维度' })).toBeTruthy();

    // go 候选：一键「生成立项 BRD 草案」→ 走既有 onUpsertSubmittedInitiation 持久化通道，落成真实立项快照。
    const generateButtons = within(panel).getAllByRole('button', { name: /^生成立项 BRD 草案：/ });
    expect(generateButtons.length).toBeGreaterThan(0);
    await user.click(generateButtons[0]);
    expect(handleUpsertSubmittedInitiation).toHaveBeenCalledTimes(1);
    const snapshot = handleUpsertSubmittedInitiation.mock.calls[0][0];
    expect(snapshot.status).toBe('submitted');
    expect(typeof snapshot.projectTitle).toBe('string');
    expect(snapshot.projectTitle.length).toBeGreaterThan(0);
    // BRD 证据引用带上可行性来源（桥接经既有 BRD/立项构建器）。
    expect(snapshot.evidenceRefs.some((ref: string) => ref.startsWith('feasibility:'))).toBe(true);
    // 二次点击不重复播种：按钮置灰并显示已生成状态。
    expect((generateButtons[0] as HTMLButtonElement).disabled).toBe(true);
    expect(generateButtons[0].textContent).toContain('已生成立项 BRD 草案');

    // F6：同一「在讨论区追问 AI」入口 → 真实 onDraftProjectPriorityAnnouncement 下游（不伪造 AI）。
    const insights = within(workbench).getByRole('region', { name: 'AI 项目组合洞察' });
    const assist = within(insights).getByRole('button', { name: '在讨论区追问 AI' });
    expect(assist.hasAttribute('disabled')).toBe(false);
    await user.click(assist);
    expect(handleDraftProjectPriorityAnnouncement).toHaveBeenCalledTimes(1);
  });

  it('layers a health dashboard over the live tracking list with shared detail rail and F6 AI-assist (monitoring scenario)', async () => {
    const user = userEvent.setup();
    const handleDraftProjectTrackingSync = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectTrackingSync={handleDraftProjectTrackingSync}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });

    // 执行监控排在项目跟进之后、复盘管理之前。
    await user.click(within(workbench).getByRole('tab', { name: '执行监控' }));
    const panel = within(workbench).getByRole('region', { name: '执行监控工作台' });

    // 健康摘要：on_track / at_risk / blocked 计数 + 需关注信号。
    const summary = within(panel).getByRole('group', { name: '执行监控摘要' });
    expect(within(summary).getByText(/按节奏/)).toBeTruthy();
    expect(within(summary).getByText(/需关注/)).toBeTruthy();

    // 每个在执行项目一行健康卡（同源于项目跟进的实时 projectTrackingItems，非 demo）。
    const healthCards = within(panel).getAllByRole('button', { name: /^查看执行监控：/ });
    expect(healthCards.length).toBeGreaterThanOrEqual(1);
    // 至少有一张卡显示健康徽标（按节奏 / 偏离风险 / 受阻之一）。
    expect(within(panel).getAllByText(/按节奏|偏离风险|受阻/).length).toBeGreaterThan(0);

    // 点开一行 → 内联展开该项目的五维描述（阶段/进展/风险/资源使用/问题），进度对目标口径可见。
    await user.click(healthCards[0]);
    expect(within(panel).getByRole('region', { name: /^进展描述：/ })).toBeTruthy();
    expect(within(panel).getByRole('region', { name: /^风险描述：/ })).toBeTruthy();
    expect(within(panel).getByRole('region', { name: /^资源使用：/ })).toBeTruthy();
    expect(within(panel).getByRole('region', { name: /^问题描述：/ })).toBeTruthy();
    expect(within(panel).getByText(/目标 60%/)).toBeTruthy();

    // F6：同一「在讨论区追问 AI」入口 → 真实的项目跟进同步草稿下游（不伪造 AI）。
    const insights = within(workbench).getByRole('region', { name: 'AI 项目组合洞察' });
    const assist = within(insights).getByRole('button', { name: '在讨论区追问 AI' });
    expect(assist.hasAttribute('disabled')).toBe(false);
    await user.click(assist);
    expect(handleDraftProjectTrackingSync).toHaveBeenCalledTimes(1);
    expect(handleDraftProjectTrackingSync.mock.calls[0][0].body).toContain('项目跟进同步：');
  });

  it('renders the execution monitor as a health ledger with expandable per-project rows', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '执行监控' }));
    const panel = within(workbench).getByRole('region', { name: '执行监控工作台' });

    // 台账表列头：项目 / 阶段 / 健康 / 进度对目标 / 风险 / 资源使用 / 告警。
    const table = within(panel).getByRole('table', { name: '执行监控表' });
    for (const column of ['项目', '阶段', '健康', '进度对目标', '风险', '资源使用', '告警']) {
      expect(within(table).getByRole('columnheader', { name: column })).toBeTruthy();
    }

    // 默认收起：无展开的描述明细。
    expect(within(panel).queryByRole('region', { name: /^进展描述：/ })).toBeNull();

    // 点开首行 → 内联展开五维描述（资源使用为「承接口径」代理，不伪造人力）。
    const rowButtons = within(table).getAllByRole('button', { name: /^查看执行监控：/ });
    expect(rowButtons.length).toBeGreaterThan(0);
    await user.click(rowButtons[0]);
    expect(within(panel).getByRole('region', { name: /^资源使用：/ })).toBeTruthy();
    expect(within(panel).getByText('承接口径')).toBeTruthy();

    // 再点一次收起。
    await user.click(within(table).getAllByRole('button', { name: /^查看执行监控：/ })[0]);
    expect(within(panel).queryByRole('region', { name: /^进展描述：/ })).toBeNull();
  });

  it('switches the iteration scenario between list and table views of the same proposals (⑦⑧⑩)', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '迭代' }));
    const panel = within(workbench).getByRole('region', { name: '迭代工作台' });

    // 默认列表视图：有提案卡按钮、无表格。
    expect(within(panel).queryByRole('table', { name: '迭代提案表' })).toBeNull();
    expect(within(panel).getAllByRole('button', { name: /^查看迭代提案：/ }).length).toBeGreaterThan(0);

    // 切到表格视图：同一批提案以表格呈现，列头齐全。
    const viewswitch = within(panel).getByRole('tablist', { name: '迭代视图' });
    await user.click(within(viewswitch).getByRole('tab', { name: '表格' }));
    const table = within(panel).getByRole('table', { name: '迭代提案表' });
    for (const column of ['类型', '提案', '理由', '目标', '优先级', '闭环']) {
      expect(within(table).getByRole('columnheader', { name: column })).toBeTruthy();
    }

    // 表格里仍能点提案打开同一份共享详情栏（F5），闭环动作按钮也在。
    expect(within(table).getAllByRole('button', {
      name: /^(回到战略拆解|反哺立项|去复盘归档|回到项目跟进)：/,
    }).length).toBeGreaterThan(0);
    await user.click(within(table).getAllByRole('button', { name: /^查看迭代提案：/ })[0]);
    expect(within(panel).getByTestId('project-detail-rail')).toBeTruthy();

    // 切回列表：表格消失，卡片回来。
    await user.click(within(viewswitch).getByRole('tab', { name: '列表' }));
    expect(within(panel).queryByRole('table', { name: '迭代提案表' })).toBeNull();
    expect(within(panel).getAllByRole('button', { name: /^查看迭代提案：/ }).length).toBeGreaterThan(0);
  });

  it('reads insights from the live execution data with a portfolio summary, cards and F6 AI-assist (analysis scenario)', async () => {
    const user = userEvent.setup();
    const handleDraftProjectTrackingSync = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectTrackingSync={handleDraftProjectTrackingSync}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });

    // 数据分析排在执行监控之后、复盘管理之前。
    await user.click(within(workbench).getByRole('tab', { name: '数据分析' }));
    const panel = within(workbench).getByRole('region', { name: '数据分析工作台' });

    // 战役达成摘要：必赢战役数 + 假设验证/证伪计数（站在战役达成角度看数据）。
    const summary = within(panel).getByRole('group', { name: '数据分析摘要' });
    expect(within(summary).getByText(/必赢战役/)).toBeTruthy();
    expect(within(summary).getByText(/假设验证/)).toBeTruthy();

    // 项目按承接的必赢战役归组——真实项目自营收车挂在「做强自营收车履约效率」下。
    expect(within(panel).getByRole('region', { name: '战役达成：做强自营收车履约效率' })).toBeTruthy();

    // 演示项目带「演示」标，四类维度满态可评估（含假设证伪）；真实在执行项目诚实呈现「效果未回收 / 待验证」。
    expect(within(panel).getAllByText('演示').length).toBeGreaterThan(0);
    expect(within(panel).getAllByText(/证伪/).length).toBeGreaterThan(0);

    // 点开真实项目自营收车 → 共享详情栏（F5）：业务目标达成进展 + 假设验证台账。
    await user.click(within(panel).getByRole('button', { name: '查看项目成效：自营收车' }));
    const rail = within(panel).getByTestId('project-detail-rail');
    expect(within(rail).getByRole('region', { name: '业务目标达成进展' })).toBeTruthy();
    expect(within(rail).getByRole('region', { name: '假设验证台账' })).toBeTruthy();

    // F6：同一「在讨论区追问 AI」入口 → 真实的项目跟进同步草稿下游（不伪造 AI）。
    const insights = within(workbench).getByRole('region', { name: 'AI 项目组合洞察' });
    const assist = within(insights).getByRole('button', { name: '在讨论区追问 AI' });
    expect(assist.hasAttribute('disabled')).toBe(false);
    await user.click(assist);
    expect(handleDraftProjectTrackingSync).toHaveBeenCalledTimes(1);
    expect(handleDraftProjectTrackingSync.mock.calls[0][0].body).toContain('项目跟进同步：');
  });

  it('turns live insights into loop-closing iteration proposals with a scenario-switch action and F6 AI-assist (iteration scenario)', async () => {
    const user = userEvent.setup();
    const handleDraftProjectTrackingSync = vi.fn();
    const handleScenarioChange = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectTrackingSync={handleDraftProjectTrackingSync}
        onScenarioChange={handleScenarioChange}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });

    // 迭代排在数据分析之后、复盘管理之前。
    await user.click(within(workbench).getByRole('tab', { name: '迭代' }));
    const panel = within(workbench).getByRole('region', { name: '迭代工作台' });

    // 迭代摘要：按类型计数（调整战役 / 升级风险 / 复制打法 / 归档复盘）+ 可执行计数。
    const summary = within(panel).getByRole('group', { name: '迭代摘要' });
    expect(within(summary).getByText(/调整战役/)).toBeTruthy();
    expect(within(summary).getByText(/可执行/)).toBeTruthy();

    // 每条提案一张卡片（同源于数据分析洞察 + 执行健康的实时数据，非 demo），带类型徽标与理由。
    const list = within(panel).getByRole('region', { name: '迭代提案列表' });
    const proposalCards = within(list).getAllByRole('button', { name: /^查看迭代提案：/ });
    expect(proposalCards.length).toBeGreaterThanOrEqual(1);
    expect(within(list).getAllByText(/调整战役|升级风险|复制打法|归档复盘/).length).toBeGreaterThan(0);

    // 闭环动作：每张卡都带一个接回既有机制的动作按钮（反哺更早阶段）。
    const loopCloseButtons = within(list).getAllByRole('button', {
      name: /^(回到战略拆解|反哺立项|去复盘归档|回到项目跟进)：/,
    });
    expect(loopCloseButtons.length).toBe(proposalCards.length);

    // 点选一条提案 → 复用共享详情栏（F5），呈现理由与优先级。
    await user.click(proposalCards[0]);
    const rail = within(panel).getByTestId('project-detail-rail');
    expect(within(rail).getByRole('region', { name: '迭代理由' })).toBeTruthy();
    expect(within(rail).getByText(/优先级/)).toBeTruthy();

    // 闭环动作走的是与 F9 交叉跳转同款的 handleSelectScenario / 受控 onScenarioChange，真实切换场景（无空动作、无伪造 AI）。
    await user.click(within(list).getAllByRole('button', {
      name: /^(回到战略拆解|反哺立项|去复盘归档|回到项目跟进)：/,
    })[0]);
    expect(handleScenarioChange).toHaveBeenCalled();
    const switchedScenarios = handleScenarioChange.mock.calls.map((call) => call[0]);
    expect(switchedScenarios.some((scenario) => ['strategy', 'intake', 'learning'].includes(scenario))).toBe(true);

    // 回到迭代场景，验证 F6：同一「在讨论区追问 AI」入口 → 真实的项目跟进同步草稿下游（不伪造 AI）。
    await user.click(within(workbench).getByRole('tab', { name: '迭代' }));
    const insights = within(workbench).getByRole('region', { name: 'AI 项目组合洞察' });
    const assist = within(insights).getByRole('button', { name: '在讨论区追问 AI' });
    expect(assist.hasAttribute('disabled')).toBe(false);
    await user.click(assist);
    expect(handleDraftProjectTrackingSync).toHaveBeenCalledTimes(1);
    expect(handleDraftProjectTrackingSync.mock.calls[0][0].body).toContain('项目跟进同步：');
  });

  it('summarizes selected project tracking health with compact operational context', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    await user.click(within(tracking).getByRole('button', { name: '查看项目跟进：自营收车' }));

    const detail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });
    // Design B：门禁/交付/健康摘要默认收进「更多指标」，展开后再断言。
    await user.click(within(detail).getByRole('button', { name: /更多指标/ }));
    const health = within(detail).getByRole('region', { name: '项目健康摘要' });

    for (const label of [
      '当前阶段',
      '执行源',
      '需求完成',
      '剩余需求',
      '风险星级',
      '风险处置',
      'PRD状态',
      '沟通状态',
      '效果状态',
      '分析链接',
      '下次检查点',
      'PMO动作',
      'Owner',
      '项目频道',
      'BRD Canvas',
      '需求 List',
      '工作流',
      '证据引用',
      '上线摘要',
      '同步状态',
    ]) {
      expect(within(health).getByRole('article', { name: `健康摘要：${label}` })).toBeTruthy();
    }

    expect(within(health).getByRole('article', { name: '健康摘要：执行源' }).textContent).toContain('内置 List');
    expect(within(health).getByRole('article', { name: '健康摘要：需求完成' }).textContent).toContain('7/10');
    expect(within(health).getByRole('article', { name: '健康摘要：工作流' }).textContent).toContain('项目需求交付');
    expect(within(health).getByRole('article', { name: '健康摘要：BRD Canvas' }).textContent).toContain(
      '自营收车 业务需求文档',
    );
  });

  it('renders a PMO project tracking command board with delivery gates and next actions', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    await user.click(within(tracking).getByRole('button', { name: '查看项目跟进：自营收车' }));

    const detail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });
    // Design B：门禁/交付/健康摘要默认收进「更多指标」，展开后再断言。
    await user.click(within(detail).getByRole('button', { name: /更多指标/ }));
    const commandBoard = within(detail).getByRole('region', { name: '项目跟进控制台' });

    for (const label of [
      '控制状态',
      '上线观察',
      '执行真相',
      '内置 List',
      '租户工作流',
      '立项结论',
      '需求门禁',
      '需求完成',
      '剩余需求',
      '逾期需求',
      'Owner 缺口',
      'PRD 缺口',
      '风险门禁',
      '风险星级',
      'Owner 风险',
      '沟通问题',
      '上线门禁',
      '上线内容',
      '效果回收',
      '分析链接',
      '下一步动作',
      '跟进同步',
      '风险处理讨论',
      '效果回收同步',
      '复盘准备',
    ]) {
      expect(within(commandBoard).getAllByText(label).length).toBeGreaterThan(0);
    }

    expect(within(commandBoard).queryByRole('textbox')).toBeNull();
    expect(within(commandBoard).queryByRole('button', { name: /保存|编辑/ })).toBeNull();
  });

  it('renders a delivery execution packet with twenty requirement and launch checkpoints', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    await user.click(within(tracking).getByRole('button', { name: '查看项目跟进：自营收车' }));

    const detail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });
    // Design B：门禁/交付/健康摘要默认收进「更多指标」，展开后再断言。
    await user.click(within(detail).getByRole('button', { name: /更多指标/ }));
    const packet = within(detail).getByRole('region', { name: '项目交付执行包' });

    for (const group of ['需求台账', '责任与文档', '流程与协同', '上线与风险', '效果与复盘']) {
      expect(within(packet).getByRole('article', { name: group })).toBeTruthy();
    }

    for (const label of [
      '需求总数',
      '已完成',
      '剩余需求',
      '逾期需求',
      'Owner 缺口',
      'PRD 缺口',
      '需求 List',
      'BRD Canvas',
      '执行源',
      '工作流状态',
      '评审来源',
      '同步状态',
      '上线内容',
      '风险星级',
      'Owner 风险',
      '沟通问题',
      '效果回收',
      '分析链接',
      '复盘准备',
      '下一步动作',
    ]) {
      expect(within(packet).getAllByText(label).length).toBeGreaterThan(0);
    }

    expect(within(packet).queryByRole('textbox')).toBeNull();

    await user.click(within(packet).getByRole('button', { name: '处理：效果与复盘' }));
    expect(within(detail).getByRole('region', { name: '项目跟进下一步' }).textContent).toContain(
      '生成效果回收同步',
    );
  });

  it('saves owner risk notes in the project tracking detail without leaving the workbench', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    await user.click(within(tracking).getByRole('button', { name: '查看项目跟进：自营收车' }));

    const detail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });
    const risk = within(detail).getByRole('region', { name: '风险评估' });
    const note = within(risk).getByRole('textbox', { name: 'Owner 风险描述' });

    await user.clear(note);
    await user.type(note, '门店培训排期延后，可能影响首批上线验收。');
    await user.click(within(risk).getByRole('button', { name: '保存跟进详情' }));

    expect(within(risk).getByRole('status', { name: '跟进详情保存状态' }).textContent).toContain('跟进详情已保存');
    expect(within(risk).getByLabelText('已保存 Owner 风险描述').textContent).toContain(
      '门店培训排期延后，可能影响首批上线验收。',
    );
  });

  it('includes saved owner risk notes when drafting a project risk discussion', async () => {
    const user = userEvent.setup();
    const handleDraftProjectTrackingSync = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectTrackingSync={handleDraftProjectTrackingSync}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    await user.click(within(tracking).getByRole('button', { name: '查看项目跟进：自营收车' }));

    const detail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });
    const risk = within(detail).getByRole('region', { name: '风险评估' });
    const note = within(risk).getByRole('textbox', { name: 'Owner 风险描述' });

    await user.clear(note);
    await user.type(note, '门店培训排期延后，可能影响首批上线验收。');
    await user.click(within(risk).getByRole('button', { name: '保存跟进详情' }));
    await user.click(within(risk).getByRole('button', { name: '生成风险处理讨论' }));

    expect(handleDraftProjectTrackingSync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        body: expect.stringContaining('Owner 风险描述\n门店培训排期延后，可能影响首批上线验收。'),
        sourceLabel: '项目风险处理 · 自营收车',
      }),
    );
  });

  it('executes the recommended next action from the project tracking detail', async () => {
    const user = userEvent.setup();
    const handleDraftProjectTrackingSync = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectTrackingSync={handleDraftProjectTrackingSync}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    await user.click(within(tracking).getByRole('button', { name: '查看项目跟进：自营收车' }));

    const detail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });
    const nextAction = within(detail).getByRole('region', { name: '项目跟进下一步' });

    expect(within(nextAction).getByText('推荐动作')).toBeTruthy();
    expect(within(nextAction).getByText('生成效果回收同步')).toBeTruthy();

    await user.click(within(nextAction).getByRole('button', { name: '执行项目跟进下一步：生成效果回收同步' }));

    expect(handleDraftProjectTrackingSync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        sourceLabel: '项目效果回收 · 自营收车',
      }),
    );
    expect(within(nextAction).getByRole('status', { name: '项目跟进下一步执行状态' }).textContent).toContain(
      '已生成项目跟进下一步：生成效果回收同步',
    );
  });

  it('derives project tracking progress from project-channel requirement Lists when available', async () => {
    const user = userEvent.setup();
    const requirementList = createProjectRequirementList();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        projectChannelListItems={createProjectRequirementItems(requirementList.id)}
        projectChannelLists={[requirementList]}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    const table = within(tracking).getByRole('table', { name: '项目跟进项目表' });
    const ownedCarsRow = within(table).getByRole('row', { name: /自营收车/ });

    expect(ownedCarsRow.textContent).toContain('2/3');
    expect(within(ownedCarsRow).getByLabelText('自营收车 需求完成 67%')).toBeTruthy();

    await user.click(within(tracking).getByRole('button', { name: '查看项目跟进：自营收车' }));
    const detail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });

    expect(detail.textContent).toContain('自营收车 已完成 2 个需求交付或验收，剩余 1 个需求需要 Owner 在项目频道确认优先级。');
  });

  it('derives overdue, owner, and PRD health risks from project-channel requirement Lists', async () => {
    const user = userEvent.setup();
    const requirementList = createProjectRequirementList();
    const requirementItems = createProjectRequirementItems(requirementList.id).map((item) =>
      item.id === 'item-owned-req-003'
        ? {
            ...item,
            fieldValues: {
              ...item.fieldValues,
              '产品经理': '',
              '开发负责人': '',
              '测试负责人': 'QA 负责人',
              '完成日期': '2026-06-20',
              '需求文档链接': '',
            },
          }
        : {
            ...item,
            fieldValues: {
              ...item.fieldValues,
              '产品经理': '产品负责人',
              '开发负责人': '开发负责人',
              '测试负责人': '测试负责人',
              '完成日期': '2026-06-25',
              '需求文档链接': 'https://docs.signalhub.local/prd',
            },
          },
    );

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        projectChannelListItems={requirementItems}
        projectChannelLists={[requirementList]}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    await user.click(within(tracking).getByRole('button', { name: '查看项目跟进：自营收车' }));

    const detail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });
    // Design B：门禁/交付/健康摘要默认收进「更多指标」，展开后再断言。
    await user.click(within(detail).getByRole('button', { name: /更多指标/ }));
    const health = within(detail).getByRole('region', { name: '项目健康摘要' });
    expect(within(health).getByRole('article', { name: '健康摘要：逾期需求' }).textContent).toContain('1');
    expect(within(health).getByRole('article', { name: '健康摘要：负责人缺失' }).textContent).toContain('1');
    expect(within(health).getByRole('article', { name: '健康摘要：PRD 缺失' }).textContent).toContain('1');
    expect(within(detail).getByRole('region', { name: '问题汇总' }).textContent).toContain(
      '逾期 1、负责人缺失 1、PRD 缺失 1',
    );
  });

  it('summarizes requirement gaps and resource pressure without opening a crowded tracking page', async () => {
    const user = userEvent.setup();
    const requirementList = createProjectRequirementList();
    const requirementItems = createProjectRequirementItems(requirementList.id).map((item) =>
      item.id === 'item-owned-req-003'
        ? {
            ...item,
            fieldValues: {
              ...item.fieldValues,
              '产品经理': '',
              '开发负责人': '',
              '测试负责人': '',
              '完成日期': '2026-06-20',
              '需求文档链接': '',
            },
          }
        : {
            ...item,
            fieldValues: {
              ...item.fieldValues,
              '产品经理': '产品负责人',
              '开发负责人': '开发负责人',
              '测试负责人': '测试负责人',
              '完成日期': '2026-06-25',
              '需求文档链接': 'https://docs.signalhub.local/prd',
            },
          },
    );

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        projectChannelListItems={requirementItems}
        projectChannelLists={[requirementList]}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '项目跟进' }));

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    // #10：资源压力热力图归入「资源」子节点。
    await user.click(within(tracking).getByRole('tab', { name: '资源' }));
    const pressure = within(tracking).getByRole('region', { name: '资源压力热力图' });
    expect(within(pressure).getByText('研发 / Owner 压力')).toBeTruthy();
    expect(within(pressure).getByText('4 星以上风险')).toBeTruthy();

    await user.click(within(tracking).getByRole('tab', { name: '列表' }));
    await user.click(within(tracking).getByRole('button', { name: '查看项目跟进：自营收车' }));

    const detail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });
    const gaps = within(detail).getByRole('region', { name: '需求风险清单' });
    expect(within(gaps).getByText('OWN-REQ-003')).toBeTruthy();
    expect(within(gaps).getByText('逾期')).toBeTruthy();
    expect(within(gaps).getByText('负责人缺失')).toBeTruthy();
    expect(within(gaps).getByText('PRD 缺失')).toBeTruthy();
  });

  it('uses channel announcement receipts to surface priority publish conflicts and PMO coordination', async () => {
    const user = userEvent.setup();
    const handleDraftProjectTrackingSync = vi.fn();
    const approvedDcnSnapshot = createSubmittedInitiationSnapshot({
      brdDocumentId: 'brd-channel-project-dcn',
      id: 'initiation-channel-project-dcn-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-dcn',
      projectTitle: 'DCN',
      projectType: 'infrastructure',
      status: 'approved_for_priority',
    });
    const messages: ChannelMessage[] = [
      {
        authorId: 'member-pmo',
        authorKind: 'human',
        authorName: '项目管理委员会',
        authorRole: 'PMO',
        channelId: 'channel-project-owned-cars',
        content: '项目优先级接收：自营收车<br><br>本轮项目优先级已发布，请项目频道确认资源承诺。',
        createdAt: '2026-06-25T09:00:00.000Z',
        id: 'message-priority-sync-owned-cars',
        kind: 'message',
        poll: {
          id: 'poll-priority-sync-owned-cars',
          options: [
            { id: 'poll-priority-sync-owned-cars-confirmed', label: '已确认资源', voterIds: ['member-owner'] },
            { id: 'poll-priority-sync-owned-cars-conflict', label: '资源有冲突', voterIds: [] },
            { id: 'poll-priority-sync-owned-cars-pmo', label: '需要 PMO 协调', voterIds: [] },
          ],
          selectionMode: 'single',
          title: '优先级同步确认',
        },
      },
      {
        authorId: 'member-pmo',
        authorKind: 'human',
        authorName: '项目管理委员会',
        authorRole: 'PMO',
        channelId: 'channel-project-dcn',
        content: '项目优先级接收：DCN<br><br>本轮项目优先级已发布，请项目频道确认资源承诺。',
        createdAt: '2026-06-25T09:01:00.000Z',
        id: 'message-priority-sync-dcn',
        kind: 'message',
        poll: {
          id: 'poll-priority-sync-dcn',
          options: [
            { id: 'poll-priority-sync-dcn-confirmed', label: '已确认资源', voterIds: [] },
            { id: 'poll-priority-sync-dcn-conflict', label: '资源有冲突', voterIds: ['member-owner'] },
            { id: 'poll-priority-sync-dcn-pmo', label: '需要 PMO 协调', voterIds: [] },
          ],
          selectionMode: 'single',
          title: '优先级同步确认',
        },
      },
      {
        authorId: 'member-pmo',
        authorKind: 'human',
        authorName: '项目管理委员会',
        authorRole: 'PMO',
        channelId: 'channel-project-dcn',
        content: 'PMO 协调同步：DCN<br><br>已记录资源冲突，等待项目频道确认调整方案。',
        createdAt: '2026-06-25T10:00:00.000Z',
        id: 'message-pmo-coordination-dcn',
        kind: 'message',
        poll: {
          id: 'poll-pmo-coordination-dcn',
          options: [
            { id: 'poll-pmo-coordination-dcn-adjusted', label: '已调整里程碑', voterIds: ['member-owner'] },
            { id: 'poll-pmo-coordination-dcn-open', label: '仍需协调', voterIds: [] },
          ],
          selectionMode: 'single',
          title: 'PMO 协调确认',
        },
      },
    ];

    render(
      <ProjectPriorityWorkbench
        activeScenario="handoff"
        allChannelMessages={messages}
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectTrackingSync={handleDraftProjectTrackingSync}
        selectedModelId="rice"
        showScenarioTabs={false}
        submittedInitiations={[approvedDcnSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '概览' }));
    const receipts = within(workbench).getByRole('region', { name: '频道公告回执' });
    expect(within(receipts).getByText('已确认')).toBeTruthy();
    expect(within(receipts).getByText('冲突项目')).toBeTruthy();
    expect(within(receipts).getByText('待协调')).toBeTruthy();
    expect(within(receipts).getByText('资源有冲突')).toBeTruthy();
    expect(within(receipts).getByText(/PMO 协调确认：已调整里程碑/)).toBeTruthy();

    await user.click(within(receipts).getByRole('button', { name: '生成 PMO 协调：DCN' }));
    expect(handleDraftProjectTrackingSync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        body: expect.stringContaining('PMO 协调确认：已调整里程碑'),
        sourceLabel: '优先级同步回执 · DCN',
      }),
    );
  });

  it('presents priority review as a meeting workspace with AI and committee score columns', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    const meetingWorkspace = within(workbench).getByRole('region', { name: '优先级评审会议工作台' });
    const table = within(meetingWorkspace).getByRole('table', { name: '项目优先级表' });
    for (const column of ['排名', '项目', 'AI 建议分 ↔ 委员会分', '校准', '状态', '评审']) {
      expect(within(table).getByRole('columnheader', { name: column })).toBeTruthy();
    }
    expect(within(meetingWorkspace).getByRole('region', { name: '项目优先级矩阵' })).toBeTruthy();
  });

  it('promotes the ranking table to the first screen with collapsed meeting groups', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    const meetingWorkspace = within(workbench).getByRole('region', { name: '优先级评审会议工作台' });
    const table = within(meetingWorkspace).getByRole('table', { name: '项目优先级表' });
    expect(within(table).getByRole('columnheader', { name: '直达' })).toBeTruthy();

    expect(within(meetingWorkspace).queryByRole('region', { name: '项目优先级决策包' })).toBeNull();

    const calibrationToggle = within(meetingWorkspace).getByRole('button', { name: '折叠分组：校准分歧' });
    const publishToggle = within(meetingWorkspace).getByRole('button', { name: '折叠分组：发布闭环' });
    expect(calibrationToggle.getAttribute('aria-expanded')).toBe('false');
    expect(publishToggle.getAttribute('aria-expanded')).toBe('false');
    expect(within(meetingWorkspace).queryByRole('region', { name: '委员会校准分歧' })).toBeNull();
    expect(within(meetingWorkspace).queryByRole('region', { name: '优先级发布向导' })).toBeNull();
    expect(within(meetingWorkspace).queryByRole('button', { name: '折叠分组：发布回看' })).toBeNull();

    expect(table.compareDocumentPosition(calibrationToggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(table.compareDocumentPosition(publishToggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    expect(within(meetingWorkspace).getByRole('region', { name: '项目优先级矩阵' })).toBeTruthy();

    await user.click(calibrationToggle);
    expect(calibrationToggle.getAttribute('aria-expanded')).toBe('true');
    expect(within(meetingWorkspace).getByRole('region', { name: '委员会校准分歧' })).toBeTruthy();

    await user.click(publishToggle);
    expect(within(meetingWorkspace).getByRole('region', { name: '优先级发布向导' })).toBeTruthy();

    await user.click(calibrationToggle);
    expect(within(meetingWorkspace).queryByRole('region', { name: '委员会校准分歧' })).toBeNull();
  });

  it('expands a ranking row into an inline decision packet with score, owner, risk and next step', async () => {
    const user = userEvent.setup();
    const handleOpenProjectChannel = vi.fn();
    const handleOpenInitiationReviewDiscussion = vi.fn();
    const snapshot = createSubmittedInitiationSnapshot();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onOpenInitiationReviewDiscussion={handleOpenInitiationReviewDiscussion}
        onOpenProjectChannel={handleOpenProjectChannel}
        selectedModelId="rice"
        submittedInitiations={[snapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    const meetingWorkspace = within(workbench).getByRole('region', { name: '优先级评审会议工作台' });
    expect(within(meetingWorkspace).queryByRole('region', { name: '决策包：自营收车' })).toBeNull();

    const packetToggle = within(meetingWorkspace).getByRole('button', { name: '展开决策包：自营收车' });
    expect(packetToggle.getAttribute('aria-expanded')).toBe('false');
    await user.click(packetToggle);
    expect(packetToggle.getAttribute('aria-expanded')).toBe('true');

    const packet = within(meetingWorkspace).getByRole('region', { name: '决策包：自营收车' });
    expect(within(packet).getByText('RICE 明细')).toBeTruthy();
    expect(within(packet).getByText('AI 建议分')).toBeTruthy();
    expect(within(packet).getByText('委员会分')).toBeTruthy();
    expect(within(packet).getByText('分差')).toBeTruthy();
    expect(within(packet).getByText(/负责人：/)).toBeTruthy();
    expect(within(packet).getByText('负责人 / 风险')).toBeTruthy();
    expect(within(packet).getByText('下一步')).toBeTruthy();
    expect(within(packet).getByText(/BRD：brd-channel-project-owned-cars v1/)).toBeTruthy();

    await user.click(within(packet).getByRole('button', { name: '从决策包打开项目频道：自营收车' }));
    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-owned-cars', 'discussion');

    await user.click(within(packet).getByRole('button', { name: '从决策包打开 BRD：自营收车' }));
    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-owned-cars', 'canvas');

    await user.click(within(packet).getByRole('button', { name: '从决策包进入评审讨论：自营收车' }));
    expect(handleOpenInitiationReviewDiscussion).not.toHaveBeenCalled();
    expect(within(workbench).getByRole('complementary', { name: '评审投票抽屉：自营收车' })).toBeTruthy();
    expect(within(meetingWorkspace).getByRole('region', { name: '决策包：自营收车' })).toBeTruthy();

    await user.click(packetToggle);
    expect(packetToggle.getAttribute('aria-expanded')).toBe('false');
    expect(within(meetingWorkspace).queryByRole('region', { name: '决策包：自营收车' })).toBeNull();
  });

  it('keeps per-row direct links wired to BRD, review discussion and project channel', async () => {
    const user = userEvent.setup();
    const handleOpenProjectChannel = vi.fn();
    const handleOpenInitiationReviewDiscussion = vi.fn();
    const snapshot = createSubmittedInitiationSnapshot();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onOpenInitiationReviewDiscussion={handleOpenInitiationReviewDiscussion}
        onOpenProjectChannel={handleOpenProjectChannel}
        selectedModelId="rice"
        submittedInitiations={[snapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    const table = within(workbench).getByRole('table', { name: '项目优先级表' });

    // BRD 直达文档（canvas）标签页，频道直达讨论（discussion）标签页——两个直达按钮请求不同的工作区 tab。
    await user.click(within(table).getByRole('button', { name: '从排序表打开 BRD：自营收车' }));
    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-owned-cars', 'canvas');

    await user.click(within(table).getByRole('button', { name: '从排序表打开项目频道：自营收车' }));
    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-owned-cars', 'discussion');

    await user.click(within(table).getByRole('button', { name: '从排序表进入评审讨论：自营收车' }));
    expect(handleOpenInitiationReviewDiscussion).not.toHaveBeenCalled();
    expect(within(workbench).getByRole('complementary', { name: '评审投票抽屉：自营收车' })).toBeTruthy();
    expect(within(workbench).getByRole('table', { name: '项目优先级表' })).toBeTruthy();

    const reviewLinkWithoutSnapshot = within(table).getByRole('button', {
      name: '从排序表进入评审讨论：品类动效',
    }) as HTMLButtonElement;
    expect(reviewLinkWithoutSnapshot.disabled).toBe(true);
  });

  it('opens the review vote drawer beside the ranking table without hiding the inline packet', async () => {
    const user = userEvent.setup();
    const snapshot = createSubmittedInitiationSnapshot();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(snapshot)}
        submittedInitiations={[snapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    expect(within(workbench).queryByRole('complementary', { name: '评审投票抽屉：自营收车' })).toBeNull();
    expect(within(workbench).getByRole('complementary', { name: '项目优先级详情' })).toBeTruthy();

    await user.click(within(workbench).getByRole('button', { name: '展开决策包：自营收车' }));
    await user.click(within(workbench).getByRole('button', { name: '从排序表进入评审讨论：自营收车' }));

    const drawer = within(workbench).getByRole('complementary', { name: '评审投票抽屉：自营收车' });
    expect(within(workbench).getByRole('table', { name: '项目优先级表' })).toBeTruthy();
    expect(within(workbench).getByRole('region', { name: '决策包：自营收车' })).toBeTruthy();
    expect(within(workbench).queryByRole('complementary', { name: '项目优先级详情' })).toBeNull();

    const scoreSection = within(drawer).getByRole('region', { name: '模型得分明细：自营收车' });
    expect(within(scoreSection).getByText('综合评估值')).toBeTruthy();
    expect(within(scoreSection).getByText('AI 建议分')).toBeTruthy();
    expect(within(scoreSection).getByText('委员会分')).toBeTruthy();
    expect(within(scoreSection).getByText('分差')).toBeTruthy();
    expect(within(scoreSection).getByText(/来自 Reach x Impact x Confidence \/ Effort/)).toBeTruthy();

    const voteStatus = within(drawer).getByRole('status');
    expect(voteStatus.textContent).toContain('1/2 票');
    expect(voteStatus.textContent).toContain('裁决预览：通过 1 票领先');
  });

  it('switches the review vote drawer content when opening review from another row', async () => {
    const user = userEvent.setup();
    const ownedCarsSnapshot = createSubmittedInitiationSnapshot();
    const categoryMotionSnapshot = createSubmittedInitiationSnapshot({
      auditId: 'audit-initiation-channel-project-category-motion-1',
      brdDocumentId: 'brd-channel-project-category-motion',
      id: 'initiation-channel-project-category-motion-1',
      projectChannelId: 'channel-project-category-motion',
      projectTitle: '品类动效',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        submittedInitiations={[ownedCarsSnapshot, categoryMotionSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    await user.click(within(workbench).getByRole('button', { name: '从排序表进入评审讨论：自营收车' }));
    expect(within(workbench).getByRole('complementary', { name: '评审投票抽屉：自营收车' })).toBeTruthy();

    await user.click(within(workbench).getByRole('button', { name: '从排序表进入评审讨论：品类动效' }));
    expect(within(workbench).queryByRole('complementary', { name: '评审投票抽屉：自营收车' })).toBeNull();
    expect(within(workbench).getByRole('complementary', { name: '评审投票抽屉：品类动效' })).toBeTruthy();
  });

  it('casts a drawer vote through the same intake review vote callback and reads my vote from the persistent poll', async () => {
    const user = userEvent.setup();
    const handleCastReviewVote = vi.fn();
    const snapshot = createSubmittedInitiationSnapshot();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onCastReviewVote={handleCastReviewVote}
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(
          snapshot,
          [
            { label: '通过', votes: 1 },
            { label: '有条件通过', votes: 0 },
            { label: '退回修改', votes: 0 },
            { label: '不通过', votes: 0 },
          ],
          '通过',
        )}
        submittedInitiations={[snapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));
    await user.click(within(workbench).getByRole('button', { name: '从排序表进入评审讨论：自营收车' }));

    const drawer = within(workbench).getByRole('complementary', { name: '评审投票抽屉：自营收车' });
    // 「我的投票」直接读持久 poll 派生的评审信号（myVoteOptionLabel）。
    expect(within(drawer).getByText('我的投票：通过')).toBeTruthy();

    await user.click(within(drawer).getByRole('button', { name: '抽屉投票：有条件通过' }));
    expect(handleCastReviewVote).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: snapshot.id }),
      '有条件通过',
    );

    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));
    expect(within(workbench).queryByRole('complementary', { name: '评审投票抽屉：自营收车' })).toBeNull();

    // intake 评审线程工作卡与评审抽屉共用同一投票回调与持久 poll 真值。
    const workCard = within(workbench).getByRole('region', { name: '评审线程工作卡：自营收车' });
    expect(within(workCard).getByText('我的投票：通过')).toBeTruthy();
    await user.click(within(workCard).getByRole('button', { name: '投票选项：退回修改 0 票' }));
    expect(handleCastReviewVote).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: snapshot.id }),
      '退回修改',
    );
  });

  it('lists the review discussion thread read-only in the drawer with a quick follow-up entry', async () => {
    const user = userEvent.setup();
    const handleOpenInitiationReviewDiscussion = vi.fn();
    const snapshot = createSubmittedInitiationSnapshot();
    const reviewMessages: ChannelMessage[] = [
      {
        authorId: 'member-pmo',
        authorKind: 'human',
        authorName: 'PMO',
        authorRole: 'PMO',
        channelId: 'channel-project-management',
        content: '<p>立项评审：自营收车</p><p>评委请在本线程回复意见。</p>',
        createdAt: '2026-06-24T10:00:00.000Z',
        id: 'message-review-root',
        kind: 'message',
        sourceRefs: [`project-initiation:${snapshot.id}`],
      },
      {
        authorId: 'member-tech-lead',
        authorKind: 'human',
        authorName: '技术负责人',
        authorRole: '技术负责人',
        channelId: 'channel-project-management',
        content: '数据基线需要补充门店维度。',
        createdAt: '2026-06-24T11:30:00.000Z',
        id: 'message-review-reply-1',
        kind: 'message',
        replyToMessageId: 'message-review-root',
      },
    ];

    render(
      <ProjectPriorityWorkbench
        allChannelMessages={reviewMessages}
        channelId="channel-project-management"
        channelName="项目管理"
        onOpenInitiationReviewDiscussion={handleOpenInitiationReviewDiscussion}
        selectedModelId="rice"
        submittedInitiations={[snapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));
    await user.click(within(workbench).getByRole('button', { name: '从排序表进入评审讨论：自营收车' }));

    const drawer = within(workbench).getByRole('complementary', { name: '评审投票抽屉：自营收车' });
    const commentsSection = within(drawer).getByRole('region', { name: '评审评论：自营收车' });
    expect(within(commentsSection).getByText('PMO')).toBeTruthy();
    expect(within(commentsSection).getByText(/立项评审：自营收车/)).toBeTruthy();
    expect(within(commentsSection).getByText('数据基线需要补充门店维度。')).toBeTruthy();
    expect(within(commentsSection).getByText(/待追问：/)).toBeTruthy();

    await user.click(within(commentsSection).getByRole('button', { name: '去讨论区追问：自营收车' }));
    expect(handleOpenInitiationReviewDiscussion).toHaveBeenCalledWith(
      expect.objectContaining({ projectTitle: '自营收车', status: 'submitted' }),
    );
    expect(within(workbench).queryByRole('complementary', { name: '评审投票抽屉：自营收车' })).toBeNull();
  });

  it('keeps drawer direct links wired to BRD, project channel and the full review discussion', async () => {
    const user = userEvent.setup();
    const handleOpenProjectChannel = vi.fn();
    const handleOpenInitiationReviewDiscussion = vi.fn();
    const snapshot = createSubmittedInitiationSnapshot();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onOpenInitiationReviewDiscussion={handleOpenInitiationReviewDiscussion}
        onOpenProjectChannel={handleOpenProjectChannel}
        selectedModelId="rice"
        submittedInitiations={[snapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));
    await user.click(within(workbench).getByRole('button', { name: '从排序表进入评审讨论：自营收车' }));

    const drawer = within(workbench).getByRole('complementary', { name: '评审投票抽屉：自营收车' });

    await user.click(within(drawer).getByRole('button', { name: '从评审抽屉打开 BRD：自营收车' }));
    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-owned-cars', 'canvas');

    await user.click(within(drawer).getByRole('button', { name: '从评审抽屉打开项目频道：自营收车' }));
    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-owned-cars', 'discussion');

    await user.click(within(drawer).getByRole('button', { name: '进入完整评审讨论：自营收车' }));
    expect(handleOpenInitiationReviewDiscussion).toHaveBeenCalledWith(
      expect.objectContaining({ projectChannelId: 'channel-project-owned-cars', status: 'submitted' }),
    );
    expect(within(workbench).queryByRole('complementary', { name: '评审投票抽屉：自营收车' })).toBeNull();
  });

  it('closes the review vote drawer with Escape and the close button while keeping the table', async () => {
    const user = userEvent.setup();
    const snapshot = createSubmittedInitiationSnapshot();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        submittedInitiations={[snapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    await user.click(within(workbench).getByRole('button', { name: '从排序表进入评审讨论：自营收车' }));
    expect(within(workbench).getByRole('complementary', { name: '评审投票抽屉：自营收车' })).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(within(workbench).queryByRole('complementary', { name: '评审投票抽屉：自营收车' })).toBeNull();
    expect(within(workbench).getByRole('table', { name: '项目优先级表' })).toBeTruthy();
    expect(within(workbench).getByRole('complementary', { name: '项目优先级详情' })).toBeTruthy();

    await user.click(within(workbench).getByRole('button', { name: '从排序表进入评审讨论：自营收车' }));
    await user.click(within(workbench).getByRole('button', { name: '关闭评审抽屉' }));
    expect(within(workbench).queryByRole('complementary', { name: '评审投票抽屉：自营收车' })).toBeNull();
  });

  it('guides priority publishing as a channel announcement workflow with receipts', async () => {
    const user = userEvent.setup();
    const handleDraftProjectPriorityAnnouncement = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectPriorityAnnouncement={handleDraftProjectPriorityAnnouncement}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));
    await user.click(within(workbench).getByRole('button', { name: '折叠分组：发布闭环' }));

    const publish = within(workbench).getByRole('region', { name: '优先级发布向导' });
    for (const step of ['排序校准', '生成公告', '同步项目频道', '回执确认', 'PMO 协调']) {
      expect(within(publish).getByText(step)).toBeTruthy();
    }

    await user.click(within(publish).getByRole('button', { name: '发布项目优先级公告' }));
    expect(handleDraftProjectPriorityAnnouncement).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.stringContaining('项目优先级发布'),
        sourceLabel: expect.stringContaining('项目优先级排序'),
      }),
    );
  });

  it('keeps a priority publish history so PMO can review announcement and receipt status', async () => {
    const user = userEvent.setup();
    const handleDraftProjectPriorityAnnouncement = vi.fn();
    const handleScenarioChange = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectPriorityAnnouncement={handleDraftProjectPriorityAnnouncement}
        onScenarioChange={handleScenarioChange}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));
    await user.click(within(workbench).getByRole('button', { name: '折叠分组：发布闭环' }));

    const publish = within(workbench).getByRole('region', { name: '优先级发布向导' });
    await user.click(within(publish).getByRole('button', { name: '发布项目优先级公告' }));

    await user.click(within(workbench).getByRole('button', { name: '折叠分组：发布回看' }));
    const history = within(workbench).getByRole('region', { name: '优先级发布回看' });
    expect(within(history).getByText('最近发布')).toBeTruthy();
    expect(within(history).getByText('RICE')).toBeTruthy();
    expect(within(history).getByText('等待频道回执')).toBeTruthy();
    expect(within(history).getByText(/项目优先级发布/)).toBeTruthy();

    await user.click(within(history).getByRole('button', { name: '查看频道回执' }));
    expect(handleScenarioChange).toHaveBeenLastCalledWith('handoff');
    expect(within(workbench).getByRole('region', { name: '项目跟进看板' })).toBeTruthy();
  });

  it('creates a pending receipt queue immediately after local priority publishing', async () => {
    const user = userEvent.setup();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectPriorityAnnouncement={vi.fn()}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));
    await user.click(within(workbench).getByRole('button', { name: '折叠分组：发布闭环' }));
    await user.click(
      within(workbench).getByRole('button', {
        name: '发布项目优先级公告',
      }),
    );
    await user.click(within(workbench).getByRole('button', { name: '折叠分组：发布回看' }));
    await user.click(within(workbench).getByRole('button', { name: '查看频道回执' }));

    await user.click(within(workbench).getByRole('tab', { name: '概览' }));
    const receipts = within(workbench).getByRole('region', { name: '频道公告回执' });
    const pendingMetric = within(receipts).getByRole('article', { name: '同步回执指标：待确认' });
    expect(pendingMetric.textContent).toContain('1');
    expect(within(receipts).getByText('待确认')).toBeTruthy();
    expect(within(pendingMetric).getByText('等待项目频道 Owner 回执。')).toBeTruthy();
    expect(within(receipts).getByText('自营收车')).toBeTruthy();
  });

  it('lets PMO generate a compact follow-up for pending priority receipt projects', async () => {
    const user = userEvent.setup();
    const handleDraftProjectTrackingSync = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectPriorityAnnouncement={vi.fn()}
        onDraftProjectTrackingSync={handleDraftProjectTrackingSync}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));
    await user.click(within(workbench).getByRole('button', { name: '折叠分组：发布闭环' }));
    await user.click(within(workbench).getByRole('button', { name: '发布项目优先级公告' }));
    await user.click(within(workbench).getByRole('button', { name: '折叠分组：发布回看' }));
    await user.click(within(workbench).getByRole('button', { name: '查看频道回执' }));

    await user.click(within(workbench).getByRole('tab', { name: '概览' }));
    const receipts = within(workbench).getByRole('region', { name: '频道公告回执' });
    const ownedCarsReceipt = within(receipts).getByRole('article', { name: '回执项目：自营收车' });

    expect(within(ownedCarsReceipt).getByText('本轮发布待回执')).toBeTruthy();

    await user.click(within(ownedCarsReceipt).getByRole('button', { name: '生成回执追问：自营收车' }));

    expect(handleDraftProjectTrackingSync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        body: expect.stringContaining('项目优先级回执追问：自营收车'),
        sourceLabel: '优先级回执追问 · 自营收车',
      }),
    );
    expect(within(ownedCarsReceipt).getByRole('status', { name: '回执追问状态：自营收车' }).textContent).toContain(
      '回执追问已生成：自营收车',
    );
  });

  it('opens the source project channel directly from the priority receipt queue', async () => {
    const user = userEvent.setup();
    const handleOpenProjectChannel = vi.fn();
    const syncMessage: ChannelMessage = {
      authorId: 'member-pmo',
      authorKind: 'human',
      authorName: '项目管理委员会',
      authorRole: 'PMO',
      channelId: 'channel-project-owned-cars',
      content: '项目优先级接收：自营收车<br><br>本轮项目优先级已发布，请项目频道确认资源承诺。',
      createdAt: '2026-06-25T09:00:00.000Z',
      id: 'message-priority-sync-owned-cars',
      kind: 'message',
      poll: {
        id: 'poll-priority-sync-owned-cars',
        options: [
          { id: 'poll-priority-sync-owned-cars-confirmed', label: '已确认资源', voterIds: [] },
          { id: 'poll-priority-sync-owned-cars-conflict', label: '资源有冲突', voterIds: [] },
          { id: 'poll-priority-sync-owned-cars-pmo', label: '需要 PMO 协调', voterIds: [] },
        ],
        selectionMode: 'single',
        title: '优先级同步确认',
      },
    };

    render(
      <ProjectPriorityWorkbench
        activeScenario="handoff"
        allChannelMessages={[syncMessage]}
        channelId="channel-project-management"
        channelName="项目管理"
        onOpenProjectChannel={handleOpenProjectChannel}
        selectedModelId="rice"
        showScenarioTabs={false}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '概览' }));
    const receipts = within(workbench).getByRole('region', { name: '频道公告回执' });
    await user.click(within(receipts).getByRole('button', { name: '打开项目频道：自营收车' }));

    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-owned-cars');
  });

  it('surfaces committee calibration gaps as a meeting discussion queue', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    const meetingWorkspace = within(workbench).getByRole('region', { name: '优先级评审会议工作台' });
    await user.click(within(meetingWorkspace).getByRole('button', { name: '折叠分组：校准分歧' }));
    const calibrationQueue = within(meetingWorkspace).getByRole('region', { name: '委员会校准分歧' });
    const calibrationItems = within(calibrationQueue).getAllByRole('article', { name: /校准分歧：/ });

    expect(calibrationItems.length).toBeGreaterThan(0);
    expect(calibrationItems[0].textContent).toContain('AI');
    expect(calibrationItems[0].textContent).toContain('委员会');
    expect(calibrationItems[0].textContent).toContain('差异');

    const firstProjectName = within(calibrationItems[0]).getByRole('heading', { level: 4 }).textContent ?? '';
    await user.click(within(calibrationItems[0]).getByRole('button', { name: `讨论校准分歧：${firstProjectName}` }));

    const inspector = within(workbench).getByRole('complementary', { name: '项目优先级详情' });
    expect(within(inspector).getByDisplayValue(firstProjectName)).toBeTruthy();
  });

  it('answers portfolio health and attention up top, keeping governance tools collapsed until expanded (#5)', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const overview = screen.getByRole('region', { name: '项目组合总览' });

    // 一句话「组合健康」答案条 + 指标。
    const health = within(overview).getByRole('region', { name: '组合健康' });
    expect(within(health).getByText('在管项目')).toBeTruthy();
    expect(within(health).getByText('需关注')).toBeTruthy();

    // 「需关注」区始终在场（条件触发：有异常则列清单，否则给一句安心话）。
    expect(within(overview).getByRole('region', { name: '需关注' })).toBeTruthy();

    // 默认可直接浏览项目组合表。
    expect(within(overview).getByRole('table', { name: '项目组合表' })).toBeTruthy();

    // 治理看板默认收进折叠抽屉，不铺平在首屏。
    expect(within(overview).queryByRole('region', { name: 'PMO 总览行动雷达' })).toBeNull();
    expect(within(overview).queryByRole('region', { name: '项目 P1 闭环' })).toBeNull();
    expect(within(overview).queryByRole('region', { name: '项目 P2 运营交接' })).toBeNull();

    // 展开后治理看板恢复可达，功能未丢。
    await user.click(within(overview).getByRole('button', { name: '治理与运营工具' }));
    expect(within(overview).getByRole('region', { name: 'PMO 总览行动雷达' })).toBeTruthy();
    expect(within(overview).getByRole('region', { name: '项目 P1 闭环' })).toBeTruthy();
    expect(within(overview).getByRole('region', { name: '委员会处置闭环证据' })).toBeTruthy();
  });

  it('shows named health dimensions in the overview and drills into a scenario from a flagged one (④)', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const overview = within(workbench).getByRole('region', { name: '项目组合总览' });
    const health = within(overview).getByRole('region', { name: '组合健康' });
    const dimensions = within(health).getByRole('group', { name: '健康维度' });

    // 五个命名维度（Jira Align 式，非单一综合分）。
    for (const label of ['进度', '风险', '资源', '材料', '评审']) {
      expect(within(dimensions).getByText(new RegExp(`^${label} `))).toBeTruthy();
    }

    // demo 组合有风险/资源/材料问题 → 至少一个维度被标记、可下钻。
    const drillButtons = within(dimensions).getAllByRole('button', { name: /^下钻健康维度：/ });
    expect(drillButtons.length).toBeGreaterThan(0);

    // 点一个被标记的维度 → 下钻离开总览，进入对应场景。
    expect(within(workbench).getByRole('tab', { name: '项目总览' }).getAttribute('aria-selected')).toBe('true');
    await user.click(drillButtons[0]);
    expect(within(workbench).getByRole('tab', { name: '项目总览' }).getAttribute('aria-selected')).toBe('false');
  });

  it('rolls up the must-win battles in the overview and drills back to 战略拆解 (①)', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const overview = within(workbench).getByRole('region', { name: '项目组合总览' });

    // 战略 → 组合 spine：必赢战役被卷进总览，每支一张健康卡。
    const rollup = within(overview).getByRole('region', { name: '必赢战役覆盖' });
    const betCards = within(rollup).getAllByRole('button', { name: /^到战略拆解查看必赢战役：/ });
    expect(betCards.length).toBeGreaterThan(0);

    // 点一支战役 → 下钻回 ① 战略拆解（一根 spine 贯穿飞轮）。
    await user.click(betCards[0]);
    expect(within(workbench).getByRole('tab', { name: '战略拆解' }).getAttribute('aria-selected')).toBe('true');
    expect(within(workbench).getByRole('region', { name: '战略拆解工作台' })).toBeTruthy();
  });

  it('renders project overview as a distribution chart plus a faceted portfolio table', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const overview = screen.getByRole('region', { name: '项目组合总览' });
    expect(within(overview).getByRole('region', { name: '项目状态分布图' })).toBeTruthy();
    expect(within(overview).getByRole('img', { name: /项目状态分布/ })).toBeTruthy();
    expect(within(overview).queryByRole('region', { name: 'S级项目进展图' })).toBeNull();
    // Design C：风险 / 资源两张条形图并进组合表的可切换切面。
    expect(within(overview).queryByRole('region', { name: '风险警示图' })).toBeNull();
    expect(within(overview).queryByRole('region', { name: '资源压力图' })).toBeNull();
    const facets = within(overview).getByRole('group', { name: '组合表切面' });
    for (const facet of ['分布', '风险', '资源', '进度']) {
      expect(within(facets).getByRole('button', { name: `按切面查看组合表：${facet}` })).toBeTruthy();
    }

    const table = within(overview).getByRole('table', { name: '项目组合表' });
    for (const column of ['项目', '承接必赢战役', '阶段', '进度', '风险等级', '资源压力', '操作']) {
      expect(within(table).getByRole('columnheader', { name: column })).toBeTruthy();
    }
    expect(within(table).queryByRole('columnheader', { name: '等级' })).toBeNull();
    expect(within(table).queryByRole('columnheader', { name: '执行模式' })).toBeNull();
    expect(within(table).getByRole('row', { name: /自营收车/ })).toBeTruthy();
    expect(within(table).getByRole('row', { name: /品类动效/ })).toBeTruthy();
    expect(within(table).getByLabelText('自营收车 进度 72%')).toBeTruthy();
    expect(within(table).getByLabelText('C2C专项 风险等级 5 星')).toBeTruthy();
    expect(within(table).getByRole('button', { name: '从项目组合表打开项目频道：自营收车' })).toBeTruthy();

    // 承接必赢战役列：自营收车承接「做强自营收车履约效率」，可点回战略拆解；未承接项目置灰。
    expect(
      within(table).getByRole('button', { name: '到战略拆解查看承接战役：做强自营收车履约效率' }),
    ).toBeTruthy();
    expect(within(table).getAllByText('未承接').length).toBeGreaterThan(0);

    await user.click(within(table).getByRole('button', { name: '查看项目详情：C2C专项' }));

    const detail = within(overview).getByRole('complementary', { name: '项目总览详情' });
    expect(within(detail).getByRole('heading', { name: 'C2C专项' })).toBeTruthy();
    expect(within(detail).getByText('风险内容描述')).toBeTruthy();
    expect(within(detail).getByText(/进度落后/)).toBeTruthy();
    expect(within(detail).getByText(/项目 Owner 描述/)).toBeTruthy();
  });

  it('keeps project overview manageable with PMO role-aware saved views', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const overview = screen.getByRole('region', { name: '项目组合总览' });
    const savedViews = within(overview).getByRole('toolbar', { name: '项目总览保存视图' });
    expect(within(savedViews).getByRole('button', { name: /保存视图：全部项目/ }).getAttribute('aria-pressed')).toBe('true');
    expect(within(savedViews).getByRole('button', { name: /保存视图：待评审/ })).toBeTruthy();
    expect(within(savedViews).getByRole('button', { name: /保存视图：风险阻塞/ })).toBeTruthy();
    expect(within(savedViews).getByRole('button', { name: /保存视图：资源冲突/ })).toBeTruthy();

    await user.click(within(savedViews).getByRole('button', { name: /保存视图：风险阻塞/ }));

    expect(within(savedViews).getByRole('button', { name: /保存视图：风险阻塞/ }).getAttribute('aria-pressed')).toBe('true');
    expect(within(overview).getByText('当前视图：风险阻塞')).toBeTruthy();
    const table = within(overview).getByRole('table', { name: '项目组合表' });
    expect(within(table).getByRole('row', { name: /C2C专项/ })).toBeTruthy();

    await user.click(within(savedViews).getByRole('button', { name: /保存视图：资源冲突/ }));

    expect(within(overview).getByText('当前视图：资源冲突')).toBeTruthy();
    expect(within(table).getAllByRole('row').length).toBeGreaterThan(1);
  });

  it('surfaces project-channel initiation snapshots in the overview before approval', async () => {
    const user = userEvent.setup();
    const handleOpenProjectChannel = vi.fn();
    const submittedSnapshot = createSubmittedInitiationSnapshot({
      brdDocumentId: 'brd-channel-project-ai-pricing',
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
      status: 'under_review',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onOpenProjectChannel={handleOpenProjectChannel}
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(submittedSnapshot, [
          { label: '通过', votes: 0 },
          { label: '有条件通过', votes: 0 },
          { label: '退回修改', votes: 0 },
          { label: '不通过', votes: 0 },
        ])}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const overview = screen.getByRole('region', { name: '项目组合总览' });
    const distribution = within(overview).getByRole('region', { name: '项目状态分布图' });
    expect(within(distribution).getByLabelText('委员会评审 1 个项目')).toBeTruthy();

    const table = within(overview).getByRole('table', { name: '项目组合表' });
    const row = within(table).getByRole('row', { name: /AI定价专项/ });
    expect(row.textContent).toContain('委员会评审');
    expect(row.textContent).toContain('中压力');
    expect(within(row).getByLabelText('AI定价专项 进度 35%')).toBeTruthy();

    await user.click(within(row).getByRole('button', { name: '从项目组合表打开项目频道：AI定价专项' }));
    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-ai-pricing');
  });

  it('shows initiation provenance in overview detail and can enter the review discussion', async () => {
    const user = userEvent.setup();
    const handleOpenInitiationReviewDiscussion = vi.fn();
    const submittedSnapshot = createSubmittedInitiationSnapshot({
      auditId: 'audit-initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      brdDocumentId: 'brd-channel-project-ai-pricing',
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
      status: 'under_review',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onOpenInitiationReviewDiscussion={handleOpenInitiationReviewDiscussion}
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(submittedSnapshot, [
          { label: '通过', votes: 1 },
          { label: '有条件通过', votes: 0 },
          { label: '退回修改', votes: 0 },
          { label: '不通过', votes: 0 },
        ])}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const overview = screen.getByRole('region', { name: '项目组合总览' });
    const table = within(overview).getByRole('table', { name: '项目组合表' });
    await user.click(within(table).getByRole('button', { name: '查看项目详情：AI定价专项' }));

    const detail = within(overview).getByRole('complementary', { name: '项目总览详情' });
    const provenance = within(detail).getByRole('region', { name: '总览立项来源' });
    expect(within(provenance).getByText('状态：委员会评审')).toBeTruthy();
    expect(within(provenance).getByText('投票摘要：通过 1 票领先')).toBeTruthy();
    expect(within(provenance).getByText('BRD：brd-channel-project-ai-pricing v1')).toBeTruthy();
    expect(within(provenance).getByText('审计：audit-initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z')).toBeTruthy();

    await user.click(within(provenance).getByRole('button', { name: '从总览进入评审讨论：AI定价专项' }));
    expect(handleOpenInitiationReviewDiscussion).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectChannelId: 'channel-project-ai-pricing',
        projectTitle: 'AI定价专项',
      }),
    );
  });

  it('surfaces a PMO overview action radar with twenty focused scan points and scenario handoffs', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const overview = within(workbench).getByRole('region', { name: '项目组合总览' });
    await expandOverviewGovernance(user, workbench);
    const radar = within(overview).getByRole('region', { name: 'PMO 总览行动雷达' });

    for (const group of ['风险与资源', '立项评审', '优先级决策', '交付跟进', '复盘学习']) {
      expect(within(radar).getByRole('article', { name: group })).toBeTruthy();
    }

    for (const label of [
      '关键风险',
      '高风险星级',
      '进度落后',
      '高资源压力',
      '待评审立项',
      '补证项目',
      '投票待收敛',
      'BRD 缺口',
      '待排序项目',
      'S级保障',
      '模型校准',
      '发布回执',
      '需求推进',
      '待效果回收',
      'Owner 缺口',
      'PRD 缺口',
      '复盘准备',
      '效果待补证',
      '知识待回流',
      '学习归档',
    ]) {
      expect(within(radar).getByText(label)).toBeTruthy();
    }

    expect(within(radar).queryByRole('textbox')).toBeNull();

    await user.click(within(radar).getByRole('button', { name: '处理：立项评审' }));
    expect(within(workbench).getByRole('region', { name: '立项审核池' })).toBeTruthy();
  });

  it('surfaces a project governance cadence center with twenty reusable meeting checks', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const overview = within(workbench).getByRole('region', { name: '项目组合总览' });
    await expandOverviewGovernance(user, workbench);
    const cadence = within(overview).getByRole('region', { name: '项目治理节奏中心' });

    expect(within(cadence).getByText('20 项')).toBeTruthy();
    expect(within(cadence).getByRole('region', { name: '会前议程' })).toBeTruthy();
    expect(within(cadence).getByText('自动化与外接')).toBeTruthy();
    expect(within(cadence).getByText(/执行系统映射/)).toBeTruthy();

    await user.click(within(cadence).getByRole('button', { name: '处理治理组：自动化与外接' }));

    expect(within(workbench).getByRole('region', { name: '项目跟进看板' })).toBeTruthy();
  });

  it('turns governance cadence into a committee meeting cockpit from the overview', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const overview = within(workbench).getByRole('region', { name: '项目组合总览' });
    await expandOverviewGovernance(user, workbench);
    const meeting = within(overview).getByRole('region', { name: '项目委员会会议模式' });

    expect(within(meeting).getByText('20 项议程')).toBeTruthy();
    expect(within(meeting).getByRole('region', { name: '会议决策槽' })).toBeTruthy();
    expect(within(meeting).getByRole('region', { name: '会议纪要草稿' })).toBeTruthy();

    await user.click(within(meeting).getByRole('button', { name: '处理会议阶段：优先级发布' }));

    expect(within(workbench).getByRole('region', { name: '优先级评审会议工作台' })).toBeTruthy();
  });

  it('turns committee meeting output into a follow-through board from the overview', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const overview = within(workbench).getByRole('region', { name: '项目组合总览' });
    await expandOverviewGovernance(user, workbench);
    const followThrough = within(overview).getByRole('region', { name: '委员会会后动作追踪' });

    expect(within(followThrough).getByText('20 项动作')).toBeTruthy();
    expect(within(followThrough).getByRole('region', { name: '会后动作队列' })).toBeTruthy();
    expect(within(followThrough).getByRole('region', { name: '同步草稿' })).toBeTruthy();

    await user.click(within(followThrough).getByRole('button', { name: '打开动作：高风险项目处理' }));

    expect(within(workbench).getByRole('region', { name: '项目跟进看板' })).toBeTruthy();
  });

  it('turns committee follow-through actions into an owner receipt board from the overview', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const overview = within(workbench).getByRole('region', { name: '项目组合总览' });
    await expandOverviewGovernance(user, workbench);
    const receiptBoard = within(overview).getByRole('region', { name: '委员会动作回执看板' });

    expect(within(receiptBoard).getByText('20 项回执')).toBeTruthy();
    expect(within(receiptBoard).getByRole('region', { name: '升级队列' })).toBeTruthy();
    expect(within(receiptBoard).getByRole('region', { name: '提醒草稿' })).toBeTruthy();

    await user.click(within(receiptBoard).getByRole('button', { name: '打开回执：高风险项目处理' }));

    expect(within(workbench).getByRole('region', { name: '项目跟进看板' })).toBeTruthy();
  });

  it('turns owner receipts into a PMO escalation plan from the overview', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const overview = within(workbench).getByRole('region', { name: '项目组合总览' });
    await expandOverviewGovernance(user, workbench);
    const escalationPlan = within(overview).getByRole('region', { name: '委员会升级处置计划' });

    expect(within(escalationPlan).getByText('20 项处置')).toBeTruthy();
    expect(within(escalationPlan).getByRole('region', { name: '立即处置' })).toBeTruthy();
    expect(within(escalationPlan).getByRole('region', { name: '处置摘要' })).toBeTruthy();

    await user.click(within(escalationPlan).getByRole('button', { name: '打开处置：高风险项目处理' }));

    expect(within(workbench).getByRole('region', { name: '项目跟进看板' })).toBeTruthy();
  });

  it('turns escalation interventions into closure evidence from the overview', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const overview = within(workbench).getByRole('region', { name: '项目组合总览' });
    await expandOverviewGovernance(user, workbench);
    const closureEvidence = within(overview).getByRole('region', { name: '委员会处置闭环证据' });

    expect(within(closureEvidence).getByText('20 项证据')).toBeTruthy();
    expect(within(closureEvidence).getByRole('region', { name: '证据缺口队列' })).toBeTruthy();
    expect(within(closureEvidence).getByRole('region', { name: '归档摘要' })).toBeTruthy();

    await user.click(within(closureEvidence).getByRole('button', { name: '打开证据：高风险项目处理' }));

    expect(within(workbench).getByRole('region', { name: '项目跟进看板' })).toBeTruthy();
  });

  it('keeps the project overview full-width and opens the detail inspector only for priority sorting', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    expect(screen.queryByRole('complementary', { name: '项目优先级详情' })).toBeNull();

    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    expect(screen.getByRole('complementary', { name: '项目优先级详情' })).toBeTruthy();
  });

  it('opens the source project channel from overview and intake actions', async () => {
    const user = userEvent.setup();
    const handleOpenProjectChannel = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        onOpenProjectChannel={handleOpenProjectChannel}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('button', { name: '从项目组合表打开项目频道：自营收车' }));

    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-owned-cars');

    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));
    await user.click(within(workbench).getByRole('button', { name: '打开项目频道：门店销售' }));

    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-store-sales');

    await user.click(within(workbench).getByRole('button', { name: '从立项池打开项目频道：品类动效' }));

    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-category-motion');
  });

  it('opens submitted project-channel initiation snapshots in the discussion review flow', async () => {
    const user = userEvent.setup();
    const handleOpenInitiationReviewDiscussion = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        submittedInitiations={[createSubmittedInitiationSnapshot()]}
        onOpenInitiationReviewDiscussion={handleOpenInitiationReviewDiscussion}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const snapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    expect(within(snapshots).getByText('已提交立项申请')).toBeTruthy();

    await user.click(within(snapshots).getByRole('button', { name: '进入评审讨论：自营收车' }));

    expect(handleOpenInitiationReviewDiscussion).toHaveBeenCalledWith(
      expect.objectContaining({
        projectChannelId: 'channel-project-owned-cars',
        projectTitle: '自营收车',
      }),
    );
    expect(within(snapshots).getByText('已提交立项申请')).toBeTruthy();
    expect(within(snapshots).queryByRole('button', { name: '记录讨论区通过结论：自营收车' })).toBeNull();
    expect(within(workbench).queryByRole('region', { name: '项目跟进看板' })).toBeNull();
  });

  it('shows initiation flow linkage from project channel to committee record', async () => {
    const user = userEvent.setup();
    const handleOpenInitiationReviewDiscussion = vi.fn();
    const handleOpenProjectChannel = vi.fn();
    const submittedSnapshot = createSubmittedInitiationSnapshot();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onOpenInitiationReviewDiscussion={handleOpenInitiationReviewDiscussion}
        onOpenProjectChannel={handleOpenProjectChannel}
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(submittedSnapshot)}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const flow = within(workbench).getByRole('region', { name: '立项流转联动：自营收车' });
    for (const node of ['项目频道', 'BRD Canvas', '评审讨论', '投票结论', '委员会记录']) {
      expect(within(flow).getByRole('article', { name: `流转节点：${node}` })).toBeTruthy();
    }
    expect(within(flow).getByText('channel-project-owned-cars')).toBeTruthy();
    expect(within(flow).getByText('brd-channel-project-owned-cars v1')).toBeTruthy();
    expect(within(flow).getByText('通过 1 票领先')).toBeTruthy();

    await user.click(within(flow).getByRole('button', { name: '从流转打开项目频道：自营收车' }));
    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-owned-cars');

    await user.click(within(flow).getByRole('button', { name: '从流转进入评审讨论：自营收车' }));
    expect(handleOpenInitiationReviewDiscussion).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectChannelId: 'channel-project-owned-cars',
        projectTitle: '自营收车',
      }),
    );
  });

  it('renders review discussion as a reusable thread work card with single-choice voting', async () => {
    const user = userEvent.setup();
    const submittedSnapshot = createSubmittedInitiationSnapshot({
      committeeReviewerIds: ['member-pmo', 'member-tech-lead', 'member-finance'],
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
      status: 'under_review',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(submittedSnapshot, [
          { label: '通过', votes: 2 },
          { label: '有条件通过', votes: 0 },
          { label: '退回修改', votes: 0 },
          { label: '不通过', votes: 0 },
        ])}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const reviewCard = within(workbench).getByRole('region', { name: '评审线程工作卡：AI定价专项' });
    expect(within(reviewCard).getByText('讨论区单选投票')).toBeTruthy();
    expect(within(reviewCard).getByRole('button', { name: '投票选项：通过 2 票' })).toBeTruthy();
    expect(within(reviewCard).getByRole('button', { name: '投票选项：有条件通过 0 票' })).toBeTruthy();
    expect(within(reviewCard).getByText('未投票 1')).toBeTruthy();
    expect(within(reviewCard).getByText('AI 评审纪要草稿')).toBeTruthy();
    expect(within(reviewCard).getByText('结论回写项目频道')).toBeTruthy();
  });

  it('executes the recommended review next action after discussion votes converge', async () => {
    const user = userEvent.setup();
    const handleScenarioChange = vi.fn();
    const submittedSnapshot = createSubmittedInitiationSnapshot({
      committeeReviewerIds: ['member-pmo', 'member-tech-lead', 'member-finance'],
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
      status: 'under_review',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onScenarioChange={handleScenarioChange}
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(submittedSnapshot, [
          { label: '通过', votes: 2 },
          { label: '有条件通过', votes: 0 },
          { label: '退回修改', votes: 0 },
          { label: '不通过', votes: 0 },
        ])}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const nextAction = within(workbench).getByRole('region', { name: '评审下一步：AI定价专项' });
    expect(within(nextAction).getByText('记录通过')).toBeTruthy();

    await user.click(within(nextAction).getByRole('button', { name: '执行评审下一步：记录通过' }));

    expect(handleScenarioChange).toHaveBeenLastCalledWith('handoff');
    expect(within(workbench).getByRole('region', { name: '项目跟进看板' })).toBeTruthy();
    expect(within(workbench).getAllByText('AI定价专项').length).toBeGreaterThan(0);
  });

  it('casts a review vote from the work card through the shared persistence callback', async () => {
    const user = userEvent.setup();
    const handleCastReviewVote = vi.fn();
    const submittedSnapshot = createSubmittedInitiationSnapshot({
      committeeReviewerIds: ['member-pmo', 'member-tech-lead', 'member-finance'],
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
      status: 'under_review',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onCastReviewVote={handleCastReviewVote}
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(submittedSnapshot, [
          { label: '通过', votes: 1 },
          { label: '有条件通过', votes: 0 },
          { label: '退回修改', votes: 0 },
          { label: '不通过', votes: 0 },
        ])}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const reviewCard = within(workbench).getByRole('region', { name: '评审线程工作卡：AI定价专项' });
    await user.click(within(reviewCard).getByRole('button', { name: '投票选项：有条件通过 0 票' }));

    expect(handleCastReviewVote).toHaveBeenCalledTimes(1);
    expect(handleCastReviewVote).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: submittedSnapshot.id }),
      '有条件通过',
    );
  });

  it('shows my vote and the persisted-to-poll status derived from the persistent review signal', async () => {
    const user = userEvent.setup();
    const submittedSnapshot = createSubmittedInitiationSnapshot({
      committeeReviewerIds: ['member-pmo', 'member-tech-lead', 'member-finance'],
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
      status: 'under_review',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(
          submittedSnapshot,
          [
            { label: '通过', votes: 1 },
            { label: '有条件通过', votes: 1 },
            { label: '退回修改', votes: 0 },
            { label: '不通过', votes: 0 },
          ],
          '有条件通过',
        )}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const reviewCard = within(workbench).getByRole('region', { name: '评审线程工作卡：AI定价专项' });
    expect(within(reviewCard).getByText('我的投票：有条件通过')).toBeTruthy();
    expect(within(reviewCard).getByRole('status', { name: '评审投票同步状态' }).textContent).toContain(
      '投票已落讨论区 poll',
    );
  });

  it('records committee decisions directly from the initiation flow linkage', async () => {
    const user = userEvent.setup();
    const handleScenarioChange = vi.fn();
    const submittedSnapshot = createSubmittedInitiationSnapshot({
      auditId: 'audit-initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      brdDocumentId: 'brd-channel-project-ai-pricing',
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onScenarioChange={handleScenarioChange}
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(submittedSnapshot)}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const flow = within(workbench).getByRole('region', { name: '立项流转联动：AI定价专项' });
    const committeeNode = within(flow).getByRole('article', { name: '流转节点：委员会记录' });
    expect(within(committeeNode).getByText('待记录结论')).toBeTruthy();

    await user.click(within(committeeNode).getByRole('button', { name: '从流转记录通过：AI定价专项' }));

    expect(handleScenarioChange).toHaveBeenLastCalledWith('handoff');
    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    const trackingTable = within(tracking).getByRole('table', { name: '项目跟进项目表' });
    expect(within(trackingTable).getByRole('row', { name: /AI定价专项/ })).toBeTruthy();
  });

  it('keeps a revision loop visible after committee returns an initiation proposal', async () => {
    const user = userEvent.setup();
    const handleOpenProjectChannel = vi.fn();
    const handleOpenInitiationReviewDiscussion = vi.fn();
    const submittedSnapshot = createSubmittedInitiationSnapshot({
      auditId: 'audit-initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      brdDocumentId: 'brd-channel-project-ai-pricing',
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onOpenInitiationReviewDiscussion={handleOpenInitiationReviewDiscussion}
        onOpenProjectChannel={handleOpenProjectChannel}
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(submittedSnapshot, [
          { label: '通过', votes: 0 },
          { label: '有条件通过', votes: 0 },
          { label: '退回修改', votes: 2 },
          { label: '不通过', votes: 1 },
        ])}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const flow = within(workbench).getByRole('region', { name: '立项流转联动：AI定价专项' });
    const committeeNode = within(flow).getByRole('article', { name: '流转节点：委员会记录' });
    await user.click(within(committeeNode).getByRole('button', { name: '从流转记录退回：AI定价专项' }));

    const revisionLoop = within(workbench).getByRole('region', { name: '退回修订闭环：AI定价专项' });
    expect(within(revisionLoop).getByText('委员会结论：退回修改')).toBeTruthy();
    expect(within(revisionLoop).getByText('投票：退回修改 2 票领先')).toBeTruthy();
    expect(within(revisionLoop).getByText('项目频道回写：待项目 Owner 确认')).toBeTruthy();
    expect(within(revisionLoop).getByText('补齐市场机会、用户调研或数据分析证据')).toBeTruthy();
    expect(within(revisionLoop).getByText('修正目标收益、完成标准和核心假设')).toBeTruthy();
    expect(within(revisionLoop).getByText('更新里程碑计划、资源估算和风险说明')).toBeTruthy();

    await user.click(within(revisionLoop).getByRole('button', { name: '回到项目频道修订：AI定价专项' }));
    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-ai-pricing');

    await user.click(within(revisionLoop).getByRole('button', { name: '重新进入评审线程：AI定价专项' }));
    expect(handleOpenInitiationReviewDiscussion).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectChannelId: 'channel-project-ai-pricing',
        projectTitle: 'AI定价专项',
      }),
    );
    expect(within(workbench).queryByRole('region', { name: '项目跟进看板' })).toBeNull();
  });

  it('keeps BRD revision history visible when a returned proposal is resubmitted', async () => {
    const user = userEvent.setup();
    const firstVersion = createSubmittedInitiationSnapshot({
      brdDocumentId: 'brd-channel-project-ai-pricing',
      brdVersion: 1,
      id: 'initiation-channel-project-ai-pricing-v1',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
      status: 'revision_requested',
      submittedAt: '2026-06-24T09:00:00.000Z',
    });
    const secondVersion = createSubmittedInitiationSnapshot({
      brdDocumentId: 'brd-channel-project-ai-pricing',
      brdVersion: 2,
      id: 'initiation-channel-project-ai-pricing-v2',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
      status: 'under_review',
      submittedAt: '2026-06-25T09:00:00.000Z',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        submittedInitiationReviewSignals={{
          ...createReviewSignalsForSnapshot(firstVersion, [
            { label: '通过', votes: 0 },
            { label: '有条件通过', votes: 0 },
            { label: '退回修改', votes: 2 },
            { label: '不通过', votes: 0 },
          ]),
          ...createReviewSignalsForSnapshot(secondVersion, [
            { label: '通过', votes: 1 },
            { label: '有条件通过', votes: 0 },
            { label: '退回修改', votes: 0 },
            { label: '不通过', votes: 0 },
          ]),
        }}
        submittedInitiations={[firstVersion, secondVersion]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const versionChain = within(workbench).getByRole('region', { name: 'BRD 版本链：AI定价专项' });
    expect(within(versionChain).getByText('v1 退回')).toBeTruthy();
    expect(within(versionChain).getByText('v2 再审')).toBeTruthy();
    expect(within(versionChain).getByText(/BRD v1 退回后，v2 已重新进入评审线程/)).toBeTruthy();
  });

  it('summarizes review discussion votes, missing reviewers, and follow-up questions from the discussion thread', async () => {
    const user = userEvent.setup();
    const submittedSnapshot = createSubmittedInitiationSnapshot({
      brdDocumentId: 'brd-channel-project-ai-pricing',
      committeeReviewerIds: ['member-pmo', 'member-tech-lead', 'member-finance', 'member-ops'],
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
      status: 'under_review',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(submittedSnapshot, [
          { label: '通过', votes: 1 },
          { label: '有条件通过', votes: 1 },
          { label: '退回修改', votes: 0 },
          { label: '不通过', votes: 0 },
        ])}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const reviewSummary = within(workbench).getByRole('region', { name: '评审讨论摘要：AI定价专项' });
    expect(within(reviewSummary).getByText('评委意见摘要')).toBeTruthy();
    expect(within(reviewSummary).getByText(/投票摘要：1 票并列/)).toBeTruthy();
    expect(within(reviewSummary).getByText('未投票 2')).toBeTruthy();
    expect(within(reviewSummary).getByText(/待追问：投票分歧仍未收敛/)).toBeTruthy();
  });

  it('moves approved initiation proposals out of intake and into project tracking', async () => {
    const user = userEvent.setup();
    const handleScenarioChange = vi.fn();
    const submittedSnapshot = createSubmittedInitiationSnapshot({
      auditId: 'audit-initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      brdDocumentId: 'brd-channel-project-ai-pricing',
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        onScenarioChange={handleScenarioChange}
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(submittedSnapshot)}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const snapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    expect(within(snapshots).getByText('AI定价专项')).toBeTruthy();

    await user.click(within(snapshots).getByRole('button', { name: '进入评审讨论：AI定价专项' }));
    await user.click(within(snapshots).getByRole('button', { name: '记录讨论区通过结论：AI定价专项' }));

    expect(handleScenarioChange).toHaveBeenLastCalledWith('handoff');

    const tracking = within(workbench).getByRole('region', { name: '项目跟进看板' });
    expect(within(tracking).getByRole('heading', { name: '项目跟进', level: 3 })).toBeTruthy();
    const trackingTable = within(tracking).getByRole('table', { name: '项目跟进项目表' });
    for (const column of ['项目', '阶段', '需求完成', '风险', '待办', '效果']) {
      expect(within(trackingTable).getByRole('columnheader', { name: column })).toBeTruthy();
    }
    expect(within(trackingTable).getByRole('row', { name: /AI定价专项/ })).toBeTruthy();
    expect(within(tracking).getAllByText('需求 7/10').length).toBeGreaterThan(0);
    const trackingDetail = within(tracking).getByRole('complementary', { name: '项目跟进详情' });
    // Design B：立项评审来源默认收进「更多指标」，展开后再断言。
    await user.click(within(trackingDetail).getByRole('button', { name: /更多指标/ }));
    const reviewContext = within(trackingDetail).getByRole('region', { name: '立项评审来源' });
    expect(within(reviewContext).getByText('委员会结论：通过')).toBeTruthy();
    expect(within(reviewContext).getByText('投票摘要：通过 1 票领先')).toBeTruthy();
    expect(within(reviewContext).getByText('BRD：brd-channel-project-ai-pricing v1')).toBeTruthy();
    expect(within(tracking).getByRole('region', { name: '效果总结' })).toBeTruthy();
    expect(within(tracking).getByRole('link', { name: '查看分析链接' })).toBeTruthy();

    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    expect(within(workbench).queryByRole('button', { name: '进入评审讨论：AI定价专项' })).toBeNull();
    expect(within(workbench).queryByText('已进入优先级排序池')).toBeNull();
  });

  it('moves approved project-channel initiation snapshots into the priority ranking pool', async () => {
    const user = userEvent.setup();
    const submittedSnapshot = createSubmittedInitiationSnapshot({
      auditId: 'audit-initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      brdDocumentId: 'brd-channel-project-ai-pricing',
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(submittedSnapshot)}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));
    await user.click(within(workbench).getByRole('button', { name: '进入评审讨论：AI定价专项' }));
    await user.click(within(workbench).getByRole('button', { name: '记录讨论区通过结论：AI定价专项' }));
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    const table = within(workbench).getByRole('table', { name: '项目优先级表' });
    expect(within(table).getByText('AI定价专项')).toBeTruthy();
    expect(within(table).getByText('AI自动化')).toBeTruthy();
    expect(within(workbench).getByRole('button', { name: '矩阵选择项目：AI定价专项' })).toBeTruthy();
  });

  it('restores approved initiation snapshots into priority ranking after reload', async () => {
    const user = userEvent.setup();
    const approvedSnapshot = createSubmittedInitiationSnapshot({
      auditId: 'audit-initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      brdDocumentId: 'brd-channel-project-ai-pricing',
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
      status: 'approved_for_priority',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(approvedSnapshot)}
        submittedInitiations={[approvedSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    const table = within(workbench).getByRole('table', { name: '项目优先级表' });
    expect(within(table).getByRole('row', { name: /AI定价专项/ })).toBeTruthy();
    expect(within(workbench).getByRole('button', { name: '矩阵选择项目：AI定价专项' })).toBeTruthy();

    await user.click(within(table).getByRole('button', { name: '选择项目：AI定价专项' }));
    const inspector = within(workbench).getByRole('complementary', { name: '项目优先级详情' });
    const provenance = within(inspector).getByRole('region', { name: '优先级立项来源' });
    expect(within(provenance).getByText('委员会结论：通过')).toBeTruthy();
    expect(within(provenance).getByText('BRD：brd-channel-project-ai-pricing v1')).toBeTruthy();
  });

  it('keeps initiation provenance available while calibrating priority parameters', async () => {
    const user = userEvent.setup();
    const handleOpenInitiationReviewDiscussion = vi.fn();
    const handleOpenProjectChannel = vi.fn();
    const submittedSnapshot = createSubmittedInitiationSnapshot({
      auditId: 'audit-initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      brdDocumentId: 'brd-channel-project-ai-pricing',
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onOpenInitiationReviewDiscussion={handleOpenInitiationReviewDiscussion}
        onOpenProjectChannel={handleOpenProjectChannel}
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(submittedSnapshot)}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));
    await user.click(within(workbench).getByRole('button', { name: '进入评审讨论：AI定价专项' }));
    await user.click(within(workbench).getByRole('button', { name: '记录讨论区通过结论：AI定价专项' }));
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    const inspector = within(workbench).getByRole('complementary', { name: '项目优先级详情' });
    const provenance = within(inspector).getByRole('region', { name: '优先级立项来源' });
    expect(within(provenance).getByText('委员会结论：通过')).toBeTruthy();
    expect(within(provenance).getByText('投票摘要：通过 1 票领先')).toBeTruthy();
    expect(within(provenance).getByText('BRD：brd-channel-project-ai-pricing v1')).toBeTruthy();
    expect(within(provenance).getByText('审计：audit-initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z')).toBeTruthy();

    await user.click(within(provenance).getByRole('button', { name: '从优先级详情进入评审讨论：AI定价专项' }));
    expect(handleOpenInitiationReviewDiscussion).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectChannelId: 'channel-project-ai-pricing',
        projectTitle: 'AI定价专项',
      }),
    );

    await user.click(within(provenance).getByRole('button', { name: '从优先级详情打开项目频道：AI定价专项' }));
    expect(handleOpenProjectChannel).toHaveBeenLastCalledWith('channel-project-ai-pricing');
  });

  it('aligns committee recording actions with the leading review vote', async () => {
    const user = userEvent.setup();
    const submittedSnapshot = createSubmittedInitiationSnapshot({
      auditId: 'audit-initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      brdDocumentId: 'brd-channel-project-ai-pricing',
      id: 'initiation-channel-project-ai-pricing-2026-06-24T09-00-00-000Z',
      projectChannelId: 'channel-project-ai-pricing',
      projectTitle: 'AI定价专项',
      projectType: 'ai_automation',
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        submittedInitiationReviewSignals={createReviewSignalsForSnapshot(submittedSnapshot, [
          { label: '通过', votes: 0 },
          { label: '有条件通过', votes: 0 },
          { label: '退回修改', votes: 2 },
          { label: '不通过', votes: 1 },
        ])}
        submittedInitiations={[submittedSnapshot]}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const snapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    expect(within(snapshots).getByText('投票：退回修改 2 票领先')).toBeTruthy();
    expect(
      (within(snapshots).getByRole('button', {
        name: '记录讨论区通过结论：AI定价专项',
      }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (within(snapshots).getByRole('button', {
        name: '记录讨论区退回结论：AI定价专项',
      }) as HTMLButtonElement).disabled,
    ).toBe(false);

    await user.click(within(snapshots).getByRole('button', { name: '记录讨论区退回结论：AI定价专项' }));

    expect(within(snapshots).getByText('已驳回修改')).toBeTruthy();
    expect(within(workbench).queryByRole('region', { name: '项目跟进看板' })).toBeNull();
  });

  it('focuses AI guidance on the active project management scenario', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    let aiRegion = within(workbench).getByRole('region', { name: 'AI 项目组合洞察' });
    expect(within(aiRegion).getByText(/先处理材料质量|组合可进入评审/)).toBeTruthy();
    expect(within(aiRegion).queryByText(/需要补齐立项材料|立项池暂无阻塞草案/)).toBeNull();

    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    aiRegion = within(workbench).getByRole('region', { name: 'AI 项目组合洞察' });
    expect(within(aiRegion).getByText(/需要补齐立项材料|立项池暂无阻塞草案/)).toBeTruthy();
    expect(within(aiRegion).queryByText(/复盘管理/)).toBeNull();
  });

  it('keeps BRD editing out of project management inspector surfaces', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '优先级管理' }));

    const inspector = screen.getByRole('complementary', { name: '项目优先级详情' });
    expect(within(inspector).getByRole('tablist', { name: '项目详情分区' })).toBeTruthy();
    expect(within(inspector).getByRole('tab', { name: '概览' }).getAttribute('aria-selected')).toBe('true');
    expect(within(inspector).queryByRole('tab', { name: '立项书' })).toBeNull();
    expect(within(inspector).queryByRole('heading', { name: '业务需求文档' })).toBeNull();
    expect(within(inspector).queryByRole('button', { name: '打开业务方案 Canvas' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: /业务方案 Canvas/ })).toBeNull();

    await user.click(within(inspector).getByRole('tab', { name: 'AI评审' }));

    expect(within(inspector).getByRole('heading', { name: '本地 AI 评审' })).toBeTruthy();
  });

  it('guides intake as a single-step AI collaboration instead of a flat BRD form', async () => {
    const user = userEvent.setup();
    const handleOpenInitiationReviewDiscussion = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        onOpenInitiationReviewDiscussion={handleOpenInitiationReviewDiscussion}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const intakeCopilot = within(workbench).getByRole('region', { name: 'AI 立项协作台' });
    await user.click(within(intakeCopilot).getByRole('button', { name: '选择立项项目：品类动效' }));

    const currentTask = within(intakeCopilot).getByRole('region', { name: '当前立项任务' });
    expect(within(currentTask).getByText('品类动效')).toBeTruthy();
    expect(within(currentTask).getByRole('heading', { name: '补齐市场机会证据' })).toBeTruthy();
    expect(within(intakeCopilot).queryByLabelText('立项准备步骤')).toBeNull();

    const submitButton = within(intakeCopilot).getByRole('button', { name: '发起评审讨论' });
    expect((submitButton as HTMLButtonElement).disabled).toBe(true);
    expect(within(currentTask).getByRole('status', { name: '评审讨论准备状态' }).textContent).toContain(
      '发起前需补齐：补齐市场机会证据',
    );

    await user.click(within(currentTask).getByRole('button', { name: '采纳 AI 建议' }));

    expect(within(currentTask).getByRole('heading', { name: '补齐用户调研证据' })).toBeTruthy();
    expect(within(currentTask).getByRole('status', { name: '评审讨论准备状态' }).textContent).toContain(
      '发起前需补齐：补齐用户调研证据',
    );
    expect(within(currentTask).queryByRole('button', { name: '编辑业务方案' })).toBeNull();
    expect(within(currentTask).getByRole('button', { name: '打开项目频道：品类动效' })).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: /业务方案 Canvas/ })).toBeNull();

    await user.click(within(currentTask).getByRole('button', { name: '采纳 AI 建议' }));
    await user.click(within(currentTask).getByRole('button', { name: '采纳 AI 建议' }));
    await user.click(within(currentTask).getByRole('button', { name: '采纳 AI 建议' }));

    expect(within(currentTask).getByRole('heading', { name: '立项材料可进入评审池' })).toBeTruthy();
    expect((submitButton as HTMLButtonElement).disabled).toBe(false);
    expect(within(currentTask).getByRole('status', { name: '评审讨论准备状态' }).textContent).toContain(
      '材料已补齐，可以发起评审讨论',
    );

    await user.click(submitButton);

    expect(within(intakeCopilot).getByText('已进入评审池')).toBeTruthy();
    expect(handleOpenInitiationReviewDiscussion).toHaveBeenCalledWith(
      expect.objectContaining({
        projectChannelId: 'channel-project-category-motion',
        projectTitle: '品类动效',
        status: 'submitted',
      }),
    );
  });

  it('starts intake on a complete BRD proposal that can immediately launch review discussion', async () => {
    const user = userEvent.setup();
    const handleOpenInitiationReviewDiscussion = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        onOpenInitiationReviewDiscussion={handleOpenInitiationReviewDiscussion}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const intakeCopilot = within(workbench).getByRole('region', { name: 'AI 立项协作台' });
    const currentTask = within(intakeCopilot).getByRole('region', { name: '当前立项任务' });
    expect(within(currentTask).getByText('门店销售')).toBeTruthy();
    expect(within(currentTask).getByRole('heading', { name: '立项材料可进入评审池' })).toBeTruthy();

    const submitButton = within(intakeCopilot).getByRole('button', { name: '发起评审讨论' });
    expect((submitButton as HTMLButtonElement).disabled).toBe(false);
    expect(within(currentTask).getByRole('status', { name: '评审讨论准备状态' }).textContent).toContain(
      '材料已补齐，可以发起评审讨论',
    );

    await user.click(submitButton);

    expect(handleOpenInitiationReviewDiscussion).toHaveBeenCalledWith(
      expect.objectContaining({
        projectChannelId: 'channel-store-sales',
        projectTitle: '门店销售',
        status: 'submitted',
      }),
    );
  });

  it('keeps locally launched reviews in intake until discussion votes exist', async () => {
    const user = userEvent.setup();
    const handleOpenInitiationReviewDiscussion = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        onOpenInitiationReviewDiscussion={handleOpenInitiationReviewDiscussion}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const intakeCopilot = within(workbench).getByRole('region', { name: 'AI 立项协作台' });
    await user.click(within(intakeCopilot).getByRole('button', { name: '发起评审讨论' }));

    const snapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    expect(within(snapshots).getByText('门店销售')).toBeTruthy();
    expect(within(snapshots).getByText('已提交立项申请')).toBeTruthy();
    expect(within(snapshots).queryByRole('button', { name: '记录讨论区通过结论：门店销售' })).toBeNull();

    await user.click(within(snapshots).getByRole('button', { name: '进入评审讨论：门店销售' }));

    expect(handleOpenInitiationReviewDiscussion).toHaveBeenCalledTimes(2);
    expect(handleOpenInitiationReviewDiscussion).toHaveBeenLastCalledWith(
      expect.objectContaining({ projectTitle: '门店销售' }),
    );
    expect(within(workbench).queryByRole('region', { name: '项目跟进看板' })).toBeNull();
  });

  it('syncs controlled intake entry to the ready BRD proposal from project navigation', async () => {
    render(
      <ProjectPriorityWorkbench
        activeScenario="intake"
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        showScenarioTabs={false}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const intakeCopilot = within(workbench).getByRole('region', { name: 'AI 立项协作台' });
    const currentTask = within(intakeCopilot).getByRole('region', { name: '当前立项任务' });

    expect(await within(currentTask).findByText('门店销售')).toBeTruthy();
    expect(within(currentTask).getByRole('heading', { name: '立项材料可进入评审池' })).toBeTruthy();
    expect((within(intakeCopilot).getByRole('button', { name: '发起评审讨论' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('creates intake projects without opening project management BRD canvases', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const intakeCopilot = within(workbench).getByRole('region', { name: 'AI 立项协作台' });
    await user.click(within(intakeCopilot).getByRole('button', { name: '新建立项' }));

    expect(within(intakeCopilot).getAllByText('新项目立项 1').length).toBeGreaterThan(0);
    expect(within(intakeCopilot).queryByRole('button', { name: '编辑业务方案' })).toBeNull();
    expect(within(intakeCopilot).getByRole('button', { name: '打开项目频道：新项目立项 1' })).toBeTruthy();
    expect(within(intakeCopilot).queryByRole('region', { name: '业务方案画布' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: /业务方案 Canvas/ })).toBeNull();
  });

  it('renders the intake pool as an AI precheck queue with strategic and evidence signals', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const intakeCopilot = within(workbench).getByRole('region', { name: 'AI 立项协作台' });
    const queue = within(intakeCopilot).getByRole('complementary', { name: 'AI 预审队列' });
    expect(within(queue).getByText('UE')).toBeTruthy();
    expect(within(queue).getAllByText('规模').length).toBeGreaterThan(0);
    expect(within(queue).getAllByText('假设弱').length).toBeGreaterThan(0);
    expect(within(queue).getAllByText(/高收益/).length).toBeGreaterThan(0);

    const currentTask = within(intakeCopilot).getByRole('region', { name: '当前立项任务' });
    // 常驻可见：紧凑「AI 评估」一行（战略支撑 / 假设证据 / 风险 chip）。
    expect(within(currentTask).getByText('AI 评估')).toBeTruthy();
    expect(within(currentTask).getByText(/战略支撑/)).toBeTruthy();
    expect(within(currentTask).getByText(/假设证据/)).toBeTruthy();
    // 详细 AI 立项摘要 / 战略业绩 / 证据明细、过程目标 / 里程碑收进默认折叠的「立项材料明细」抽屉，展开后可见。
    await user.click(within(currentTask).getByRole('button', { name: '立项材料明细' }));
    expect(within(currentTask).getByText('AI 立项摘要')).toBeTruthy();
    expect(within(currentTask).getByText('战略 / 业绩支撑')).toBeTruthy();
    expect(within(currentTask).getByText('假设支撑证据')).toBeTruthy();
    expect(within(currentTask).getByText('数据分析')).toBeTruthy();
    expect(within(currentTask).getByText('用户访谈')).toBeTruthy();
    expect(within(currentTask).getByText('竞对调研')).toBeTruthy();
    expect(within(currentTask).getByRole('heading', { name: '过程目标' })).toBeTruthy();
    expect(within(currentTask).getByRole('heading', { name: '里程碑计划' })).toBeTruthy();
  });

  it('checks BRD Canvas proposal quality before sending a project into review', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    const intakeCopilot = within(workbench).getByRole('region', { name: 'AI 立项协作台' });
    // BRD Canvas 质量收进「立项材料明细」抽屉，展开后可见。
    await user.click(within(intakeCopilot).getByRole('button', { name: '立项材料明细' }));
    const quality = within(intakeCopilot).getByRole('region', { name: 'BRD Canvas AI 提案质量' });
    expect(within(quality).getByText('固定 Canvas 模板块')).toBeTruthy();
    expect(within(quality).getByText('AI 补写建议')).toBeTruthy();
    expect(within(quality).getByText('证据引用')).toBeTruthy();

    for (const moduleName of ['市场机会', '用户问题', '战略支撑', '假设证据', '过程目标', '里程碑计划', '完成标准']) {
      expect(within(quality).getByText(moduleName)).toBeTruthy();
    }
  });

  it('uses the full workbench width for intake instead of keeping the outside inspector open', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    expect(screen.queryByRole('complementary', { name: '项目优先级详情' })).toBeNull();

    await user.click(within(workbench).getByRole('tab', { name: '立项管理' }));

    expect(screen.queryByRole('complementary', { name: '项目优先级详情' })).toBeNull();
    const intakeCopilot = within(workbench).getByRole('region', { name: 'AI 立项协作台' });
    // 决策信息汇总收进「立项材料明细」抽屉，展开后可见。
    await user.click(within(intakeCopilot).getByRole('button', { name: '立项材料明细' }));
    const decisionSummary = within(intakeCopilot).getByRole('complementary', { name: '决策信息汇总' });
    expect(within(decisionSummary).getByText('重要决策信息')).toBeTruthy();
    expect(within(decisionSummary).getByText('风险标记')).toBeTruthy();
    expect(within(decisionSummary).getByText('类型与收益口径')).toBeTruthy();
  });

  it('renders retrospective management as a focused learning loop workbench', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '复盘管理' }));

    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const table = within(retrospective).getByRole('table', { name: '项目复盘候选表' });
    for (const column of ['项目', '预期指标', '当前结果', 'AI判断', '学习回流']) {
      expect(within(table).getByRole('columnheader', { name: column })).toBeTruthy();
    }
    expect(within(table).getByRole('row', { name: /自营收车/ })).toBeTruthy();

    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    expect(within(detail).getByRole('heading', { name: 'AI 复盘草案' })).toBeTruthy();
    expect(within(detail).getByRole('region', { name: '假设验证' })).toBeTruthy();
    expect(within(detail).getByRole('region', { name: '知识回流建议' })).toBeTruthy();
    expect(within(detail).getByRole('region', { name: '下一轮模型校准' })).toBeTruthy();
    expect(within(detail).getByRole('button', { name: '生成项目频道复盘文档' })).toBeTruthy();
    expect(within(detail).getByRole('button', { name: '打开项目频道：自营收车' })).toBeTruthy();
    expect(screen.queryByRole('complementary', { name: '项目优先级详情' })).toBeNull();
  });

  it('prepares retrospective source material as a project-channel document instead of a management discussion post', async () => {
    const user = userEvent.setup();
    const handleDraftProjectRetrospectiveNote = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectRetrospectiveNote={handleDraftProjectRetrospectiveNote}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '复盘管理' }));

    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const documentPrep = within(detail).getByRole('region', { name: '项目频道复盘文档准备' });

    for (const source of ['BRD 目标', '调研证据', '核心假设', '过程讨论', '已实现需求', '采取策略']) {
      expect(within(documentPrep).getByText(source)).toBeTruthy();
    }
    for (const suggestion of ['复盘人', '重点复盘内容', '要准备的数据']) {
      expect(within(documentPrep).getByText(suggestion)).toBeTruthy();
    }
    expect(within(documentPrep).getByText('项目频道文档')).toBeTruthy();
    expect(within(retrospective).getByText('复盘验收')).toBeTruthy();
    expect(within(retrospective).getAllByText('经验教训').length).toBeGreaterThan(0);

    await user.click(within(detail).getByRole('button', { name: '生成项目频道复盘文档' }));

    expect(handleDraftProjectRetrospectiveNote).toHaveBeenLastCalledWith(
      expect.objectContaining({
        body: expect.stringContaining('项目复盘文档：自营收车'),
        documentPlacement: expect.objectContaining({
          channelId: 'channel-project-owned-cars',
          locationLabel: '项目频道文档',
        }),
        sourceLabel: '项目频道复盘文档 · 自营收车',
      }),
    );
  });

  it('packages BRD, review, delivery, effect, and meeting prep into a compact retrospective material packet', async () => {
    const user = userEvent.setup();
    const handleDraftProjectRetrospectiveNote = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectRetrospectiveNote={handleDraftProjectRetrospectiveNote}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '复盘管理' }));

    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const materialPacket = within(detail).getByRole('region', { name: '项目复盘材料包' });

    for (const group of ['立项与证据', '评审与优先级', '执行与范围', '效果与风险', '复盘会议准备']) {
      expect(within(materialPacket).getByRole('article', { name: group })).toBeTruthy();
    }

    for (const label of [
      'BRD 目标',
      '战略支撑',
      '调研证据',
      '核心假设',
      '评审追问',
      '优先级模型',
      '资源承诺',
      '决策结论',
      '已实现需求',
      '范围变化',
      '采取策略',
      '上线内容',
      '效果指标',
      '分析链接',
      '风险处理',
      '沟通问题',
      '复盘人',
      '重点复盘内容',
      '准备数据',
      '待确认问题',
    ]) {
      expect(within(materialPacket).getByText(label)).toBeTruthy();
    }

    expect(within(materialPacket).queryByRole('textbox')).toBeNull();
    expect(within(materialPacket).queryByRole('button', { name: /编辑|删除/ })).toBeNull();

    await user.click(within(detail).getByRole('button', { name: '生成项目频道复盘文档' }));

    expect(handleDraftProjectRetrospectiveNote).toHaveBeenLastCalledWith(
      expect.objectContaining({
        body: expect.stringContaining('复盘材料包'),
        documentPlacement: expect.objectContaining({
          channelId: 'channel-project-owned-cars',
          locationLabel: '项目频道文档',
        }),
      }),
    );
    const draftBody = handleDraftProjectRetrospectiveNote.mock.calls[0]?.[0].body ?? '';
    for (const expected of ['战略支撑', '评审追问', '上线内容', '待确认问题']) {
      expect(draftBody).toContain(expected);
    }
  });

  it('renders a management-only retrospective acceptance board with lessons learned collection', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '复盘管理' }));

    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const acceptanceBoard = within(detail).getByRole('region', { name: '复盘验收控制台' });

    for (const label of [
      '验收状态',
      '待项目频道复盘文档',
      '复盘文档',
      '效果证据',
      '假设验证',
      '需求完成',
      '风险处理',
      '项目频道确认',
      '可复用策略',
      '风险教训',
      '需求/PRD 教训',
      '模型校准建议',
      '验收复盘',
      '退回补证',
      '收集经验',
      '纳入模型校准',
      '上线效果数据',
      '需求 List 完成明细',
      '关键讨论与决策',
      'OntoCore 候选知识',
      '后续项目上下文',
    ]) {
      expect(within(acceptanceBoard).getByText(label)).toBeTruthy();
    }

    expect(within(acceptanceBoard).queryByRole('textbox')).toBeNull();
    expect(within(acceptanceBoard).queryByRole('button', { name: /新建文档|编辑 BRD/ })).toBeNull();
  });

  it('renders a learning impact packet for retrospective acceptance and organization feedback', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '复盘管理' }));

    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const impactPacket = within(detail).getByRole('region', { name: '组织学习影响包' });

    for (const group of ['指标与假设', '经验与反例', '知识回流', '组织影响', '治理动作']) {
      expect(within(impactPacket).getByRole('article', { name: group })).toBeTruthy();
    }

    for (const label of [
      '指标口径',
      '达成偏差',
      '假设结论',
      '证据强度',
      '可复用模式',
      '失败模式',
      '适用边界',
      '反方审查',
      '知识提案',
      'OntoCore 状态',
      '学习归档',
      '相似案例',
      '反向 Signal',
      'Opportunity 影响',
      'Idea 状态',
      '优先级模型',
      'Owner 确认',
      'PMO 验收',
      '补证路径',
      '下一步入口',
    ]) {
      expect(within(impactPacket).getAllByText(label).length).toBeGreaterThan(0);
    }

    expect(within(impactPacket).queryByRole('textbox')).toBeNull();

    await user.click(within(impactPacket).getByRole('button', { name: '处理：治理动作' }));
    expect(within(detail).getByRole('region', { name: '复盘下一步' }).textContent).toContain('生成知识提案');
  });

  it('keeps retrospective connected to effect evidence, hypothesis judgement, and OntoCore learning', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '复盘管理' }));

    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const loop = within(detail).getByRole('region', { name: '复盘学习闭环' });
    for (const step of ['效果证据', '假设验证', '知识提案', 'OntoCore 回流', '学习归档']) {
      expect(within(loop).getByText(step)).toBeTruthy();
    }
    expect(within(loop).getByText('假设验证结论')).toBeTruthy();
    expect(within(loop).getByText('模型校准建议')).toBeTruthy();
  });

  it('surfaces a compact retrospective next action instead of forcing users to scan every section', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '复盘管理' }));

    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const nextAction = within(detail).getByRole('region', { name: '复盘下一步' });

    expect(within(nextAction).getByText('当前动作')).toBeTruthy();
    expect(within(nextAction).getByText('推荐入口')).toBeTruthy();
    expect(within(nextAction).getAllByText('生成知识提案').length).toBeGreaterThan(0);
  });

  it('adds a 20-item retrospective acceptance dispatch queue to the selected project detail', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />);

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '复盘管理' }));

    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const dispatchQueue = within(detail).getByRole('region', { name: '复盘验收调度队列' });

    expect(within(dispatchQueue).getByText('20 项验收')).toBeTruthy();
    expect(within(dispatchQueue).getByRole('region', { name: '验收焦点队列' })).toBeTruthy();
    expect(within(dispatchQueue).getByRole('region', { name: '验收分组' })).toBeTruthy();
    expect(within(dispatchQueue).getByRole('region', { name: '调度摘要' })).toBeTruthy();

    await user.click(within(dispatchQueue).getByRole('button', { name: '处理验收项：效果证据确认' }));

    expect(within(detail).getByRole('status', { name: '复盘下一步执行状态' }).textContent).toContain('已生成复盘下一步');
  });

  it('executes the recommended retrospective next action from the compact next-action card', async () => {
    const user = userEvent.setup();
    const handleDraftProjectKnowledgeProposal = vi.fn();

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectKnowledgeProposal={handleDraftProjectKnowledgeProposal}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '复盘管理' }));

    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const nextAction = within(detail).getByRole('region', { name: '复盘下一步' });

    await user.click(within(nextAction).getByRole('button', { name: '执行复盘下一步：生成知识提案' }));

    expect(handleDraftProjectKnowledgeProposal).toHaveBeenLastCalledWith(
      expect.objectContaining({
        sourceLabel: '项目知识提案 · 自营收车',
      }),
    );
    expect(within(nextAction).getByRole('status', { name: '复盘下一步执行状态' }).textContent).toContain(
      '已生成复盘下一步：生成知识提案',
    );
  });

  it('routes a blocked retrospective next action to an effect-recap follow-up draft', async () => {
    const user = userEvent.setup();
    const handleDraftProjectEffectRecapFollowUp = vi.fn();
    const effectConfirmationMessage: ChannelMessage = {
      authorId: 'member-owner',
      authorKind: 'human',
      authorName: '项目 Owner',
      authorRole: '项目 Owner',
      channelId: 'channel-project-owned-cars',
      content: '项目效果回收：自营收车<br><br>效果内容<br>上线效果样本不足，需要补充分析链接。',
      createdAt: '2026-06-24T10:00:00.000Z',
      id: 'message-effect-confirmation-owned-cars',
      kind: 'message',
      poll: {
        id: 'poll-effect-confirmation-owned-cars',
        options: [
          { id: 'poll-effect-confirmation-owned-cars-ready', label: '效果已确认', voterIds: [] },
          { id: 'poll-effect-confirmation-owned-cars-data', label: '数据需补充', voterIds: ['member-owner'] },
          { id: 'poll-effect-confirmation-owned-cars-discuss', label: '需要复盘讨论', voterIds: [] },
        ],
        selectionMode: 'single',
        title: '效果回收确认',
      },
    };

    render(
      <ProjectPriorityWorkbench
        activeScenario="learning"
        allChannelMessages={[effectConfirmationMessage]}
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectEffectRecapFollowUp={handleDraftProjectEffectRecapFollowUp}
        selectedModelId="rice"
        showScenarioTabs={false}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const nextAction = within(detail).getByRole('region', { name: '复盘下一步' });

    expect(within(nextAction).getByText('生成效果回收追问')).toBeTruthy();
    await user.click(within(nextAction).getByRole('button', { name: '执行复盘下一步：生成效果回收追问' }));

    expect(handleDraftProjectEffectRecapFollowUp).toHaveBeenLastCalledWith(
      expect.objectContaining({
        body: expect.stringContaining('项目效果回收追问：自营收车'),
        sourceLabel: '效果回收追问 · 自营收车',
      }),
    );
  });

  it('uses posted rich-text effect recaps as retrospective evidence', () => {
    const effectRecapMessage: ChannelMessage = {
      authorId: 'member-owner',
      authorKind: 'human',
      authorName: '项目 Owner',
      authorRole: '项目 Owner',
      channelId: 'channel-project-management',
      content:
        '项目效果回收：自营收车<br><br>效果内容<br>试点上线后高价值线索响应时长下降 18%，门店反馈需要继续观察库存匹配准确率。<br>分析链接：https://example.com/effect',
      createdAt: '2026-06-24T10:00:00.000Z',
      id: 'message-project-effect-owned-cars',
      kind: 'message',
    };

    render(
      <ProjectPriorityWorkbench
        activeScenario="learning"
        allChannelMessages={[effectRecapMessage]}
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        showScenarioTabs={false}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    const recapRegion = within(detail).getByRole('region', { name: '最近效果回收' });
    expect(recapRegion).toBeTruthy();
    expect(within(recapRegion).getByText(/响应时长下降 18%/)).toBeTruthy();
    expect(within(retrospective).getByRole('row', { name: /自营收车/ }).textContent).toContain('响应时长下降 18%');
  });

  it('surfaces project channel knowledge return confirmation in retrospective management', () => {
    const ontoCoreRequestMessage: ChannelMessage = {
      authorId: 'member-pmo',
      authorKind: 'human',
      authorName: '项目管理委员会',
      authorRole: 'PMO',
      channelId: 'channel-project-management',
      content:
        'OntoCore 知识回流请求：自营收车<br><br>候选知识<br>将自营收车的实际收益、证据和模型校准建议回流到 OntoCore。',
      createdAt: '2026-06-24T12:00:00.000Z',
      id: 'message-ontocore-return-owned-cars',
      kind: 'message',
    };
    const projectConfirmationMessage: ChannelMessage = {
      authorId: 'member-pmo',
      authorKind: 'human',
      authorName: '项目管理委员会',
      authorRole: 'PMO',
      channelId: 'channel-project-owned-cars',
      content:
        '知识回流同步：自营收车<br><br>来自项目管理频道的 OntoCore 知识回流请求。<br><br>候选知识<br>将自营收车的实际收益、证据和模型校准建议回流到 OntoCore。',
      createdAt: '2026-06-24T12:05:00.000Z',
      id: 'message-knowledge-return-sync-owned-cars',
      kind: 'message',
      poll: {
        id: 'poll-project-ontocore-return-channel-project-owned-cars-1',
        options: [
          {
            id: 'poll-project-ontocore-return-channel-project-owned-cars-1-confirmed',
            label: '确认准确',
            voterIds: ['member-owner'],
          },
          { id: 'poll-project-ontocore-return-channel-project-owned-cars-1-evidence', label: '补充证据', voterIds: [] },
          { id: 'poll-project-ontocore-return-channel-project-owned-cars-1-dispute', label: '有异议', voterIds: [] },
        ],
        selectionMode: 'single',
        title: '知识回流确认',
      },
    };

    render(
      <ProjectPriorityWorkbench
        activeScenario="learning"
        allChannelMessages={[ontoCoreRequestMessage, projectConfirmationMessage]}
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        showScenarioTabs={false}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    const confirmationRegion = within(detail).getByRole('region', { name: '项目频道知识回流确认' });
    expect(within(confirmationRegion).getByText('确认准确 · 1 票')).toBeTruthy();
    expect(within(confirmationRegion).getByText(/项目 Owner 已确认候选知识/)).toBeTruthy();
    expect(within(retrospective).getByRole('row', { name: /自营收车/ }).textContent).toContain('项目频道已确认');
  });

  it('connects confirmed OntoCore learning proposals back to model calibration in retrospective management', () => {
    const ontoCoreRequestMessage: ChannelMessage = {
      authorId: 'member-pmo',
      authorKind: 'human',
      authorName: '项目管理委员会',
      authorRole: 'PMO',
      channelId: 'channel-project-management',
      content:
        'OntoCore 知识回流请求：自营收车<br><br>候选知识<br>将自营收车的实际收益、证据和模型校准建议回流到 OntoCore。',
      createdAt: '2026-06-24T12:00:00.000Z',
      id: 'message-ontocore-return-owned-cars',
      kind: 'message',
    };
    const projectConfirmationMessage: ChannelMessage = {
      authorId: 'member-pmo',
      authorKind: 'human',
      authorName: '项目管理委员会',
      authorRole: 'PMO',
      channelId: 'channel-project-owned-cars',
      content:
        '知识回流同步：自营收车<br><br>来自项目管理频道的 OntoCore 知识回流请求。<br><br>候选知识<br>将自营收车的实际收益、证据和模型校准建议回流到 OntoCore。',
      createdAt: '2026-06-24T12:05:00.000Z',
      id: 'message-knowledge-return-sync-owned-cars',
      kind: 'message',
      poll: {
        id: 'poll-project-ontocore-return-channel-project-owned-cars-1',
        options: [
          {
            id: 'poll-project-ontocore-return-channel-project-owned-cars-1-confirmed',
            label: '确认准确',
            voterIds: ['member-owner'],
          },
          { id: 'poll-project-ontocore-return-channel-project-owned-cars-1-evidence', label: '补充证据', voterIds: [] },
          { id: 'poll-project-ontocore-return-channel-project-owned-cars-1-dispute', label: '有异议', voterIds: [] },
        ],
        selectionMode: 'single',
        title: '知识回流确认',
      },
    };

    render(
      <ProjectPriorityWorkbench
        activeScenario="learning"
        allChannelMessages={[ontoCoreRequestMessage, projectConfirmationMessage]}
        channelId="channel-project-management"
        channelName="项目管理"
        selectedModelId="rice"
        showScenarioTabs={false}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const calibration = within(detail).getByRole('region', { name: 'OntoCore 学习提案与模型校准' });

    expect(within(calibration).getByText(/候选知识已由项目频道确认/)).toBeTruthy();
    expect(within(calibration).getByText(/模型校准回写/)).toBeTruthy();
    expect(within(calibration).getByText(/RICE/)).toBeTruthy();
  });

  it('drafts a follow-up discussion when project knowledge return needs more evidence', async () => {
    const user = userEvent.setup();
    const onDraftProjectKnowledgeReturnFollowUp = vi.fn();
    const ontoCoreRequestMessage: ChannelMessage = {
      authorId: 'member-pmo',
      authorKind: 'human',
      authorName: '项目管理委员会',
      authorRole: 'PMO',
      channelId: 'channel-project-management',
      content:
        'OntoCore 知识回流请求：自营收车<br><br>候选知识<br>将自营收车的实际收益、证据和模型校准建议回流到 OntoCore。',
      createdAt: '2026-06-24T12:00:00.000Z',
      id: 'message-ontocore-return-owned-cars',
      kind: 'message',
    };
    const projectConfirmationMessage: ChannelMessage = {
      authorId: 'member-pmo',
      authorKind: 'human',
      authorName: '项目管理委员会',
      authorRole: 'PMO',
      channelId: 'channel-project-owned-cars',
      content:
        '知识回流同步：自营收车<br><br>来自项目管理频道的 OntoCore 知识回流请求。<br><br>候选知识<br>将自营收车的实际收益、证据和模型校准建议回流到 OntoCore。',
      createdAt: '2026-06-24T12:05:00.000Z',
      id: 'message-knowledge-return-sync-owned-cars',
      kind: 'message',
      poll: {
        id: 'poll-project-ontocore-return-channel-project-owned-cars-1',
        options: [
          { id: 'poll-project-ontocore-return-channel-project-owned-cars-1-confirmed', label: '确认准确', voterIds: [] },
          {
            id: 'poll-project-ontocore-return-channel-project-owned-cars-1-evidence',
            label: '补充证据',
            voterIds: ['member-owner'],
          },
          { id: 'poll-project-ontocore-return-channel-project-owned-cars-1-dispute', label: '有异议', voterIds: [] },
        ],
        selectionMode: 'single',
        title: '知识回流确认',
      },
    };

    render(
      <ProjectPriorityWorkbench
        activeScenario="learning"
        allChannelMessages={[ontoCoreRequestMessage, projectConfirmationMessage]}
        channelId="channel-project-management"
        channelName="项目管理"
        onDraftProjectKnowledgeReturnFollowUp={onDraftProjectKnowledgeReturnFollowUp}
        selectedModelId="rice"
        showScenarioTabs={false}
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    const retrospective = within(workbench).getByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    const confirmationRegion = within(detail).getByRole('region', { name: '项目频道知识回流确认' });
    expect(within(confirmationRegion).getByText('补充证据 · 1 票')).toBeTruthy();
    await user.click(within(confirmationRegion).getByRole('button', { name: '生成回流追问：自营收车' }));

    expect(onDraftProjectKnowledgeReturnFollowUp).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.stringContaining('知识回流追问：自营收车'),
        sourceLabel: '知识回流追问 · 自营收车',
      }),
    );
    expect(onDraftProjectKnowledgeReturnFollowUp.mock.calls[0]?.[0].body).toContain('补充证据 · 1 票');
    expect(onDraftProjectKnowledgeReturnFollowUp.mock.calls[0]?.[0].body).toContain('需要补充');
  });

  it('layers a real-model AI 建议 over the strategy detail rail without touching the 追问 entry (strategy scenario)', async () => {
    const user = userEvent.setup();
    const requests: Array<{ scenario: string; contextSummary: string; items: unknown[] }> = [];
    const generateScenarioAdvice = vi.fn(async (request: { scenario: string; contextSummary: string; items: unknown[] }) => {
      requests.push(request);
      return { advice: '模型建议：优先补齐覆盖率最低的战役。', model: 'gpt-strategy-test', provider: 'openai' as const };
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        scenarioAdviceApi={{ generateScenarioAdvice }}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '战略拆解' }));
    const panel = within(workbench).getByRole('region', { name: '战略拆解工作台' });
    const bets = within(panel).getByRole('region', { name: '必赢战役' });
    await user.click(within(bets).getAllByRole('button', { name: /^选择必赢战役：/ })[0]);

    const rail = within(panel).getByTestId('project-detail-rail');
    const advice = within(rail).getByTestId('scenario-advice-strategy');
    // 缺省（未请求）时只有按钮、无建议正文，保留缺省行为。
    expect(within(advice).queryByText(/已由真实模型生成|原型模式/)).toBeNull();

    await user.click(within(advice).getByRole('button', { name: '获取 AI 建议' }));

    // 真实模型返回 → 诚实标注为真实来源，展示模型建议正文。
    expect(await within(advice).findByText('已由真实模型生成（gpt-strategy-test）')).toBeTruthy();
    expect(within(advice).getByText('模型建议：优先补齐覆盖率最低的战役。')).toBeTruthy();

    // 请求体：场景 + 场景说明 + 由确定性战役派生的 items（主内容仍是确定性模型）。
    expect(generateScenarioAdvice).toHaveBeenCalledTimes(1);
    expect(requests[0].scenario).toBe('strategy');
    expect(requests[0].contextSummary).toContain('必赢战役');
    expect(requests[0].items.length).toBeGreaterThanOrEqual(3);

    // 未移除既有「在讨论区追问 AI」入口。
    const insights = within(workbench).getByRole('region', { name: 'AI 项目组合洞察' });
    expect(within(insights).getByRole('button', { name: '在讨论区追问 AI' })).toBeTruthy();
  });

  it('cites the deterministic conclusions the AI 建议 was grounded in (Rovo/Notion provenance)', async () => {
    const user = userEvent.setup();
    const requests: Array<{ items: Array<{ title: string }> }> = [];
    const generateScenarioAdvice = vi.fn(async (request: { items: Array<{ title: string }> }) => {
      requests.push(request);
      return { advice: '模型建议：优先补齐覆盖率最低的战役。', model: 'gpt-strategy-test', provider: 'openai' as const };
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        scenarioAdviceApi={{ generateScenarioAdvice }}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '战略拆解' }));
    const panel = within(workbench).getByRole('region', { name: '战略拆解工作台' });
    const bets = within(panel).getByRole('region', { name: '必赢战役' });
    await user.click(within(bets).getAllByRole('button', { name: /^选择必赢战役：/ })[0]);

    const rail = within(panel).getByTestId('project-detail-rail');
    const advice = within(rail).getByTestId('scenario-advice-strategy');

    // 建议生成前：无溯源引用块。
    expect(within(advice).queryByLabelText('AI 建议溯源引用')).toBeNull();

    await user.click(within(advice).getByRole('button', { name: '获取 AI 建议' }));
    expect(await within(advice).findByText('模型建议：优先补齐覆盖率最低的战役。')).toBeTruthy();

    // 就绪后：溯源引用块列出建议实际依据的确定性结论，且与真正喂给模型的 items 同源、同数量——
    // 因此引用是诚实、可核对的出处，而非伪造。
    const sources = within(advice).getByTestId('scenario-advice-strategy-sources');
    expect(within(sources).getByText(/溯源引用 · 建议依据的确定性结论/)).toBeTruthy();
    const sourceItems = within(sources).getAllByRole('listitem');
    expect(sourceItems.length).toBe(requests[0].items.length);
    expect(within(sourceItems[0]).getByText(requests[0].items[0].title)).toBeTruthy();
  });

  it('falls back to honestly-labeled local-rule AI 建议 when no advice API is configured (feasibility scenario)', async () => {
    const user = userEvent.setup();

    render(
      <ProjectPriorityWorkbench channelId="channel-project-management" channelName="项目管理" selectedModelId="rice" />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '可行性' }));
    const panel = within(workbench).getByRole('region', { name: '可行性评估工作台' });
    await user.click(within(panel).getAllByRole('button', { name: /^选择可行性候选：/ })[0]);

    const rail = within(panel).getByTestId('project-detail-rail');
    const advice = within(rail).getByTestId('scenario-advice-feasibility');
    await user.click(within(advice).getByRole('button', { name: '获取 AI 建议' }));

    // 未接入真实模型 → 本地规则建议，诚实标注「原型模式：本地规则生成」，绝不冒充真实 AI。
    expect(await within(advice).findByText('原型模式：本地规则生成')).toBeTruthy();
    expect(within(advice).queryByText(/已由真实模型生成/)).toBeNull();
  });

  it('layers a local-rule AI 建议 fallback over the iteration detail rail when the model call fails (iteration scenario)', async () => {
    const user = userEvent.setup();
    // 模拟服务端 503（未配置真实模型）：命令 API 抛错，hook 优雅回退到本地规则建议。
    const generateScenarioAdvice = vi.fn(async () => {
      throw new Error('OPENAI_API_KEY is required for scenario advice generation.');
    });

    render(
      <ProjectPriorityWorkbench
        channelId="channel-project-management"
        channelName="项目管理"
        scenarioAdviceApi={{ generateScenarioAdvice }}
        selectedModelId="rice"
      />,
    );

    const workbench = screen.getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '迭代' }));
    const panel = within(workbench).getByRole('region', { name: '迭代工作台' });
    await user.click(within(panel).getAllByRole('button', { name: /^查看迭代提案：/ })[0]);

    const rail = within(panel).getByTestId('project-detail-rail');
    const advice = within(rail).getByTestId('scenario-advice-iteration');
    await user.click(within(advice).getByRole('button', { name: '获取 AI 建议' }));

    expect(generateScenarioAdvice).toHaveBeenCalledTimes(1);
    expect(await within(advice).findByText('原型模式：本地规则生成')).toBeTruthy();
    expect(within(advice).queryByText(/已由真实模型生成/)).toBeNull();
  });
});
