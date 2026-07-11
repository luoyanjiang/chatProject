import type { ProjectManagementAgentQueue } from '../../domain/projectManagementAgentQueue';
import {
  getStageAgentByTask,
  projectManagementAgentTaskLabel,
  stageAgentMonogram,
  stageAgentRoleClass,
} from '../../domain/projectStageAgents';

/**
 * V3 · Agent 编排台：把 PM Agent 任务队列（projectManagementAgentQueue）按优先级列出，
 * 并给每条任务反查到负责它的环节主理 Agent。纯展示——排序、放行前提都取自既有队列数据，
 * 每条都带 🔒 放行前提（expectedHumanConfirmation），不新增 AI 引擎。
 */
export function AgentOrchestrationConsole({ queue }: { queue: ProjectManagementAgentQueue }) {
  return (
    <section aria-label="Agent 编排台" className="agent-orchestration-console">
      <div className="aoc-head">
        <div>
          <h3>Agent 编排台</h3>
          <span>把各环节的 Agent 任务按优先级派给对应角色，队列里盯放行前提。</span>
        </div>
        <div className="aoc-summary">
          <span className="aoc-stat">
            <em>{queue.summary.total}</em> 任务
          </span>
          <span className="aoc-stat ready">
            <em>{queue.summary.ready}</em> 就绪
          </span>
          <span className="aoc-stat blocked">
            <em>{queue.summary.blocked}</em> 阻塞
          </span>
        </div>
      </div>

      {queue.items.length > 0 ? (
        <div aria-label="Agent 任务队列" className="aoc-table" role="table">
          <div className="aoc-row aoc-row-head" role="row">
            <span role="columnheader">优先级</span>
            <span role="columnheader">项目 / 任务</span>
            <span role="columnheader">指派角色</span>
            <span role="columnheader">放行前提</span>
          </div>
          {queue.items.map((item) => {
            const agent = getStageAgentByTask(item.task);
            return (
              <div className="aoc-row" key={item.id} role="row">
                <span role="cell">
                  <span className={`aoc-prio aoc-prio-${item.priority.toLowerCase()}`}>{item.priority}</span>
                </span>
                <span className="aoc-task" role="cell">
                  <strong>{item.projectTitle}</strong>
                  <em>{projectManagementAgentTaskLabel[item.task]}</em>
                </span>
                <span className="aoc-agent" role="cell">
                  {agent ? (
                    <>
                      <span aria-hidden="true" className={`aoc-avatar ${stageAgentRoleClass(agent.primary.id)}`}>
                        {stageAgentMonogram[agent.primary.id] ?? 'AI'}
                      </span>
                      {agent.primary.name}
                    </>
                  ) : (
                    <span className="aoc-agent-none">未指派</span>
                  )}
                </span>
                <span className="aoc-confirm" role="cell">
                  🔒 {item.expectedHumanConfirmation}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="aoc-empty">当前没有待运行的项目管理 Agent 任务。</p>
      )}
    </section>
  );
}
