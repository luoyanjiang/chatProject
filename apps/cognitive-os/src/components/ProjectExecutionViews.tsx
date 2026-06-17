import { useState } from 'react';
import { ArrowRight, BrainCircuit, CheckCircle2, FileText, GitBranch, ListChecks, ShieldCheck, X } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import { HandoffOperationTimeline } from './HandoffOperationTimeline';
import { handoffTargetOptions } from './projectExecutionModel';
import type {
  ProductionActivationPlan,
  ProductionPipeline,
  ProductionWorkOrder,
  ProductionWorkOrderStatus,
  ProductionWorkOrderSummary,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementAdapterPayload,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReadiness,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
} from '../domain/types';
import type { ProjectHandoffOperationTimeline } from '../domain/handoffOperations';

const productionWorkOrderStatusOptions: Array<{ key: ProductionWorkOrderStatus | 'all'; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'awaiting_human', label: '待批准' },
  { key: 'ready', label: '就绪' },
  { key: 'running', label: '运行' },
  { key: 'completed', label: '完成' },
  { key: 'blocked', label: '阻塞' },
];

const workOrderTone: Record<ProductionWorkOrderStatus, 'neutral' | 'accent' | 'positive' | 'warn'> = {
  blocked: 'warn',
  awaiting_human: 'warn',
  ready: 'accent',
  running: 'accent',
  completed: 'positive',
};

type PipelineScene = 'activation' | 'handoff' | 'overview';
type PipelinePanelMode = 'stage_gates' | 'workstreams' | null;

export function PipelineView({
  activationPlan,
  adapterPayload,
  connectorJob,
  connectorReceipt,
  connectorRequest,
  connectorReadiness,
  handoffOperationTimeline,
  handoffPayload,
  handoffTargetSystem,
  onFailConnectorJob,
  onQueueConnectorJob,
  onReceiveProjectStatusCallback,
  onRetryConnectorJob,
  onRunConnectorJob,
  onTargetSystemChange,
  pipeline,
  projectPackage,
}: {
  activationPlan: ProductionActivationPlan;
  adapterPayload: ProjectManagementAdapterPayload;
  connectorJob?: ProjectManagementConnectorJob;
  connectorReceipt?: ProjectManagementConnectorReceipt;
  connectorRequest: ProjectManagementConnectorRequest;
  connectorReadiness: ProjectManagementConnectorReadiness;
  handoffOperationTimeline: ProjectHandoffOperationTimeline;
  handoffPayload: ProjectHandoffPayload;
  handoffTargetSystem: ProjectManagementTargetSystem;
  onFailConnectorJob: () => void;
  onQueueConnectorJob: () => void;
  onReceiveProjectStatusCallback: () => void;
  onRetryConnectorJob: () => void;
  onRunConnectorJob: () => void;
  onTargetSystemChange: (targetSystem: ProjectManagementTargetSystem) => void;
  pipeline: ProductionPipeline;
  projectPackage: ProjectInitiationPackage;
}) {
  const taskCount = pipeline.workstreams.reduce((count, workstream) => count + workstream.tasks.length, 0);
  const canQueueJob = handoffPayload.status === 'ready' && !connectorJob;
  const canRunJob = connectorJob?.status === 'queued' && (connectorReadiness.canRunLive || connectorReadiness.canRunMock);
  const canSimulateJob = connectorJob?.status === 'queued' && connectorReadiness.canRunMock;
  const canRetryJob = connectorJob?.status === 'failed' && connectorJob.retryable;
  const firstAdapterItem = adapterPayload.items[0];
  const [activeScene, setActiveScene] = useState<PipelineScene>(() => {
    if (connectorJob || handoffPayload.status === 'ready' || handoffPayload.status === 'sent') {
      return 'handoff';
    }
    if (activationPlan.readiness.blockers.length > 0) {
      return 'activation';
    }
    return 'overview';
  });
  const [activePanel, setActivePanel] = useState<PipelinePanelMode>(null);
  const handoffButtonLabel =
    connectorJob?.status === 'succeeded'
      ? '已完成'
      : connectorJob
        ? '已入队'
        : handoffPayload.status === 'blocked'
        ? '等待审批'
        : `加入 ${adapterPayload.displayName} 队列`;
  const openPipelinePanel = (panel: Exclude<PipelinePanelMode, null>) => {
    setActivePanel((current) => (current === panel ? null : panel));
  };

  const renderOverviewScene = () => (
    <section className="panel wide" aria-label="项目概览">
      <PanelHeader icon={GitBranch} title="项目概览" detail={pipeline.lifecycle} />
      <div className="project-pipeline-overview-grid">
        <article className="project-pipeline-overview-card">
          <div>
            <strong>项目阶段</strong>
            <span>研究定义、方案生产、上线学习</span>
          </div>
          <button className="secondary-action compact-action" onClick={() => setActiveScene('activation')} type="button">
            查看生产启动
          </button>
        </article>
        <article className="project-pipeline-overview-card">
          <div>
            <strong>项目系统交接包</strong>
            <span>{`${adapterPayload.displayName} · ${handoffPayload.status}`}</span>
          </div>
          <button className="secondary-action compact-action" onClick={() => setActiveScene('handoff')} type="button">
            查看交接包
          </button>
        </article>
        <article className="project-pipeline-overview-card">
          <div>
            <strong>自动交接链路</strong>
            <span>{`${handoffOperationTimeline.completedCount}/${handoffOperationTimeline.totalCount} 已完成`}</span>
          </div>
          <button className="ghost-action compact-action" onClick={() => openPipelinePanel('stage_gates')} type="button">
            查看阶段门
          </button>
        </article>
      </div>
      {activationPlan.readiness.blockers.length > 0 ? (
        <p className="notice-text">{activationPlan.readiness.blockers.join('；')}</p>
      ) : null}
      <HandoffOperationTimeline compact timeline={handoffOperationTimeline} />
    </section>
  );

  const renderActivationScene = () => (
    <section className="panel wide" aria-label="生产启动计划">
      <PanelHeader icon={BrainCircuit} title="生产启动计划" detail={activationPlan.status} />
      <div className="activation-summary">
        <div>
          <span>L1 辅助</span>
          <strong>{activationPlan.autonomySummary.l1Assist}</strong>
        </div>
        <div>
          <span>L2 评审执行</span>
          <strong>{activationPlan.autonomySummary.l2Review}</strong>
        </div>
        <div>
          <span>L3 自主运行</span>
          <strong>{activationPlan.autonomySummary.l3Autonomous}</strong>
        </div>
        <div>
          <span>人工批准</span>
          <strong>{activationPlan.autonomySummary.humanApprovalRequired}</strong>
        </div>
      </div>
      {activationPlan.readiness.blockers.length > 0 ? (
        <p className="notice-text">{activationPlan.readiness.blockers.join('；')}</p>
      ) : null}
      <div className="activation-grid">
        <section>
          <h3>能力与本体节点</h3>
          <div className="activation-node-list">
            {activationPlan.capabilityNodes.map((node) => (
              <article className="activation-node" key={node.id}>
                <Badge tone={node.type === 'risk_control' ? 'warn' : 'accent'}>{node.type}</Badge>
                <div>
                  <strong>{node.label}</strong>
                  <span>{node.downstreamWorkOrderIds.length} 个下游工单 · {node.sourceRefs.join('、') || '项目定义'}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section>
          <h3>启动顺序</h3>
          <div className="activation-node-list">
            {activationPlan.launchSequence.slice(0, 5).map((step) => (
              <article className="activation-node" key={step.id}>
                <Badge tone={step.status === 'waiting_human' || step.status === 'blocked' ? 'warn' : 'positive'}>
                  {step.status}
                </Badge>
                <div>
                  <strong>{step.title}</strong>
                  <span>{step.autonomyLevel} · {step.ownerRole}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </section>
  );

  const renderHandoffScene = () => (
    <section className="panel wide" aria-label="项目系统交接包">
      <PanelHeader icon={FileText} title="项目系统交接包" detail={`${adapterPayload.displayName} · ${handoffPayload.status}`} />
      <HandoffOperationTimeline timeline={handoffOperationTimeline} />
      <div className="adapter-selector" role="group" aria-label="目标项目系统">
        {handoffTargetOptions.map((option) => (
          <button
            className={handoffTargetSystem === option.key ? 'adapter-option active' : 'adapter-option'}
            key={option.key}
            onClick={() => onTargetSystemChange(option.key)}
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="pipeline-summary">
        <div>
          <span>目标系统</span>
          <strong>{adapterPayload.displayName}</strong>
        </div>
        <div>
          <span>外部项目键</span>
          <strong>{adapterPayload.project.key}</strong>
        </div>
        <div>
          <span>外部任务</span>
          <strong>{adapterPayload.items.length}</strong>
        </div>
        <div>
          <span>阶段门</span>
          <strong>{adapterPayload.stageGates.length}</strong>
        </div>
      </div>
      {handoffPayload.blockedReason ? <p className="notice-text">{handoffPayload.blockedReason}</p> : null}
      <div className="adapter-fields">
        <div>
          <span>项目字段</span>
          <strong>{Object.keys(adapterPayload.project.fields).join(' / ')}</strong>
        </div>
        <div>
          <span>任务字段</span>
          <strong>{firstAdapterItem ? Object.keys(firstAdapterItem.fields).join(' / ') : '暂无'}</strong>
        </div>
        <div>
          <span>追溯链路</span>
          <strong>假设 / 风险 / 知识 / 指标</strong>
        </div>
      </div>
      <div className="connector-grid">
        <div>
          <span>连接器请求</span>
          <strong>{connectorRequest.method} {connectorRequest.endpoint}</strong>
        </div>
        <div>
          <span>幂等键</span>
          <strong>{connectorRequest.idempotencyKey}</strong>
        </div>
        <div>
          <span>作业状态</span>
          <strong>{connectorJob?.status ?? '未入队'}</strong>
        </div>
        <div>
          <span>连接器状态</span>
          <strong>{connectorReadiness.status}</strong>
        </div>
        <div>
          <span>缺失凭证</span>
          <strong>{connectorReadiness.missingSecrets.join(' / ') || '无'}</strong>
        </div>
        <div>
          <span>尝试次数</span>
          <strong>{connectorJob ? `${connectorJob.attempt}/${connectorJob.maxAttempts}` : '0/3'}</strong>
        </div>
        <div>
          <span>下次运行</span>
          <strong>{connectorJob?.nextRunAt ?? '无'}</strong>
        </div>
        <div>
          <span>回执状态</span>
          <strong>{connectorReceipt?.status ?? '等待发送'}</strong>
        </div>
        <div>
          <span>外部项目 ID</span>
          <strong>{connectorReceipt?.externalProjectId ?? '待生成'}</strong>
        </div>
      </div>
      {connectorReceipt?.errorMessage ? <p className="notice-text">{connectorReceipt.errorMessage}</p> : null}
      <div className="handoff-preview">
        {adapterPayload.items.slice(0, 3).map((item) => (
          <article className="handoff-row" key={item.externalKey}>
            <div>
              <strong>{item.title}</strong>
              <span>{item.fields.workstream} · {item.fields.ownerRole}</span>
            </div>
            <Badge>{item.status}</Badge>
          </article>
        ))}
      </div>
      <div className="package-actions">
        <button className="primary-action" disabled={!canQueueJob} onClick={onQueueConnectorJob} type="button">
          {handoffButtonLabel}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
        <button className="secondary-action" disabled={!canRunJob} onClick={onRunConnectorJob} type="button">
          {connectorReadiness.canRunLive ? '运行作业' : connectorReadiness.canRunMock ? '模拟运行' : '配置后运行'}
        </button>
        <button className="ghost-action" disabled={!canSimulateJob} onClick={onFailConnectorJob} type="button">
          模拟失败
        </button>
        <button className="secondary-action" disabled={!canRetryJob} onClick={onRetryConnectorJob} type="button">
          重新排队
        </button>
        <button
          className="secondary-action"
          disabled={connectorJob?.status !== 'succeeded'}
          onClick={onReceiveProjectStatusCallback}
          type="button"
        >
          接收上线回写
        </button>
      </div>
    </section>
  );

  const renderPipelineSidePanel = () => {
    if (!activePanel) {
      return null;
    }

    return (
      <aside className="project-pipeline-side-panel" aria-label="项目交接详情">
        <header className="project-pipeline-side-panel-header">
          <div>
            <span>Details</span>
            <h3>{activePanel === 'workstreams' ? '工作流拆解' : '阶段门'}</h3>
          </div>
          <button aria-label="关闭项目交接详情" className="icon-button" onClick={() => setActivePanel(null)} type="button">
            <X size={15} aria-hidden="true" />
          </button>
        </header>

        {activePanel === 'workstreams' ? (
          <section aria-label="工作流拆解">
            <PanelHeader icon={ListChecks} title="工作流拆解" detail={`${taskCount} 个可追溯任务`} />
            <div className="pipeline-layout">
              {pipeline.workstreams.map((workstream) => (
                <article className="pipeline-workstream" key={workstream.id}>
                  <div className="workstream-heading">
                    <div>
                      <h3>{workstream.name}</h3>
                      <p>{workstream.objective}</p>
                    </div>
                    <Badge tone="accent">{workstream.tasks.length} tasks</Badge>
                  </div>
                  <div className="task-list">
                    {workstream.tasks.map((task) => (
                      <article className="task-card" key={task.id}>
                        <div className="task-card-header">
                          <div>
                            <h4>{task.title}</h4>
                            <span>{task.ownerRole}</span>
                          </div>
                          {task.successMetric ? <Badge tone="positive">{task.successMetric}</Badge> : null}
                        </div>
                        <p>{task.objective}</p>
                        <ul className="criteria-list">
                          {task.acceptanceCriteria.map((criterion) => (
                            <li key={criterion}>{criterion}</li>
                          ))}
                        </ul>
                        <div className="task-meta">
                          <span>假设 {task.linkedAssumptionIds.length}</span>
                          <span>风险 {task.linkedRiskIds.length}</span>
                          <span>知识 {task.linkedKnowledgeIds.length}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {activePanel === 'stage_gates' ? (
          <section aria-label="阶段门">
            <PanelHeader icon={ShieldCheck} title="阶段门" detail={`${pipeline.stageGates.length} 个控制点`} />
            <div className="stage-gate-list">
              {pipeline.stageGates.map((gate) => (
                <article className={`stage-gate-row ${gate.status}`} key={gate.id}>
                  <div>
                    <h3>{gate.name}</h3>
                    <span>{gate.status}</span>
                  </div>
                  <ul>
                    {gate.criteria.map((criterion) => (
                      <li key={criterion}>{criterion}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </aside>
    );
  };

  return (
    <section className={`project-pipeline-layout${activePanel ? ' with-panel' : ''}`}>
      <div className="project-pipeline-main">
        <div className="panel wide">
        <PanelHeader icon={GitBranch} title="项目交接" detail={pipeline.lifecycle} />
        <div className="pipeline-summary">
          <div>
            <span>立项包</span>
            <strong>{pipeline.projectPackageId}</strong>
          </div>
          <div>
            <span>项目状态</span>
            <strong>{projectPackage.status}</strong>
          </div>
          <div>
            <span>工作流</span>
            <strong>{pipeline.workstreams.length}</strong>
          </div>
          <div>
            <span>任务</span>
            <strong>{taskCount}</strong>
          </div>
        </div>
        <p className="body-copy">
          {pipeline.projectTitle} 将被拆成研究定义、方案生产、上线学习三段，并在审批后推送到项目管理系统。
        </p>
        </div>

        <section className="panel wide project-pipeline-actions" aria-label="项目阶段入口">
          <div className="segmented project-pipeline-scene-switcher" role="group" aria-label="项目阶段">
            <button
              className={activeScene === 'overview' ? 'segment active' : 'segment'}
              onClick={() => setActiveScene('overview')}
              type="button"
            >
              项目概览
            </button>
            <button
              className={activeScene === 'activation' ? 'segment active' : 'segment'}
              onClick={() => setActiveScene('activation')}
              type="button"
            >
              生产启动
            </button>
            <button
              className={activeScene === 'handoff' ? 'segment active' : 'segment'}
              onClick={() => setActiveScene('handoff')}
              type="button"
            >
              项目系统交接包
            </button>
          </div>

          <div className="project-pipeline-action-grid" role="group" aria-label="项目运营入口">
            <button
              aria-label="打开工作流拆解"
              className={activePanel === 'workstreams' ? 'project-pipeline-action-card active' : 'project-pipeline-action-card'}
              onClick={() => openPipelinePanel('workstreams')}
              type="button"
            >
              <ListChecks size={16} aria-hidden="true" />
              <strong>工作流拆解</strong>
              <span>{`${pipeline.workstreams.length} 条工作流 · ${taskCount} 个任务`}</span>
            </button>
            <button
              aria-label="打开阶段门"
              className={activePanel === 'stage_gates' ? 'project-pipeline-action-card active' : 'project-pipeline-action-card'}
              onClick={() => openPipelinePanel('stage_gates')}
              type="button"
            >
              <ShieldCheck size={16} aria-hidden="true" />
              <strong>阶段门</strong>
              <span>{`${pipeline.stageGates.length} 个控制点`}</span>
            </button>
          </div>
        </section>

        {activeScene === 'overview'
          ? renderOverviewScene()
          : activeScene === 'activation'
            ? renderActivationScene()
            : renderHandoffScene()}
      </div>

      {renderPipelineSidePanel()}
    </section>
  );
}

export function ProductionWorkOrdersView({
  pipeline,
  statusFilter,
  summary,
  workOrders,
  onStatusFilterChange,
  onTransition,
}: {
  pipeline: ProductionPipeline;
  statusFilter: ProductionWorkOrderStatus | 'all';
  summary: ProductionWorkOrderSummary;
  workOrders: ProductionWorkOrder[];
  onStatusFilterChange: (status: ProductionWorkOrderStatus | 'all') => void;
  onTransition: (workOrderId: string, transition: 'approve' | 'start' | 'complete', actor: string) => void;
}) {
  return (
    <section className="content-grid two-column">
      <div className="panel wide">
        <PanelHeader icon={CheckCircle2} title="AI 执行工单" detail={pipeline.lifecycle} />
        <div className="work-order-summary">
          <div>
            <span>总数</span>
            <strong>{summary.total}</strong>
          </div>
          <div>
            <span>待批准</span>
            <strong>{summary.awaitingHuman}</strong>
          </div>
          <div>
            <span>就绪</span>
            <strong>{summary.ready}</strong>
          </div>
          <div>
            <span>运行中</span>
            <strong>{summary.running}</strong>
          </div>
          <div>
            <span>完成</span>
            <strong>{summary.completed}</strong>
          </div>
          <div>
            <span>阻塞</span>
            <strong>{summary.blocked}</strong>
          </div>
        </div>
        <p className="body-copy">每个工单都绑定原始任务、验收产物、知识/风险/指标追溯，便于 AI 进入执行而不是只停留在计划。</p>
      </div>

      <div className="panel wide">
        <PanelHeader icon={ListChecks} title="工单队列" detail={statusFilter === 'all' ? '全部状态' : statusFilter} />
        <div className="segmented" role="group" aria-label="生产工单状态筛选">
          {productionWorkOrderStatusOptions.map((option) => (
            <button
              className={statusFilter === option.key ? 'segment active' : 'segment'}
              key={option.key}
              onClick={() => onStatusFilterChange(option.key)}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>

        {workOrders.length === 0 && <p className="notice-text">当前筛选下没有工单。</p>}

        <div className="work-order-list">
          {workOrders.map((workOrder) => {
            const canApprove = workOrder.status === 'awaiting_human';
            const canStart = workOrder.status === 'ready';
            const canComplete = workOrder.status === 'running';

            return (
              <article className="work-order-row" key={workOrder.id}>
                <div className="work-order-heading">
                  <div>
                    <h3>{workOrder.title}</h3>
                    <p>{workOrder.workstreamName} · {workOrder.agentRole} · {workOrder.autonomyLevel}</p>
                  </div>
                  <Badge tone={workOrderTone[workOrder.status]}>{workOrder.status}</Badge>
                </div>
                {workOrder.blockedReason && <p className="notice-text">{workOrder.blockedReason}</p>}
                <p className="body-copy">{workOrder.objective}</p>
                <div className="work-order-meta">
                  <span>假设 {workOrder.linkedAssumptionIds.length}</span>
                  <span>风险 {workOrder.linkedRiskIds.length}</span>
                  <span>知识 {workOrder.linkedKnowledgeIds.length}</span>
                  <span>指标 {workOrder.successMetric ?? '无'}</span>
                  <span>人工批准 {workOrder.requiresHumanApproval ? '需要' : '不需要'}</span>
                </div>
                <div className="artifact-list">
                  {workOrder.expectedArtifacts.map((artifact) => (
                    <div className="artifact-row" key={artifact.id}>
                      <span>{artifact.title}</span>
                      <Badge tone={artifact.status === 'accepted' ? 'positive' : 'neutral'}>{artifact.status}</Badge>
                    </div>
                  ))}
                </div>
                <div className="workflow-actions work-order-actions">
                  <button
                    className="secondary-action"
                    disabled={!canApprove}
                    onClick={() => onTransition(workOrder.id, 'approve', 'project-admin')}
                    type="button"
                  >
                    批准执行
                  </button>
                  <button
                    className="secondary-action"
                    disabled={!canStart}
                    onClick={() => onTransition(workOrder.id, 'start', 'ai-worker')}
                    type="button"
                  >
                    启动
                  </button>
                  <button
                    className="primary-action"
                    disabled={!canComplete}
                    onClick={() => onTransition(workOrder.id, 'complete', 'ai-worker')}
                    type="button"
                  >
                    完成
                    <CheckCircle2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
