import { Pin } from 'lucide-react';

import type { ChannelPinnedItem } from '../domain/types';

export function ChannelPinnedItemsCard({ pinnedItems }: { pinnedItems: ChannelPinnedItem[] }) {
  return (
    <section className="channel-card channel-pinned-card" aria-label="频道置顶">
      <div className="channel-card-header">
        <Pin size={17} aria-hidden="true" />
        <h3>置顶</h3>
        <span>{pinnedItems.length}</span>
      </div>
      {pinnedItems.length === 0 ? (
        <p className="empty-note">暂无置顶消息。</p>
      ) : (
        <div className="channel-pinned-list">
          {pinnedItems.map((item) => (
            <article className="channel-pinned-item" key={item.id}>
              <strong>{item.label}</strong>
              <span>{item.kind}</span>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
