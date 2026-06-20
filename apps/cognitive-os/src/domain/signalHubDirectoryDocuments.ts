import type { Channel, ChannelCanvas } from './types';

export interface SignalHubDirectoryDocument {
  canvas: ChannelCanvas;
  channel: Channel;
  pathLabel: string;
}

const documentPathLabel = (canvas: ChannelCanvas) =>
  [...(canvas.directoryPath ?? []), canvas.title || '未命名文档'].filter(Boolean).join(' / ');

const matchesQuery = (value: string, query: string) =>
  value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());

export function buildSignalHubDirectoryDocuments({
  canvases,
  channels,
  query = '',
}: {
  canvases: ChannelCanvas[];
  channels: Channel[];
  query?: string;
}): SignalHubDirectoryDocument[] {
  const channelById = new Map(channels.map((channel) => [channel.id, channel]));
  const documents = canvases.flatMap((canvas): SignalHubDirectoryDocument[] => {
    const channel = channelById.get(canvas.channelId);
    if (!channel || channel.status === 'Archived') {
      return [];
    }

    return [{
      canvas,
      channel,
      pathLabel: documentPathLabel(canvas),
    }];
  });
  const normalizedQuery = query.trim();

  return documents
    .filter((document) => {
      if (!normalizedQuery) {
        return true;
      }

      return matchesQuery(
        `${document.canvas.title} ${document.channel.name} ${document.pathLabel} ${document.canvas.purpose}`,
        normalizedQuery,
      );
    })
    .sort((left, right) => {
      const channelOrder = left.channel.name.localeCompare(right.channel.name, 'zh-Hans-CN');
      return channelOrder || left.pathLabel.localeCompare(right.pathLabel, 'zh-Hans-CN');
    });
}
