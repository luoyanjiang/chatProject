import { describe, expect, it } from 'vitest';
import {
  buildDefaultProjectBrdDocument,
  buildProjectRequirementListFromBrd,
  buildProjectBrdDocumentFromCanvas,
  buildProjectInitiationReviewDiscussionDraft,
  buildProjectInitiationReviewReplyDraft,
  buildProjectOverview,
  calculateRequirementCompletion,
  createProjectInitiationSnapshot,
  defaultProjectRequirementFields,
  findProjectInitiationReviewMessage,
  fixedProjectBrdSections,
  resolveBrdSectionKeyForBlockTitle,
  reviewProjectBrdReadiness,
  resolveTenantExecutionModeLabel,
} from './projectChannelGovernance';

describe('projectChannelGovernance', () => {
  it('creates a fixed BRD document whose required sections cannot be deleted', () => {
    const brd = buildDefaultProjectBrdDocument({
      channelId: 'channel-project-owned-cars',
      createdAt: '2026-06-24T08:00:00.000Z',
      projectTitle: '自营收车',
    });

    expect(fixedProjectBrdSections.map((section) => section.key)).toEqual([
      'marketOpportunity',
      'userProblem',
      'strategicSupport',
      'assumptionEvidence',
      'businessGoals',
      'processGoals',
      'scope',
      'solutionStrategy',
      'requirementOutline',
      'milestonePlan',
      'risksDependencies',
      'completionCriteria',
      'resourceCost',
    ]);
    expect(brd.sections).toHaveLength(fixedProjectBrdSections.length);
    expect(brd.sections.every((section) => section.required && !section.deletable)).toBe(true);
  });

  it('reviews BRD readiness and flags missing evidence, milestones, resource estimate, and measurable completion criteria', () => {
    const brd = buildDefaultProjectBrdDocument({
      channelId: 'channel-project-dcn',
      createdAt: '2026-06-24T08:00:00.000Z',
      projectTitle: 'DCN',
    });

    const review = reviewProjectBrdReadiness(brd);

    expect(review.status).toBe('blocked');
    expect(review.findings.map((finding) => finding.sectionKey)).toEqual(
      expect.arrayContaining(['assumptionEvidence', 'milestonePlan', 'resourceCost', 'completionCriteria']),
    );
    expect(review.readyToSubmit).toBe(false);
  });

  it('creates an immutable initiation snapshot from a BRD version and keeps source refs', () => {
    const brd = buildDefaultProjectBrdDocument({
      channelId: 'channel-project-owned-cars',
      createdAt: '2026-06-24T08:00:00.000Z',
      projectTitle: '自营收车',
    });

    const snapshot = createProjectInitiationSnapshot({
      brd,
      committeeReviewerIds: ['member-pmo', 'member-tech-lead'],
      involvedDomainIds: ['channel-owned'],
      milestones: ['M1 方案评审', 'M2 灰度上线'],
      now: '2026-06-24T09:00:00.000Z',
      ownerId: 'member-owner',
      partnerIds: ['member-product'],
      projectType: 'scale_growth',
      resourceEstimate: '产品 1、研发 3、测试 1',
      submittedBy: 'member-owner',
    });

    expect(snapshot.projectChannelId).toBe('channel-project-owned-cars');
    expect(snapshot.brdVersion).toBe(brd.version);
    expect(snapshot.status).toBe('submitted');
    expect(snapshot.evidenceRefs).toContain('canvas:project-brd-channel-project-owned-cars');
    expect(snapshot.auditId).toBe('audit-initiation-channel-project-owned-cars-2026-06-24T09-00-00-000Z');
  });

  it('builds a BRD document from the project channel Canvas fixed blocks', () => {
    const brd = buildProjectBrdDocumentFromCanvas({
      canvas: {
        channelId: 'channel-project-owned-cars',
        createdAt: '2026-06-24T08:00:00.000Z',
        id: 'canvas-channel-project-owned-cars-custom-2026-06-24T08-00-00-000Z',
        sourceRefs: ['channel:channel-project-owned-cars', 'template:channel_canvas:project_brd'],
        updatedAt: '2026-06-24T09:00:00.000Z',
      },
      blocks: [
        {
          body: '门店销售反馈高价值车源响应慢，已有漏斗数据分析和用户访谈支撑。',
          sourceRefs: ['message:owned-cars-1'],
          title: '市场机会',
        },
        {
          body: '数据分析、用户访谈、市场调研和竞对调研均指向高价值车源需优先分配。',
          sourceRefs: ['research:owned-cars'],
          title: '核心假设证据',
        },
        {
          body: 'Q3 完成灰度上线，响应时长降低 30%，覆盖率达到 85%。',
          sourceRefs: ['metric:owned-cars-q3'],
          title: '完成标准',
        },
      ],
      projectTitle: '自营收车',
    });

    expect(brd.canvasId).toBe('canvas-channel-project-owned-cars-custom-2026-06-24T08-00-00-000Z');
    expect(brd.sourceRefs).toEqual(
      expect.arrayContaining([
        'canvas:canvas-channel-project-owned-cars-custom-2026-06-24T08-00-00-000Z',
        'message:owned-cars-1',
        'research:owned-cars',
      ]),
    );
    expect(brd.sections.find((section) => section.key === 'marketOpportunity')?.content).toContain('高价值车源响应慢');
    expect(brd.sections.find((section) => section.key === 'assumptionEvidence')?.evidenceRefs).toEqual(
      expect.arrayContaining(['evidence:data-analysis', 'evidence:user-research', 'evidence:market-research', 'evidence:competitor-research']),
    );
    expect(brd.updatedAt).toBe('2026-06-24T09:00:00.000Z');
  });

  it('resolves every fixed BRD section from its verbatim title', () => {
    for (const section of fixedProjectBrdSections) {
      expect(resolveBrdSectionKeyForBlockTitle(section.title)).toBe(section.key);
    }
  });

  it('resolves BRD sections through whitespace, punctuation, and bracket decorations', () => {
    expect(resolveBrdSectionKeyForBlockTitle('  市场机会  ')).toBe('marketOpportunity');
    expect(resolveBrdSectionKeyForBlockTitle('市场机会：')).toBe('marketOpportunity');
    expect(resolveBrdSectionKeyForBlockTitle('【市场机会】')).toBe('marketOpportunity');
    expect(resolveBrdSectionKeyForBlockTitle('市场机会 (必填)')).toBe('marketOpportunity');
    expect(resolveBrdSectionKeyForBlockTitle('市场机会（必填）')).toBe('marketOpportunity');
    expect(resolveBrdSectionKeyForBlockTitle('「完成标准」')).toBe('completionCriteria');
    // section title "用户 / 客户问题" keeps its single internal spaces; extra spaces collapse to match.
    expect(resolveBrdSectionKeyForBlockTitle('用户  /  客户问题')).toBe('userProblem');
  });

  it('resolves BRD sections through the explicit alias map', () => {
    expect(resolveBrdSectionKeyForBlockTitle('用户问题')).toBe('userProblem');
    expect(resolveBrdSectionKeyForBlockTitle('用户痛点')).toBe('userProblem');
    expect(resolveBrdSectionKeyForBlockTitle('用户/客户问题')).toBe('userProblem');
    expect(resolveBrdSectionKeyForBlockTitle('机会窗口')).toBe('marketOpportunity');
    expect(resolveBrdSectionKeyForBlockTitle('核心假设')).toBe('assumptionEvidence');
    expect(resolveBrdSectionKeyForBlockTitle('风险与依赖项')).toBe('risksDependencies');
  });

  it('returns null for empty or genuinely unrelated titles', () => {
    expect(resolveBrdSectionKeyForBlockTitle('')).toBeNull();
    expect(resolveBrdSectionKeyForBlockTitle('   ')).toBeNull();
    expect(resolveBrdSectionKeyForBlockTitle('午餐地点讨论')).toBeNull();
    expect(resolveBrdSectionKeyForBlockTitle('消息：随手记的一条内容')).toBeNull();
  });

  it('folds decorated and aliased block titles into the matching BRD section while dropping unrelated blocks', () => {
    const brd = buildProjectBrdDocumentFromCanvas({
      canvas: {
        channelId: 'channel-project-owned-cars',
        createdAt: '2026-06-24T08:00:00.000Z',
        id: 'canvas-owned-cars-brd',
        sourceRefs: ['channel:channel-project-owned-cars'],
        updatedAt: '2026-06-24T09:00:00.000Z',
      },
      blocks: [
        {
          body: '门店销售反馈高价值车源响应慢。',
          sourceRefs: ['message:owned-cars-1'],
          title: '市场机会：', // trailing colon decoration
        },
        {
          body: '目标用户在高价值车源分配上缺少及时响应。',
          sourceRefs: ['idea:owned-cars-idea-1'],
          title: '用户问题', // alias for "用户 / 客户问题"
        },
        {
          body: '这条内容跟任何 BRD 段落都无关。',
          sourceRefs: ['message:owned-cars-noise'],
          title: '午餐地点讨论', // unrelated -> dropped
        },
      ],
      projectTitle: '自营收车',
    });

    expect(brd.sections.find((section) => section.key === 'marketOpportunity')?.content).toContain(
      '高价值车源响应慢',
    );
    expect(brd.sections.find((section) => section.key === 'userProblem')?.content).toContain(
      '缺少及时响应',
    );
    // Unrelated block must not leak into any section.
    expect(brd.sections.some((section) => section.content.includes('午餐地点讨论'))).toBe(false);
    expect(brd.sections.some((section) => section.content.includes('跟任何 BRD 段落都无关'))).toBe(false);
  });

  it('builds a discussion composer draft for committee initiation review', () => {
    const brd = buildDefaultProjectBrdDocument({
      channelId: 'channel-project-owned-cars',
      createdAt: '2026-06-24T08:00:00.000Z',
      projectTitle: '自营收车',
    });
    const snapshot = createProjectInitiationSnapshot({
      brd,
      committeeReviewerIds: ['member-pmo', 'member-tech-lead'],
      involvedDomainIds: ['channel-owned'],
      milestones: ['M1 方案评审', 'M2 灰度上线'],
      now: '2026-06-24T09:00:00.000Z',
      ownerId: 'member-owner',
      partnerIds: ['member-product'],
      projectType: 'scale_growth',
      resourceEstimate: '产品 1、研发 3、测试 1',
      submittedBy: 'member-owner',
    });

    const draft = buildProjectInitiationReviewDiscussionDraft(snapshot);

    expect(draft.sourceLabel).toBe('立项评审 · 自营收车');
    expect(draft.sourceRefs).toEqual(
      expect.arrayContaining([
        'project-initiation:initiation-channel-project-owned-cars-2026-06-24T09-00-00-000Z',
        'project-initiation-channel:channel-project-owned-cars',
        'channel:channel-project-owned-cars',
        'canvas:project-brd-channel-project-owned-cars',
      ]),
    );
    expect(draft.body).toContain('立项评审：自营收车');
    expect(draft.body).toContain('评委请在本线程回复意见');
    expect(draft.body).toContain('投票选项：通过 / 有条件通过 / 退回修改 / 不通过');
    expect(draft.body).toContain('工作流：立项评审');
    expect(draft.body).toContain('里程碑：M1 方案评审、M2 灰度上线');
  });

  it('finds the latest existing initiation review message by stable project channel source ref', () => {
    const brd = buildDefaultProjectBrdDocument({
      channelId: 'channel-project-owned-cars',
      createdAt: '2026-06-24T08:00:00.000Z',
      projectTitle: '自营收车',
    });
    const snapshot = createProjectInitiationSnapshot({
      brd,
      committeeReviewerIds: ['member-pmo'],
      involvedDomainIds: ['channel-owned'],
      milestones: ['M1 方案评审'],
      now: '2026-06-24T09:00:00.000Z',
      ownerId: 'member-owner',
      partnerIds: ['member-product'],
      projectType: 'scale_growth',
      resourceEstimate: '产品 1、研发 3、测试 1',
      submittedBy: 'member-owner',
    });

    const reviewMessage = findProjectInitiationReviewMessage(
      [
        {
          content: '普通讨论',
          createdAt: '2026-06-24T09:30:00.000Z',
          id: 'message-general',
          sourceRefs: ['channel:channel-project-owned-cars'],
        },
        {
          content: '第一次立项评审',
          createdAt: '2026-06-24T09:10:00.000Z',
          id: 'message-review-1',
          sourceRefs: ['project-initiation-channel:channel-project-owned-cars'],
        },
        {
          content: '最新立项评审',
          createdAt: '2026-06-24T09:20:00.000Z',
          id: 'message-review-2',
          sourceRefs: ['project-initiation-channel:channel-project-owned-cars'],
        },
      ],
      snapshot,
    );

    expect(reviewMessage?.id).toBe('message-review-2');
  });

  it('prefers the review root message with poll over newer committee decision replies', () => {
    const brd = buildDefaultProjectBrdDocument({
      channelId: 'channel-project-owned-cars',
      createdAt: '2026-06-24T08:00:00.000Z',
      projectTitle: '自营收车',
    });
    const snapshot = createProjectInitiationSnapshot({
      brd,
      committeeReviewerIds: ['member-pmo'],
      involvedDomainIds: ['channel-owned'],
      milestones: ['M1 方案评审'],
      now: '2026-06-24T09:00:00.000Z',
      ownerId: 'member-owner',
      partnerIds: ['member-product'],
      projectType: 'scale_growth',
      resourceEstimate: '产品 1、研发 3、测试 1',
      submittedBy: 'member-owner',
    });

    const reviewMessage = findProjectInitiationReviewMessage(
      [
        {
          content: '立项评审：自营收车',
          createdAt: '2026-06-24T09:10:00.000Z',
          id: 'message-review-root',
          poll: {
            id: 'poll-project-initiation-channel-project-owned-cars',
            options: [
              { id: 'approve', label: '通过', voterIds: ['member-pmo'] },
              { id: 'revise', label: '退回修改', voterIds: [] },
            ],
            title: '立项评审投票',
            type: 'single_select',
          },
          sourceRefs: ['project-initiation-channel:channel-project-owned-cars'],
        },
        {
          content: '委员会结论：通过',
          createdAt: '2026-06-24T09:30:00.000Z',
          id: 'message-decision-reply',
          sourceRefs: ['project-initiation-channel:channel-project-owned-cars'],
        },
      ],
      snapshot,
    );

    expect(reviewMessage?.id).toBe('message-review-root');
  });

  it('builds a structured committee review reply draft for thread-based voting', () => {
    const brd = buildDefaultProjectBrdDocument({
      channelId: 'channel-project-owned-cars',
      createdAt: '2026-06-24T08:00:00.000Z',
      projectTitle: '自营收车',
    });
    const snapshot = createProjectInitiationSnapshot({
      brd,
      committeeReviewerIds: ['member-pmo'],
      involvedDomainIds: ['channel-owned'],
      milestones: ['M1 方案评审'],
      now: '2026-06-24T09:00:00.000Z',
      ownerId: 'member-owner',
      partnerIds: ['member-product'],
      projectType: 'scale_growth',
      resourceEstimate: '产品 1、研发 3、测试 1',
      submittedBy: 'member-owner',
    });

    const replyDraft = buildProjectInitiationReviewReplyDraft(snapshot);

    expect(replyDraft).toContain('评审意见：自营收车');
    expect(replyDraft).toContain('投票：通过 / 有条件通过 / 退回修改 / 不通过');
    expect(replyDraft).toContain('价值判断：');
    expect(replyDraft).toContain('需要补充：');
  });

  it('calculates requirement completion from completed requirements over total requirements', () => {
    expect(
      calculateRequirementCompletion([
        { key: 'OWN-REQ-001', status: 'done' },
        { key: 'OWN-REQ-002', status: 'in_progress' },
        { key: 'OWN-REQ-003', status: 'done' },
      ]),
    ).toEqual({ completed: 2, percent: 67, total: 3 });
  });

  it('builds a project overview with S-level progress, risks, resource pressure, and execution mode labels', () => {
    const overview = buildProjectOverview([
      {
        executionMode: 'signalhub_basic',
        grade: 'S',
        progressPercent: 66,
        projectChannelId: 'channel-project-owned-cars',
        resourcePressure: 'high',
        riskLevel: 'warning',
        stage: 'executing',
        title: '自营收车',
      },
      {
        executionMode: 'external_managed',
        grade: 'A',
        progressPercent: 20,
        projectChannelId: 'channel-project-dcn',
        resourcePressure: 'medium',
        riskLevel: 'normal',
        stage: 'priority_review',
        title: 'DCN',
      },
    ]);

    expect(overview.statusDistribution.executing).toBe(1);
    expect(overview.sLevelProjects[0].title).toBe('自营收车');
    expect(overview.resourcePressure.high).toBe(1);
    expect(overview.riskCount).toBe(1);
    expect(resolveTenantExecutionModeLabel('external_managed')).toBe('外部项目系统');
  });

  it('defines tenant-level requirement fields for SignalHub Basic PM', () => {
    expect(defaultProjectRequirementFields.map((field) => field.id)).toEqual([
      'key',
      'title',
      'description',
      'brdLink',
      'productManager',
      'developmentLead',
      'testLead',
      'startDate',
      'completionDate',
      'status',
      'priority',
      'tags',
    ]);
  });

  it('creates a SignalHub Basic PM requirement List from BRD requirement outline', () => {
    const brd = buildDefaultProjectBrdDocument({
      channelId: 'channel-project-owned-cars',
      createdAt: '2026-06-24T08:00:00.000Z',
      projectTitle: '自营收车',
      sectionContent: {
        requirementOutline:
          'OWN-REQ-001 车源数据聚合；OWN-REQ-002 高价值评分规则；OWN-REQ-003 门店负责人确认 List',
      },
      sourceRefs: ['canvas:canvas-owned-cars-brd'],
    });

    const result = buildProjectRequirementListFromBrd({
      actorId: 'member-owner',
      brd,
      now: '2026-06-24T10:00:00.000Z',
      ownerId: 'member-owner',
    });

    expect(result.list.title).toBe('自营收车 需求 List');
    expect(result.list.sourceRefs).toEqual(
      expect.arrayContaining([
        'project-requirements:channel-project-owned-cars',
        'brd:brd-channel-project-owned-cars',
        'canvas:canvas-owned-cars-brd',
      ]),
    );
    expect(new Set(result.list.fields.map((field) => field.id))).toEqual(
      new Set(defaultProjectRequirementFields.map((field) => field.id)),
    );
    expect(result.list.fields.map((field) => field.id).slice(0, 3)).toEqual(['title', 'key', 'description']);
    expect(result.items.map((item) => item.fieldValues.key)).toEqual(['OWN-REQ-001', 'OWN-REQ-002', 'OWN-REQ-003']);
    expect(result.items[0].fieldValues.title).toBe('车源数据聚合');
    expect(result.items[0].fieldValues.productManager).toBe('member-owner');
    expect(result.items[0].fieldValues.status).toBe('open');
    expect(result.items[0].sourceRefs).toContain('project-requirements:channel-project-owned-cars');
  });
});
