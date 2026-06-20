import { Pin } from 'lucide-react';

import type { ChannelPinnedItem } from '../domain/types';

const channelPinnedItemKindLabel: Record<ChannelPinnedItem['kind'], string> = {
  canvas: '文档',
  decision: '决策',
  discussion: '讨论',
  idea: 'Idea',
  message: '消息',
  package: '交接包',
  review: '复盘',
  thread: '线程',
};

export function ChannelPinnedItemsCard({ pinnedItems }: { pinnedItems: ChannelPinnedItem[] }) {
  return (
    <section className="channel-card channel-pinned-card" aria-label="频道置顶">
      <div className="channel-card-header">
        <Pin size={17} aria-hidden="true" />
        <h3>置顶</h3>
        <span>{pinnedItems.length}</span>
      </div>
      {pinnedItems.length === 0 ? (
        <p className="empty-note">暂无置顶内容。</p>
      ) : (
        <div className="channel-pinned-list">
          {pinnedItems.map((item) => (
            <article className="channel-pinned-item" key={item.id}>
              <strong>{item.label}</strong>
              <span>{channelPinnedItemKindLabel[item.kind]}</span>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
