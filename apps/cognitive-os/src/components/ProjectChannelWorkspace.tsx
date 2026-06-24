import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  buildDefaultProjectBrdDocument,
  calculateRequirementCompletion,
  createProjectInitiationSnapshot,
  defaultProjectRequirementFields,
  fixedProjectBrdSections,
  reviewProjectBrdReadiness,
  type ProjectBrdSectionKey,
  type ProjectInitiationSnapshot,
  type ProjectRequirementStatus,
  type ProjectType,
} from '../domain/projectChannelGovernance';
import type { ChannelCanvasTemplateId } from '../domain/channelCanvasTemplates';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import type { ChannelCanvasBlockPatch } from './channelWorkArtifactTypes';

export interface ProjectChannelWorkspaceProps {
  channelCanvasBlocks?: ChannelCanvasBlock[];
  channelCanvases?: ChannelCanvas[];
  channelId: string;
  channelName: string;
  onCreateCanvasFromTemplate?: (templateId: ChannelCanvasTemplateId) => string | undefined;
  onSubmitInitiation?: (snapshot: ProjectInitiationSnapshot) => void;
  onUpdateCanvasBlock?: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
}

const projectTypeLabelByValue: Array<{
  label: string;
  value: ProjectType;
}> = [
  { label: '规模 / 增长', value: 'scale_growth' },
  { label: '用户体验', value: 'user_experience' },
  { label: '合规', value: 'compliance' },
  { label: '基建', value: 'infrastructure' },
  { label: 'AI 自动化', value: 'ai_automation' },
  { label: '运营效率', value: 'operations' },
  { label: '数据分析', value: 'data' },
  { label: '伙伴 / 客户专项', value: 'partner_customer' },
];

const initialSectionContent: Partial<Record<ProjectBrdSectionKey, string>> = {
  marketOpportunity: '待补充市场窗口、业务机会、竞品或渠道变化。',
};

const projectBrdSectionKeyByTitle = new Map(
  fixedProjectBrdSections.map((section) => [section.title, section.key] as const),
);

type ProjectRequirementPreviewRow = Record<string, string> & {
  key: string;
  status: ProjectRequirementStatus;
};

const buildLocalAiSectionDraft = ({
  projectTitle,
  sectionKey,
}: {
  projectTitle: string;
  sectionKey: ProjectBrdSectionKey;
}) => {
  const draftBySection: Record<ProjectBrdSectionKey, string> = {
    assumptionEvidence: `核心假设：${projectTitle} 可以通过缩短关键等待时间和提升过程透明度改善转化。\n数据分析：当前漏斗存在可量化掉点，需要补充近 30 天基线、目标提升幅度和分渠道拆解。\n用户访谈：优先访谈一线使用者、客户或运营角色，确认痛点是否稳定出现。\n市场/竞对调研：补充同类方案的体验、成本和上线窗口，判断是否存在差异化机会。`,
    businessGoals: `结果目标：${projectTitle} 在首个验证周期内形成可复盘的业务增量。\n成功指标：核心转化或效率指标提升 10%，关键用户满意度不低于基线，异常风险可被监控。\n护栏指标：履约成本、客诉率和人工处理量不得显著恶化。`,
    completionCriteria: `完成标准：完成核心流程上线、数据看板接入和灰度复盘。\n验收条件：关键路径可用率达到 99%，目标指标较基线提升 10%，Owner 完成复盘结论和下一阶段建议。`,
    marketOpportunity: `${projectTitle} 的机会来自业务窗口、渠道变化和用户需求集中暴露。建议补充市场容量、竞对动作、政策或渠道变化，并说明为什么当前是合适的立项时点。`,
    milestonePlan: `M1 立项评审：确认目标、范围、证据和资源假设。\nM2 方案评审：完成核心流程、数据埋点和风险预案。\nM3 灰度验证：选取代表性场景上线，复盘指标和用户反馈。\nM4 推广决策：根据收益、风险和资源情况决定扩大或收敛。`,
    processGoals: `过程目标 1：两周内补齐核心假设证据和数据基线。\n过程目标 2：方案评审前完成最小可行路径和风险预案。\n过程目标 3：灰度期每周复盘一次指标、反馈和阻塞。`,
    requirementOutline: `需求组 1：核心用户路径梳理与关键动作闭环。\n需求组 2：数据埋点、看板和异常监控。\n需求组 3：运营配置、灰度策略和复盘入口。\n每个需求需要关联 BRD 模块、负责人和工作流状态。`,
    resourceCost: `资源估算：产品 1 人、研发 2-3 人、测试 1 人，必要时补充数据分析和运营支持。\n成本假设：优先复用现有频道、列表、工作流和权限能力；新增系统集成需单独评估。\n主要不确定性：数据质量、跨团队依赖和灰度范围。`,
    risksDependencies: `风险：目标收益被高估、用户证据不足、跨系统依赖拉长周期。\n依赖：数据看板、相关业务频道 Owner、研发排期和灰度资源。\n缓解：先做小范围验证，设置退出条件，并在项目管理委员会 review 前补齐关键证据。`,
    scope: `纳入范围：${projectTitle} 的核心业务路径、关键证据补齐、最小验证闭环和复盘机制。\n非范围：完整执行排期、绩效结算、跨系统最终权限变更和长期运营规则。\n依赖约束：需要相关领域频道提供数据、讨论结论和业务 Owner 确认。`,
    solutionStrategy: `策略：先收敛一个高价值场景，基于讨论结论和数据证据形成最小可行方案。\n拆解：明确用户路径、关键假设、验证指标、灰度策略和失败退出条件。\n取舍：优先证明价值和风险可控，再扩大范围。`,
    strategicSupport: `${projectTitle} 支撑当前战略或业绩目标，需要明确连接到收入、效率、成本、风险或客户体验。\n建议写清楚：对应哪条战略目标、影响哪个经营指标、预期贡献区间，以及不做的机会成本。`,
    userProblem: `${projectTitle} 的目标用户需要在关键流程中更快完成判断和协作。\n目标用户：一线业务负责人、运营同学和受影响客户。\n当前问题：信息分散、等待时间长、过程状态不透明，导致转化或效率损失。\n待验证：通过用户访谈和数据分析确认问题频次、影响范围和优先级。`,
  };

  return draftBySection[sectionKey];
};

const requirementStatusOptions: Array<{ label: string; value: ProjectRequirementStatus }> = [
  { label: '未开始', value: 'open' },
  { label: '进行中', value: 'in_progress' },
  { label: '已完成', value: 'done' },
  { label: '已归档', value: 'archived' },
];

const buildDefaultRequirementRows = (channelName: string, brdId: string): ProjectRequirementPreviewRow[] => [
  {
    brdLink: brdId,
    completionDate: '待排期',
    description: '从 BRD 需求轮廓生成',
    developmentLead: '开发负责人',
    key: `${channelName.slice(0, 3).toUpperCase()}-REQ-001`,
    priority: 'P1',
    productManager: '产品负责人',
    startDate: '待排期',
    status: 'open',
    tags: '立项 / BRD',
    testLead: '测试负责人',
    title: '待拆解核心需求',
  },
];

export function ProjectChannelWorkspace({
  channelCanvasBlocks = [],
  channelCanvases = [],
  channelId,
  channelName,
  onCreateCanvasFromTemplate,
  onSubmitInitiation,
  onUpdateCanvasBlock,
}: ProjectChannelWorkspaceProps) {
  const [activeSectionKey, setActiveSectionKey] = useState<ProjectBrdSectionKey>('marketOpportunity');
  const [isSubmissionDialogOpen, setIsSubmissionDialogOpen] = useState(false);
  const [submittedSnapshot, setSubmittedSnapshot] = useState<ProjectInitiationSnapshot | null>(null);
  const [ownerId, setOwnerId] = useState('member-owner');
  const [partnerIds, setPartnerIds] = useState('member-product');
  const [involvedDomainIds, setInvolvedDomainIds] = useState('channel-owned');
  const [milestones, setMilestones] = useState('M1 方案评审\nM2 灰度上线');
  const [resourceEstimate, setResourceEstimate] = useState('产品 1、研发 3、测试 1');
  const [projectType, setProjectType] = useState<ProjectType>('scale_growth');
  const [sectionContentByKey, setSectionContentByKey] =
    useState<Partial<Record<ProjectBrdSectionKey, string>>>({});

  const projectBrdCanvas = useMemo(
    () =>
      channelCanvases.find(
        (canvas) =>
          canvas.channelId === channelId &&
          canvas.status === 'active' &&
          (canvas.sourceRefs.includes('template:channel_canvas:project_brd') ||
            canvas.directoryPath?.join('/') === '频道文档/项目立项' ||
            canvas.title.includes('业务需求文档')),
      ),
    [channelCanvases, channelId],
  );
  const projectBrdCanvasBlocks = useMemo(
    () =>
      channelCanvasBlocks
        .filter((block) => block.canvasId === projectBrdCanvas?.id)
        .sort((left, right) => left.order - right.order || left.createdAt.localeCompare(right.createdAt)),
    [channelCanvasBlocks, projectBrdCanvas?.id],
  );
  const canvasSectionContentByKey = useMemo(() => {
    const contentByKey: Partial<Record<ProjectBrdSectionKey, string>> = {};

    for (const block of projectBrdCanvasBlocks) {
      const sectionKey = projectBrdSectionKeyByTitle.get(block.title);
      if (sectionKey) {
        contentByKey[sectionKey] = block.body;
      }
    }

    return contentByKey;
  }, [projectBrdCanvasBlocks]);
  const resolvedSectionContentByKey = useMemo(
    () => ({
      ...(projectBrdCanvas ? canvasSectionContentByKey : initialSectionContent),
      ...sectionContentByKey,
    }),
    [canvasSectionContentByKey, projectBrdCanvas, sectionContentByKey],
  );

  const brd = useMemo(
    () =>
      buildDefaultProjectBrdDocument({
        channelId,
        createdAt: '2026-06-24T08:00:00.000Z',
        projectTitle: channelName,
        sectionContent: resolvedSectionContentByKey,
        sourceRefs: projectBrdCanvas
          ? [`canvas:${projectBrdCanvas.id}`, 'template:channel_canvas:project_brd']
          : undefined,
      }),
    [channelId, channelName, projectBrdCanvas, resolvedSectionContentByKey],
  );
  const readiness = reviewProjectBrdReadiness(brd);
  const activeSection = brd.sections.find((section) => section.key === activeSectionKey) ?? brd.sections[0];
  const [requirementRows, setRequirementRows] = useState<ProjectRequirementPreviewRow[]>(() =>
    buildDefaultRequirementRows(channelName, brd.id),
  );
  const requirementCompletion = calculateRequirementCompletion(
    requirementRows.map((requirement) => ({ key: requirement.key, status: requirement.status })),
  );

  const handleSubmitInitiation = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!readiness.readyToSubmit) {
      return;
    }

    const snapshot = createProjectInitiationSnapshot({
      brd,
      committeeReviewerIds: ['member-pmo', 'member-tech-lead'],
      involvedDomainIds: involvedDomainIds
        .split(/[,\n]/)
        .map((value) => value.trim())
        .filter(Boolean),
      milestones: milestones
        .split('\n')
        .map((value) => value.trim())
        .filter(Boolean),
      now: '2026-06-24T09:00:00.000Z',
      ownerId: ownerId.trim() || 'member-owner',
      partnerIds: partnerIds
        .split(/[,\n]/)
        .map((value) => value.trim())
        .filter(Boolean),
      projectType,
      resourceEstimate,
      submittedBy: ownerId.trim() || 'member-owner',
    });

    setSubmittedSnapshot(snapshot);
    setIsSubmissionDialogOpen(false);
    onSubmitInitiation?.(snapshot);
  };

  const handleSectionContentChange =
    (sectionKey: ProjectBrdSectionKey) => (event: ChangeEvent<HTMLTextAreaElement>) => {
      const { value } = event.currentTarget;
      const canvasBlock = projectBrdCanvasBlocks.find((block) => projectBrdSectionKeyByTitle.get(block.title) === sectionKey);

      setSectionContentByKey((current) => ({
        ...current,
        [sectionKey]: value,
      }));
      if (canvasBlock) {
        onUpdateCanvasBlock?.(canvasBlock.id, {
          body: value,
          sourceRefs: Array.from(
            new Set([...canvasBlock.sourceRefs, `canvas:${canvasBlock.canvasId}`, 'template:channel_canvas:project_brd']),
          ),
        });
      }
    };

  const handleDraftActiveSection = () => {
    const draft = buildLocalAiSectionDraft({
      projectTitle: channelName,
      sectionKey: activeSection.key,
    });
    const canvasBlock = projectBrdCanvasBlocks.find(
      (block) => projectBrdSectionKeyByTitle.get(block.title) === activeSection.key,
    );

    setSectionContentByKey((current) => ({
      ...current,
      [activeSection.key]: draft,
    }));
    if (canvasBlock) {
      onUpdateCanvasBlock?.(canvasBlock.id, { body: draft });
    }
  };

  const handleDraftMissingSections = () => {
    const draftUpdates = brd.sections.reduce<Partial<Record<ProjectBrdSectionKey, string>>>((updates, section) => {
      if (section.content.trim()) {
        return updates;
      }

      updates[section.key] = buildLocalAiSectionDraft({
        projectTitle: channelName,
        sectionKey: section.key,
      });

      return updates;
    }, {});

    setSectionContentByKey((current) => ({
      ...current,
      ...draftUpdates,
    }));

    for (const [sectionKey, draft] of Object.entries(draftUpdates) as Array<[ProjectBrdSectionKey, string]>) {
      const canvasBlock = projectBrdCanvasBlocks.find((block) => projectBrdSectionKeyByTitle.get(block.title) === sectionKey);
      if (canvasBlock) {
        onUpdateCanvasBlock?.(canvasBlock.id, { body: draft });
      }
    }
  };

  const handleRequirementStatusChange = (requirementKey: string, status: ProjectRequirementStatus) => {
    setRequirementRows((currentRows) =>
      currentRows.map((row) => (row.key === requirementKey ? { ...row, status } : row)),
    );
  };

  const handleCreateProjectBrdCanvas = () => {
    const canvasId = onCreateCanvasFromTemplate?.('project_brd');
    if (canvasId) {
      setActiveSectionKey('marketOpportunity');
    }
  };

  return (
    <section aria-label={`${channelName} 项目频道`} className="project-channel-workspace">
      <header className="project-channel-header">
        <div>
          <span>Project Channel</span>
          <h2>{channelName}</h2>
          <p>项目讨论、BRD、需求拆解和执行协作都在本频道沉淀；项目管理频道只消费提交快照。</p>
        </div>
        <div className="project-channel-header-actions">
          <strong>BRD 编写</strong>
          <button className="primary-action compact" onClick={() => setIsSubmissionDialogOpen(true)} type="button">
            申请立项
          </button>
        </div>
      </header>

      {submittedSnapshot ? (
        <div className="project-channel-submit-receipt" role="status">
          已提交到项目管理频道立项池
        </div>
      ) : null}

      <div className="project-channel-layout">
        <section aria-label="业务需求文档 Canvas" className="project-channel-brd-canvas">
          <div className="project-channel-brd-heading">
            <div>
              <span>{projectBrdCanvas ? '复用频道 Canvas 文档' : '业务需求文档'}</span>
              <h3>{channelName} BRD</h3>
            </div>
            <strong>固定模板块不可删除</strong>
          </div>
          {!projectBrdCanvas ? (
            <div className="project-channel-brd-template-callout">
              <div>
                <strong>未检测到项目业务需求文档 Canvas</strong>
                <span>优先从频道 Canvas 模板生成，保留已有文档、目录、评论、证据和协作能力。</span>
              </div>
              <button className="primary-action compact" onClick={handleCreateProjectBrdCanvas} type="button">
                基于 Canvas 模板创建 BRD
              </button>
            </div>
          ) : null}
          <div className="project-channel-brd-grid">
            <nav aria-label="BRD 固定模板块" className="project-channel-brd-section-list">
              {brd.sections.map((section) => (
                <button
                  aria-label={section.title}
                  aria-pressed={section.key === activeSection.key}
                  key={section.key}
                  onClick={() => setActiveSectionKey(section.key)}
                  type="button"
                >
                  <strong>{section.title}</strong>
                  <span>{section.content ? '已编辑' : '待补齐'}</span>
                </button>
              ))}
            </nav>
            <article className="project-channel-brd-editor">
              <span>{activeSection.prompt}</span>
              <h3>{activeSection.title}</h3>
              <div className="project-channel-brd-editor-toolbar">
                <button
                  aria-label={`AI 起草当前模块：${activeSection.title}`}
                  className="secondary-action compact"
                  onClick={handleDraftActiveSection}
                  type="button"
                >
                  AI 起草
                </button>
                <span>基于频道讨论、模板提示和立项预检生成，可继续编辑。</span>
              </div>
              <textarea
                aria-label={activeSection.title}
                onChange={handleSectionContentChange(activeSection.key)}
                placeholder="待补齐此模块内容。"
                value={activeSection.content}
              />
            </article>
          </div>
        </section>

        <aside aria-label="AI BRD 预检" className="project-channel-readiness-panel">
          <div>
            <span>AI 预检</span>
            <strong>{readiness.score}%</strong>
          </div>
          <p>
            {readiness.readyToSubmit
              ? '当前 BRD 可以提交立项。'
              : `仍有 ${readiness.findings.length} 个模板块需要补齐或补证。`}
          </p>
          <button
            className="secondary-action compact"
            disabled={readiness.readyToSubmit}
            onClick={handleDraftMissingSections}
            type="button"
          >
            AI 补齐缺失模块
          </button>
          <div className="project-channel-readiness-list">
            {readiness.findings.slice(0, 5).map((finding) => (
              <article key={`${finding.sectionKey}-${finding.title}`}>
                <strong>{finding.title}</strong>
                <span>{finding.guidance}</span>
              </article>
            ))}
          </div>
        </aside>
      </div>

      <section aria-label="项目需求 List" className="project-channel-requirements-preview">
        <div>
          <h3>需求 List</h3>
          <span>
            租户统一模板 · 完成度 {requirementCompletion.percent}% · {requirementCompletion.completed}/
            {requirementCompletion.total}
          </span>
        </div>
        <table aria-label="项目需求 List">
          <thead>
            <tr>
              {defaultProjectRequirementFields.map((field) => (
                <th key={field.id}>{field.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {requirementRows.map((row) => (
              <tr key={row.key}>
                {defaultProjectRequirementFields.map((field) => (
                  <td key={field.id}>
                    {field.id === 'status' ? (
                      <select
                        aria-label={`状态：${row.key}`}
                        onChange={(event) =>
                          handleRequirementStatusChange(row.key, event.currentTarget.value as ProjectRequirementStatus)
                        }
                        value={row.status}
                      >
                        {requirementStatusOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      (row[field.id] ?? '')
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {isSubmissionDialogOpen ? (
        <div className="project-channel-dialog-backdrop" role="presentation">
          <section aria-label="申请立项" aria-modal="true" className="project-channel-submit-dialog" role="dialog">
            <form onSubmit={handleSubmitInitiation}>
              <header>
                <div>
                  <span>Project initiation</span>
                  <h3>申请立项</h3>
                </div>
                <button aria-label="关闭申请立项" onClick={() => setIsSubmissionDialogOpen(false)} type="button">
                  X
                </button>
              </header>
              <label>
                项目 Owner
                <input aria-label="项目 Owner" onChange={(event) => setOwnerId(event.currentTarget.value)} value={ownerId} />
              </label>
              <label>
                项目合伙人
                <input aria-label="项目合伙人" onChange={(event) => setPartnerIds(event.currentTarget.value)} value={partnerIds} />
              </label>
              <label>
                涉及领域
                <input
                  aria-label="涉及领域"
                  onChange={(event) => setInvolvedDomainIds(event.currentTarget.value)}
                  value={involvedDomainIds}
                />
              </label>
              <label>
                项目类型
                <select aria-label="项目类型" onChange={(event) => setProjectType(event.currentTarget.value as ProjectType)} value={projectType}>
                  {projectTypeLabelByValue.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                里程碑规划
                <textarea aria-label="里程碑规划" onChange={(event) => setMilestones(event.currentTarget.value)} value={milestones} />
              </label>
              <label>
                资源估算
                <textarea
                  aria-label="资源估算"
                  onChange={(event) => setResourceEstimate(event.currentTarget.value)}
                  value={resourceEstimate}
                />
              </label>
              <p className="project-channel-submit-readiness" role="status">
                {readiness.readyToSubmit
                  ? 'AI 预检已通过，可以提交到项目管理频道立项池。'
                  : `AI 预检未通过：仍有 ${readiness.findings.length} 个模板块需要补齐或补证。`}
              </p>
              <footer>
                <button onClick={() => setIsSubmissionDialogOpen(false)} type="button">
                  取消
                </button>
                <button className="primary-action compact" disabled={!readiness.readyToSubmit} type="submit">
                  提交立项申请
                </button>
              </footer>
            </form>
          </section>
        </div>
      ) : null}
    </section>
  );
}
