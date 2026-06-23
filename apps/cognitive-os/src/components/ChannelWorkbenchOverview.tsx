import { FileText, ListChecks, MessageSquareText, Mic, Plus, Workflow } from 'lucide-react';
import type { ChannelWorkbenchModel } from './channelWorkbenchModel';

interface ChannelWorkbenchOverviewProps {
  model: ChannelWorkbenchModel;
  onCreateCanvas: () => void;
  onCreateHuddleNote: () => void;
  onCreateList: () => void;
  onOpenCanvas: (canvasId: string) => void;
  onOpenDiscussion: () => void;
  onOpenList: (listId: string) => void;
  onOpenWorkflow: (workflowDraftId?: string) => void;
}

const runStatusLabels: Record<string, string> = {
  awaiting_user_action: '等待人工操作',
  canceled: '已取消',
  complete: '完成',
  in_progress: '运行中',
  workflow_error: '工作流错误',
};

export function ChannelWorkbenchOverview({
  model,
  onCreateCanvas,
  onCreateHuddleNote,
  onCreateList,
  onOpenCanvas,
  onOpenDiscussion,
  onOpenList,
  onOpenWorkflow,
}: ChannelWorkbenchOverviewProps) {
  return (
    <section aria-label="频道工作台" className="channel-workbench-overview">
      <div className="channel-workbench-header">
        <div>
          <p>SignalHub 工作台</p>
          <h2>从频道上下文继续推进工作</h2>
        </div>
        <button className="secondary-action" onClick={onOpenDiscussion} type="button">
          <MessageSquareText size={15} aria-hidden="true" />
          查看讨论
        </button>
      </div>

      <section aria-label="工作台关注事项" className="channel-workbench-attention">
        {model.attentionItems.length > 0 ? (
          model.attentionItems.map((item) => (
            <button
              className="channel-workbench-attention-item"
              key={item.kind}
              onClick={() => (item.target === 'workflow' ? onOpenWorkflow(undefined) : onOpenDiscussion())}
              type="button"
            >
              <span>{item.label}</span>
              <strong>{item.count}</strong>
              <small>{item.detail}</small>
            </button>
          ))
        ) : (
          <p className="channel-workbench-empty">当前没有需要立即处理的频道事项。</p>
        )}
      </section>

      <section aria-label="工作启动器" className="channel-workbench-starters">
        <button onClick={onCreateCanvas} type="button">
          <FileText size={16} aria-hidden="true" />
          <span>新建文档</span>
        </button>
        <button onClick={onCreateList} type="button">
          <ListChecks size={16} aria-hidden="true" />
          <span>新建 List</span>
        </button>
        <button onClick={() => onOpenWorkflow(undefined)} type="button">
          <Workflow size={16} aria-hidden="true" />
          <span>创建工作流</span>
        </button>
        <button onClick={onCreateHuddleNote} type="button">
          <Mic size={16} aria-hidden="true" />
          <span>记录抱团</span>
        </button>
      </section>

      <div className="channel-workbench-grid">
        <section aria-label="最近文档" className="channel-workbench-panel">
          <header>
            <h3>最近文档</h3>
            <small>{model.recentCanvases.length} 个活跃文档</small>
          </header>
          {model.recentCanvases.map((canvas) => (
            <button
              aria-label={`打开文档：${canvas.title}`}
              className="channel-workbench-object"
              key={canvas.id}
              onClick={() => onOpenCanvas(canvas.id)}
              type="button"
            >
              <strong>{canvas.title}</strong>
              <small>
                {canvas.blockCount} 块 · {canvas.sourceCount} 来源
              </small>
            </button>
          ))}
          {model.recentCanvases.length === 0 && <p className="channel-workbench-empty">还没有频道文档。</p>}
        </section>

        <section aria-label="活跃 Lists" className="channel-workbench-panel">
          <header>
            <h3>活跃 Lists</h3>
            <small>{model.activeLists.length} 个表</small>
          </header>
          {model.activeLists.map((list) => (
            <button
              aria-label={`打开 List：${list.title}`}
              className="channel-workbench-object"
              key={list.id}
              onClick={() => onOpenList(list.id)}
              type="button"
            >
              <strong>{list.title}</strong>
              <small>
                {list.openItemCount}/{list.itemCount} 未完成 · {list.commentCount} 评论 · {list.viewCount} 视图
              </small>
            </button>
          ))}
          {model.activeLists.length === 0 && <p className="channel-workbench-empty">还没有频道 List。</p>}
        </section>

        <section aria-label="工作流状态" className="channel-workbench-panel">
          <header>
            <h3>工作流状态</h3>
            <small>{model.workflowCards.length} 个草稿或已发布流程</small>
          </header>
          {model.workflowCards.map((workflow) => (
            <button
              aria-label={`打开工作流：${workflow.title}`}
              className="channel-workbench-object"
              key={workflow.id}
              onClick={() => onOpenWorkflow(workflow.id)}
              type="button"
            >
              <strong>{workflow.title}</strong>
              <small>
                {workflow.statusLabel} · {workflow.stepCount} 步 · {workflow.sourceCount} 来源
                {workflow.latestRunStatus ? ` · 最近${runStatusLabels[workflow.latestRunStatus]}` : ''}
              </small>
            </button>
          ))}
          {model.workflowCards.length === 0 && (
            <button className="channel-workbench-object create" onClick={() => onOpenWorkflow(undefined)} type="button">
              <Plus size={14} aria-hidden="true" />
              <strong>创建第一个频道工作流</strong>
              <small>从模板或频道讨论开始。</small>
            </button>
          )}
        </section>

        <section aria-label="抱团 follow-up" className="channel-workbench-panel">
          <header>
            <h3>抱团 follow-up</h3>
            <small>{model.huddleFollowUps.length} 个可转化输出</small>
          </header>
          {model.huddleFollowUps.map((huddle) => (
            <article className="channel-workbench-object static" key={huddle.id}>
              <strong>{huddle.title}</strong>
              <small>{huddle.openActionCount} 个决策、任务或建议待转化</small>
            </article>
          ))}
          {model.huddleFollowUps.length === 0 && <p className="channel-workbench-empty">暂无未处理抱团输出。</p>}
        </section>
      </div>
    </section>
  );
}
