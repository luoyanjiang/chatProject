import type {
  ChannelMember,
  ChannelMessageAttachment,
  ChannelMessageAttachmentInput,
} from './types';

export function normalizeChannelMessageAttachments({
  actor,
  attachments,
  messageId,
  now,
}: {
  actor: Pick<ChannelMember, 'id' | 'name'>;
  attachments?: ChannelMessageAttachmentInput[];
  messageId: string;
  now: string;
}): ChannelMessageAttachment[] {
  return (attachments ?? [])
    .map((attachment, index) => {
      const name = attachment.name.trim();
      const mimeType = attachment.mimeType.trim() || 'application/octet-stream';

      if (!name) {
        return undefined;
      }

      return {
        id: attachment.id?.trim() || `${messageId}-attachment-${index + 1}`,
        name,
        mimeType,
        size: Math.max(0, attachment.size),
        kind: attachment.kind ?? (mimeType.startsWith('image/') ? 'image' : 'file'),
        ...(attachment.url?.trim() ? { url: attachment.url.trim() } : {}),
        uploaderId: actor.id,
        uploaderName: actor.name,
        sourceRefs: [`message:${messageId}`],
        createdAt: now,
      };
    })
    .filter((attachment): attachment is ChannelMessageAttachment => Boolean(attachment));
}
