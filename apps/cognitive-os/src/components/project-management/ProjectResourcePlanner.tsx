import { useState } from 'react';
import type { ProjectResourceCapacityModel } from '../../domain/projectResourceCapacity';

export function ProjectResourcePlanner({ model }: { model: ProjectResourceCapacityModel }) {
  const [selectedConflictKey, setSelectedConflictKey] = useState<string | undefined>();
  const selectedConflict = model.conflicts.find(
    (conflict) => `${conflict.memberId}:${conflict.week}` === selectedConflictKey,
  );

  return (
    <section aria-label="项目资源排期" className="project-resource-planner">
      <div className="project-execution-heading">
        <div>
          <h3>资源排期</h3>
          <p>按成员和周查看资源占用，优先暴露会影响 S 级项目承诺的冲突。</p>
        </div>
        <strong>{model.summary.overloadedMembers} 人过载</strong>
      </div>
      <section aria-label="资源热力图" className="project-resource-heatmap">
        {model.memberRows.map((row) => (
          <article key={row.memberId}>
            <strong>{row.memberName}</strong>
            <div>
              {row.weeks.map((week) => (
                <span className={week.isOverloaded ? 'overloaded' : undefined} key={week.week}>
                  {week.week} · {week.allocationPercent}%
                </span>
              ))}
            </div>
          </article>
        ))}
      </section>
      <section aria-label="资源冲突队列" className="project-resource-conflicts">
        {model.conflicts.length > 0 ? (
          model.conflicts.map((conflict) => (
            <button
              aria-label={`查看资源冲突：${conflict.memberName} ${conflict.week}`}
              key={`${conflict.memberId}:${conflict.week}`}
              onClick={() => setSelectedConflictKey(`${conflict.memberId}:${conflict.week}`)}
              type="button"
            >
              <strong>{conflict.memberName}</strong>
              <span>
                {conflict.week} · 超载 {conflict.overloadPercent}%
              </span>
              <small>{conflict.projectTitles.join('、')}</small>
            </button>
          ))
        ) : (
          <p>当前没有资源过载冲突。</p>
        )}
      </section>
      {selectedConflict ? (
        <aside aria-label="资源冲突详情" className="project-execution-detail">
          <h3>{selectedConflict.memberName}</h3>
          <p>{selectedConflict.recommendedAction}</p>
        </aside>
      ) : null}
    </section>
  );
}
