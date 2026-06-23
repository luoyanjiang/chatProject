import { useMemo, useState, type ChangeEvent } from 'react';
import {
  calculateProjectPriorityScore,
  createDemoProjectPriorityItems,
  deriveProjectPriorityMatrixPoints,
  getProjectPriorityModel,
  projectPriorityModels,
  rankProjectPriorityItems,
  updateProjectPriorityItem,
  type ProjectPriorityFieldKey,
  type ProjectPriorityItem,
  type ProjectPriorityModelId,
  type ProjectPriorityReviewStatus,
} from '../domain/projectPriority';

interface ProjectPriorityWorkbenchProps {
  channelId: string;
  channelName: string;
}

type EnabledModelMap = Record<ProjectPriorityModelId, boolean>;

const defaultEnabledModels: EnabledModelMap = {
  rice: true,
  wsjf: true,
  cost_benefit: true,
};

const statusLabelByStatus: Record<ProjectPriorityItem['status'], string> = {
  approved: '已批准',
  deferred: '暂缓',
  draft: '草稿',
  submitted: '已提交',
};

const reviewLabelByStatus: Record<ProjectPriorityReviewStatus, string> = {
  blocked: '阻塞',
  needs_review: '需修订',
  ready: '就绪',
};

const formatScore = (score: number) =>
  new Intl.NumberFormat('zh-CN', {
    maximumFractionDigits: score >= 100 ? 0 : 1,
  }).format(score);

const formatInputValue = (value: number | undefined) => (typeof value === 'number' && Number.isFinite(value) ? value : '');

const getMatrixPointEdgeClass = (xPercent: number) => {
  if (xPercent >= 78) {
    return 'edge-right';
  }

  if (xPercent <= 22) {
    return 'edge-left';
  }

  return '';
};

const getDefaultInputsForModel = (modelId: ProjectPriorityModelId): ProjectPriorityItem['inputs'] => {
  if (modelId === 'wsjf') {
    return {
      businessValue: 40,
      jobSize: 5,
      riskReduction: 20,
      timeCriticality: 20,
    };
  }

  if (modelId === 'cost_benefit') {
    return {
      confidence: 0.7,
      expectedBenefit: 50,
      implementationCost: 30,
      strategicAlignment: 30,
    };
  }

  return {
    confidence: 0.7,
    effort: 3,
    impact: 1,
    reach: 100,
  };
};

export function ProjectPriorityWorkbench({ channelId, channelName }: ProjectPriorityWorkbenchProps) {
  const [items, setItems] = useState<ProjectPriorityItem[]>(() => createDemoProjectPriorityItems(channelId));
  const [selectedProjectId, setSelectedProjectId] = useState(() => createDemoProjectPriorityItems(channelId)[0].id);
  const [enabledModels, setEnabledModels] = useState<EnabledModelMap>(defaultEnabledModels);
  const [createCounter, setCreateCounter] = useState(1);
  const rankedItems = useMemo(() => rankProjectPriorityItems(items), [items]);
  const matrixPoints = useMemo(() => deriveProjectPriorityMatrixPoints(items), [items]);
  const selectedEntry = rankedItems.find((entry) => entry.item.id === selectedProjectId) ?? rankedItems[0];
  const selectedItem = selectedEntry?.item;
  const selectedModel = selectedItem ? getProjectPriorityModel(selectedItem.modelId) : projectPriorityModels[0];
  const selectedScore = selectedItem ? calculateProjectPriorityScore(selectedItem) : undefined;
  const enabledModelCount = projectPriorityModels.filter((model) => enabledModels[model.id]).length;

  const patchSelectedProject = (
    patch: Partial<Omit<ProjectPriorityItem, 'inputs'>> & {
      inputs?: Partial<Record<ProjectPriorityFieldKey, number | undefined>>;
    },
  ) => {
    if (!selectedItem) {
      return;
    }

    setItems((currentItems) =>
      currentItems.map((item) => (item.id === selectedItem.id ? updateProjectPriorityItem(item, patch) : item)),
    );
  };

  const handleNumericInputChange = (field: ProjectPriorityFieldKey) => (event: ChangeEvent<HTMLInputElement>) => {
    const rawValue = event.currentTarget.value;

    patchSelectedProject({
      inputs: {
        [field]: rawValue === '' ? undefined : Number(rawValue),
      },
    });
  };

  const handleCreateProject = () => {
    const modelId = projectPriorityModels.find((model) => enabledModels[model.id])?.id ?? 'rice';
    const projectId = `project-priority-new-${createCounter}`;
    const nextProject: ProjectPriorityItem = {
      id: projectId,
      channelId,
      title: `新项目立项 ${createCounter}`,
      owner: '待分配',
      status: 'draft',
      modelId,
      problem: '',
      goal: '',
      targetUsers: '',
      expectedOutcome: '',
      assumptions: [],
      implementationStrategy: '',
      completionCriteria: '',
      evidenceRefs: [],
      inputs: getDefaultInputsForModel(modelId),
    };

    setItems((currentItems) => [nextProject, ...currentItems]);
    setSelectedProjectId(projectId);
    setCreateCounter((current) => current + 1);
  };

  const handleToggleModel = (modelId: ProjectPriorityModelId) => {
    setEnabledModels((current) => {
      const nextValue = !current[modelId];
      const next = {
        ...current,
        [modelId]: nextValue,
      };

      return Object.values(next).some(Boolean) ? next : current;
    });
  };

  if (!selectedItem || !selectedScore) {
    return (
      <section aria-label="需求优先级工作台" className="project-priority-workbench empty">
        <p>当前频道还没有需求立项草案。</p>
        <button onClick={handleCreateProject} type="button">
          新建立项
        </button>
      </section>
    );
  }

  return (
    <section aria-label="需求优先级工作台" className="project-priority-workbench">
      <header className="project-priority-header">
        <div>
          <span>SignalHub Requirement Priority</span>
          <h2>{channelName} 需求优先级</h2>
          <p>用本地模型和可解释评审管理需求与立项排序，交接前不写入 DeliveryHub 执行真相。</p>
        </div>
        <div className="project-priority-header-actions">
          <strong>{rankedItems.length} 个需求</strong>
          <small>{enabledModelCount} 个模型启用</small>
          <button onClick={handleCreateProject} type="button">
            + 新建立项
          </button>
        </div>
      </header>

      <div className="project-priority-layout">
        <main className="project-priority-main">
          <section className="project-priority-panel">
            <div className="project-priority-section-heading">
              <div>
                <h3>需求优先级表</h3>
                <p>按模型分数降序排序；编辑右侧详情后会实时重排。</p>
              </div>
              <span>{selectedModel.shortLabel}</span>
            </div>

            <div className="project-priority-table-scroll">
              <table aria-label="需求优先级表" className="project-priority-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Project</th>
                    <th>Model</th>
                    <th>Score</th>
                    <th>Status</th>
                    <th>Review</th>
                  </tr>
                </thead>
                <tbody>
                  {rankedItems.map((entry) => (
                    <tr className={entry.item.id === selectedItem.id ? 'selected' : undefined} key={entry.item.id}>
                      <td>#{entry.rank}</td>
                      <td>
                        <button
                          aria-label={`选择项目：${entry.item.title}`}
                          onClick={() => setSelectedProjectId(entry.item.id)}
                          type="button"
                        >
                          <strong>{entry.item.title}</strong>
                          <small>{entry.item.owner}</small>
                        </button>
                      </td>
                      <td>{getProjectPriorityModel(entry.item.modelId).shortLabel}</td>
                      <td>{formatScore(entry.score.score)}</td>
                      <td>{statusLabelByStatus[entry.item.status]}</td>
                      <td>
                        <span className={`project-priority-review-pill ${entry.review.status}`}>
                          {reviewLabelByStatus[entry.review.status]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-label="需求优先级矩阵" className="project-priority-panel project-priority-matrix-panel">
            <div className="project-priority-section-heading">
              <div>
                <h3>二象限 / 四象限判断图</h3>
                <p>点击需求名称即可打开右侧详情；Y 轴代表价值，X 轴代表投入。</p>
              </div>
            </div>
            <div className="project-priority-matrix">
              <span className="project-priority-quadrant top-left">高价值 / 低投入</span>
              <span className="project-priority-quadrant top-right">高价值 / 高投入</span>
              <span className="project-priority-quadrant bottom-left">低投入补强</span>
              <span className="project-priority-quadrant bottom-right">暂缓或重构</span>
              <span className="project-priority-axis y">Value / impact / delay cost</span>
              <span className="project-priority-axis x">Effort / cost / job size</span>
              {matrixPoints.map((point) => (
                <button
                  aria-label={`矩阵选择项目：${point.label}`}
                  className={`project-priority-matrix-point ${point.reviewStatus} ${getMatrixPointEdgeClass(point.xPercent)} ${
                    point.id === selectedItem.id ? 'selected' : ''
                  }`}
                  key={point.id}
                  onClick={() => setSelectedProjectId(point.id)}
                  style={{
                    bottom: `${point.yPercent}%`,
                    left: `${point.xPercent}%`,
                  }}
                  type="button"
                >
                  <span aria-hidden="true" />
                  <strong>{point.label}</strong>
                </button>
              ))}
            </div>
          </section>
        </main>

        <aside aria-label="需求优先级详情" className="project-priority-inspector">
          <section className="project-priority-inspector-section">
            <div className="project-priority-inspector-heading">
              <span>Selected project</span>
              <strong>#{selectedEntry.rank}</strong>
            </div>
            <label>
              需求名称
              <input
                aria-label="需求名称"
                value={selectedItem.title}
                onChange={(event) => patchSelectedProject({ title: event.currentTarget.value })}
              />
            </label>
            <label>
              负责人
              <input
                aria-label="负责人"
                value={selectedItem.owner}
                onChange={(event) => patchSelectedProject({ owner: event.currentTarget.value })}
              />
            </label>
            <label>
              优先级模型
              <select
                aria-label="优先级模型"
                value={selectedItem.modelId}
                onChange={(event) =>
                  patchSelectedProject({
                    inputs: getDefaultInputsForModel(event.currentTarget.value as ProjectPriorityModelId),
                    modelId: event.currentTarget.value as ProjectPriorityModelId,
                  })
                }
              >
                {projectPriorityModels.map((model) => (
                  <option disabled={!enabledModels[model.id]} key={model.id} value={model.id}>
                    {model.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="project-priority-score-card">
              <span>Live score</span>
              <strong aria-label="当前优先级分数">{formatScore(selectedScore.score)}</strong>
              <small>{selectedScore.formulaLabel}</small>
            </div>
          </section>

          <section className="project-priority-inspector-section">
            <h3>模型字段</h3>
            <div className="project-priority-input-grid">
              {selectedModel.fields.map((field) => (
                <label key={field.key}>
                  {field.label}
                  <input
                    aria-label={field.label}
                    min={field.min}
                    max={field.max}
                    step={field.key === 'confidence' ? 0.01 : 0.1}
                    type="number"
                    value={formatInputValue(selectedItem.inputs[field.key])}
                    onChange={handleNumericInputChange(field.key)}
                  />
                  {field.unit ? <small>{field.unit}</small> : null}
                </label>
              ))}
            </div>
          </section>

          <section className="project-priority-inspector-section">
            <h3>立项书模板</h3>
            <label>
              问题定义
              <textarea
                aria-label="问题定义"
                value={selectedItem.problem}
                onChange={(event) => patchSelectedProject({ problem: event.currentTarget.value })}
              />
            </label>
            <label>
              目标
              <textarea
                aria-label="目标"
                value={selectedItem.goal}
                onChange={(event) => patchSelectedProject({ goal: event.currentTarget.value })}
              />
            </label>
            <label>
              核心假设
              <textarea
                aria-label="核心假设"
                value={selectedItem.assumptions.join('\n')}
                onChange={(event) =>
                  patchSelectedProject({
                    assumptions: event.currentTarget.value
                      .split('\n')
                      .map((assumption) => assumption.trim())
                      .filter(Boolean),
                  })
                }
              />
            </label>
            <label>
              实现策略
              <textarea
                aria-label="实现策略"
                value={selectedItem.implementationStrategy}
                onChange={(event) => patchSelectedProject({ implementationStrategy: event.currentTarget.value })}
              />
            </label>
            <label>
              完成标准
              <textarea
                aria-label="完成标准"
                value={selectedItem.completionCriteria}
                onChange={(event) => patchSelectedProject({ completionCriteria: event.currentTarget.value })}
              />
            </label>
          </section>

          <section className="project-priority-inspector-section">
            <h3>本地 AI 评审</h3>
            <p>{selectedEntry.review.nextAction}</p>
            <div className="project-priority-review-list">
              {selectedEntry.review.findings.length > 0 ? (
                selectedEntry.review.findings.map((finding) => (
                  <article className={`project-priority-review-item ${finding.severity}`} key={`${finding.field}-${finding.title}`}>
                    <strong>{finding.title}</strong>
                    <span>{finding.guidance}</span>
                  </article>
                ))
              ) : (
                <article className="project-priority-review-item info">
                  <strong>暂无阻塞项</strong>
                  <span>当前立项材料可以进入管理者排序讨论。</span>
                </article>
              )}
            </div>
          </section>

          <section className="project-priority-inspector-section">
            <h3>模型配置</h3>
            <div className="project-priority-model-toggles">
              {projectPriorityModels.map((model) => (
                <label key={model.id}>
                  <input
                    checked={enabledModels[model.id]}
                    onChange={() => handleToggleModel(model.id)}
                    type="checkbox"
                  />
                  启用 {model.label}
                </label>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </section>
  );
}
