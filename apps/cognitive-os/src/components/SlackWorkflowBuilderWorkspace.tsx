import { CalendarClock, CheckCircle2, ChevronLeft, Plus, Workflow, X, Zap } from 'lucide-react';
import { useState } from 'react';

const workflowBuilderTriggerOptions = ['来自快捷方式', '按时间表', '当有人使用表情回应', 'Webhook 传入'];

interface SlackWorkflowBuilderWorkspaceProps {
  activeCanvasCount: number;
  activeListCount: number;
  channelName: string;
  onClose?: () => void;
}

export function SlackWorkflowBuilderWorkspace({
  activeCanvasCount,
  activeListCount,
  channelName,
  onClose,
}: SlackWorkflowBuilderWorkspaceProps) {
  const [selectedWorkflowBuilderTrigger, setSelectedWorkflowBuilderTrigger] = useState('来自快捷方式');
  const [workflowBuilderSteps, setWorkflowBuilderSteps] = useState(['筛选频道消息', '写入审批队列']);
  const [workflowBuilderSaveStatus, setWorkflowBuilderSaveStatus] = useState('');

  const handleAddWorkflowBuilderStep = () => {
    setWorkflowBuilderSteps((current) => [
      ...current,
      current.length === 0 ? '选择目标模板' : `步骤 ${current.length + 1}`,
    ]);
  };

  return (
    <main className="slack-workflow-builder-page" aria-label="Slack Workflow Builder 工作区">
      <aside className="slack-workflow-builder-sidebar" aria-label="Workflow Builder 工具">
        <button className="active" type="button">
          <Workflow size={16} aria-hidden="true" />
          工作流程
        </button>
        <button type="button">
          <Zap size={16} aria-hidden="true" />
          触发器
        </button>
        <button type="button">
          <CheckCircle2 size={16} aria-hidden="true" />
          步骤
        </button>
        <button type="button">
          <CalendarClock size={16} aria-hidden="true" />
          计划
        </button>
      </aside>
      <section className="slack-workflow-builder-main" aria-label="工作流程构建器">
        <header className="slack-workflow-builder-topbar">
          <div>
            <button className="ghost-action compact-action" onClick={onClose} type="button">
              <ChevronLeft size={15} aria-hidden="true" />
              返回频道
            </button>
            <span>Workflow Builder</span>
            <h1>工作流程构建器</h1>
            <p>#{channelName} · 可使用 {activeCanvasCount} 个 Canvas 和 {activeListCount} 个 List 作为上下文。</p>
          </div>
          <div className="slack-workflow-builder-actions">
            <button className="ghost-action compact-action" type="button">
              选择事件
            </button>
            <button className="ghost-action compact-action" onClick={handleAddWorkflowBuilderStep} type="button">
              <Plus size={14} aria-hidden="true" />
              增加步骤
            </button>
            <button
              className="primary-action compact"
              onClick={() => setWorkflowBuilderSaveStatus('草稿已保存到此频道')}
              type="button"
            >
              保存工作流程草稿
            </button>
            <button aria-label="关闭 Workflow Builder" className="icon-button" onClick={onClose} type="button">
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="slack-workflow-builder-canvas">
          <section className="slack-workflow-builder-card" aria-label="工作流程触发器">
            <div className="slack-workflow-builder-card-heading">
              <span>触发器</span>
              <h2>选择工作流程开始方式</h2>
            </div>
            <div className="channel-workflow-trigger-grid">
              {workflowBuilderTriggerOptions.map((trigger) => (
                <button
                  className={selectedWorkflowBuilderTrigger === trigger ? 'active' : undefined}
                  key={trigger}
                  onClick={() => setSelectedWorkflowBuilderTrigger(trigger)}
                  type="button"
                >
                  {trigger}
                </button>
              ))}
            </div>
            <p className="channel-tool-draft-status">已选择触发器：{selectedWorkflowBuilderTrigger}</p>
          </section>
          <section className="slack-workflow-builder-card" aria-label="工作流程步骤">
            <div className="slack-workflow-builder-card-heading">
              <span>步骤</span>
              <h2>频道自动化动作</h2>
            </div>
            <ol className="channel-workflow-step-list">
              {workflowBuilderSteps.map((step, index) => (
                <li key={`${step}-${index}`}>
                  <span>{index + 1}</span>
                  <strong>{step}</strong>
                </li>
              ))}
            </ol>
            {workflowBuilderSaveStatus && (
              <p className="channel-tool-draft-status">{workflowBuilderSaveStatus}</p>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}
