import { useEffect, useRef, useState } from 'react';

import { ProjectAiHintDigest, type ProjectAiHintDigestEntry } from './ProjectAiHintDigest';
import { useProjectAiHints } from './projectAiHintsStore';

/**
 * 「全部 AI 建议」跨频道常驻入口：浮在 ChannelsView 之外（不随切频道重挂），
 * 订阅 store 里工作台发布的聚合建议，复用 ProjectAiHintDigest 的分组 + P0 过滤渲染。
 * 无建议时（尚未进入过项目管理，或当前无问题）自动隐藏，不留噪音。
 * 展开后支持浮层标准手势：Esc / 点击面板外任意处收起。点击某条 → 交给上层导航到项目管理对应环节。
 */
export function ProjectAiHintDigestDock({
  onOpenEntry,
}: {
  onOpenEntry: (entry: ProjectAiHintDigestEntry) => void;
}) {
  const entries = useProjectAiHints();
  const [expanded, setExpanded] = useState(false);
  const [highPriorityOnly, setHighPriorityOnly] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // 展开时挂 Esc / 点外面收起（浮层标准手势）；收起或卸载时清理。
  useEffect(() => {
    if (!expanded) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExpanded(false);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setExpanded(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [expanded]);

  if (entries.length === 0) {
    return null;
  }

  return (
    <div
      className={expanded ? 'project-ai-hint-dock expanded' : 'project-ai-hint-dock collapsed'}
      ref={containerRef}
    >
      <ProjectAiHintDigest
        entries={entries}
        expanded={expanded}
        highPriorityOnly={highPriorityOnly}
        onOpen={(entry) => {
          onOpenEntry(entry);
          setExpanded(false);
        }}
        onToggle={() => setExpanded((open) => !open)}
        onToggleHighPriorityOnly={() => setHighPriorityOnly((only) => !only)}
      />
    </div>
  );
}
