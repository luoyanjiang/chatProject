import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  buildDefaultProjectBrdDocument,
  calculateRequirementCompletion,
  createProjectInitiationSnapshot,
  defaultProjectRequirementFields,
  reviewProjectBrdReadiness,
  type ProjectBrdSectionKey,
  type ProjectInitiationSnapshot,
  type ProjectRequirementStatus,
  type ProjectType,
} from '../domain/projectChannelGovernance';

export interface ProjectChannelWorkspaceProps {
  channelId: string;
  channelName: string;
  onSubmitInitiation?: (snapshot: ProjectInitiationSnapshot) => void;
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

type ProjectRequirementPreviewRow = Record<string, string> & {
  key: string;
  status: ProjectRequirementStatus;
};

export function ProjectChannelWorkspace({ channelId, channelName, onSubmitInitiation }: ProjectChannelWorkspaceProps) {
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
    useState<Partial<Record<ProjectBrdSectionKey, string>>>(initialSectionContent);

  const brd = useMemo(
    () =>
      buildDefaultProjectBrdDocument({
        channelId,
        createdAt: '2026-06-24T08:00:00.000Z',
        projectTitle: channelName,
        sectionContent: sectionContentByKey,
      }),
    [channelId, channelName, sectionContentByKey],
  );
  const readiness = reviewProjectBrdReadiness(brd);
  const activeSection = brd.sections.find((section) => section.key === activeSectionKey) ?? brd.sections[0];
  const requirementRows = useMemo<ProjectRequirementPreviewRow[]>(
    () => [
      {
        brdLink: brd.id,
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
    ],
    [brd.id, channelName],
  );
  const requirementCompletion = calculateRequirementCompletion(
    requirementRows.map((requirement) => ({ key: requirement.key, status: requirement.status })),
  );

  const handleSubmitInitiation = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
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

      setSectionContentByKey((current) => ({
        ...current,
        [sectionKey]: value,
      }));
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
              <span>业务需求文档</span>
              <h3>{channelName} BRD</h3>
            </div>
            <strong>固定模板块不可删除</strong>
          </div>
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
                  <td key={field.id}>{row[field.id] ?? ''}</td>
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
              <footer>
                <button onClick={() => setIsSubmissionDialogOpen(false)} type="button">
                  取消
                </button>
                <button className="primary-action compact" type="submit">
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
