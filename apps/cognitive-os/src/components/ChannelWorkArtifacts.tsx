import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent as ReactClipboardEvent,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createPortal, flushSync } from 'react-dom';
import {
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowDownFromLine,
  ArrowUpDown,
  ArrowUpFromLine,
  Bold,
  Bot,
  ChartNoAxesCombined,
  ChevronDown,
  Cog,
  Clipboard,
  Columns3,
  Copy,
  FileText,
  Gauge,
  Grid2x2X,
  GripVertical,
  History,
  Image as ImageIcon,
  Italic,
  List,
  ListFilter,
  Maximize2,
  MessageSquareText,
  MoreVertical,
  PaintBucket,
  Paperclip,
  PanelLeft,
  PanelTop,
  Plus,
  RotateCcw,
  Rows3,
  Search,
  Send,
  Scissors,
  Strikethrough,
  Table2,
  TableCellsMerge,
  TableCellsSplit,
  TableColumnsSplit,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  CognitiveOsBackendCommandApi,
  CognitiveOsBackendDocumentAgentDraftRequest,
} from '../domain/backendApi';
import type {
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelCanvasBlockKind,
  ChannelList,
  ChannelListItem,
  ChannelWorkspace,
  ManagedAgentDefinition,
} from '../domain/types';
import { Badge } from './commonUi';
import {
  channelCanvasRoleAgentKeys,
  channelCanvasRoleAgentProfiles,
  createUiTemporalIdPart,
  formatChannelDocumentTitle,
  normalizeChannelDocumentTitle,
  type ChannelCanvasRoleAgentKey,
} from './channelWorkArtifactModel';

export type ChannelListItemPatch = Partial<Pick<ChannelListItem, 'status' | 'title'>> & {
  fieldValues?: ChannelListItem['fieldValues'];
};
export type ChannelListPatch = Partial<Pick<ChannelList, 'fields' | 'title'>>;
export type ChannelListCreateOptions = {
  preserveActiveTab?: boolean;
};
type ChannelListFieldType = ChannelList['fields'][number]['type'];
type ChannelListViewFilter = 'all' | 'done' | 'open';
type ChannelListSortDirection = 'asc' | 'desc';
type ChannelListSortState = {
  direction: ChannelListSortDirection;
  fieldId: string;
};
export type ChannelCanvasPatch = Partial<Pick<ChannelCanvas, 'sourceRefs' | 'title'>>;
export type ChannelCanvasBlockPatch = Partial<Pick<ChannelCanvasBlock, 'body' | 'kind' | 'order' | 'title'>>;

const channelCanvasPurposeLabel: Record<ChannelCanvas['purpose'], string> = {
  custom: '自定义文档',
  idea_validation: 'Idea 验证',
  opportunity_discovery: '机会发现',
  post_launch_review: '复盘学习',
  project_handoff: '立项交接',
};

type ChannelCanvasSlashCommandOption = {
  kind: ChannelCanvasBlock['kind'];
  label: string;
  hint: string;
  defaultBody?: string;
  defaultTitle?: string;
  iconLabel?: string;
  opensAgentPicker?: boolean;
  roleAgentKey?: ChannelCanvasRoleAgentKey;
};

type ChannelCanvasRichTextAction = 'bold' | 'bullet' | 'italic' | 'strike';

type ChannelCanvasSlashCommandContext = {
  blocks: ChannelCanvasBlock[];
  canvas: ChannelCanvas;
};

type ChannelCanvasAgentChatMessage = {
  id: string;
  roleKey?: ChannelCanvasRoleAgentKey;
  role: 'agent' | 'user';
  speakerLabel?: string;
  text: string;
};

type ChannelCanvasAgentChatState = {
  isAgentPickerOpen?: boolean;
  isUserPickerOpen?: boolean;
  message?: string;
  messages: ChannelCanvasAgentChatMessage[];
  participantMemberIds: string[];
  participantRoleKeys: ChannelCanvasRoleAgentKey[];
  prompt: string;
  roleKey: ChannelCanvasRoleAgentKey;
  status: 'error' | 'fallback' | 'generated' | 'generating' | 'idle';
};

type ChannelCanvasDocumentDiscussionMessage = {
  actionProposals?: ChannelCanvasDocumentDiscussionActionProposal[];
  authorLabel: string;
  authorType: 'agent' | 'user';
  bodyToAppend?: string;
  id: string;
  isAppendedToDocument?: boolean;
  titleToAppend?: string;
  text: string;
};

type ChannelCanvasDocumentDiscussionActionKind =
  | 'create_list_item'
  | 'handoff_deliveryhub'
  | 'propose_opportunity'
  | 'query_ontocore';

type ChannelCanvasDocumentDiscussionActionStatus = 'confirmed' | 'done' | 'pending';

type ChannelCanvasDocumentDiscussionActionProposal = {
  confirmationRequired?: boolean;
  description: string;
  id: string;
  kind: ChannelCanvasDocumentDiscussionActionKind;
  label: string;
  resultLabel?: string;
  status?: ChannelCanvasDocumentDiscussionActionStatus;
  targetSystem: 'DeliveryHub' | 'OntoCore' | 'SignalHub';
};

type ChannelCanvasDocumentDiscussionActionCandidate = {
  actionId: string;
  messageId: string;
};

type ChannelCanvasDocumentDiscussionParticipants = {
  managedAgentIds: string[];
  memberIds: string[];
  roleKeys: ChannelCanvasRoleAgentKey[];
};

type ChannelCanvasBlockClipboard = {
  blocks: ChannelCanvasBlock[];
  operation: 'copy' | 'cut';
};

type ChannelCanvasBlockDragSelectionScope = 'document' | 'maximized';

type ChannelCanvasBlockLineSelectionSegment = {
  blockId: string;
  height: number;
  left: number;
  top: number;
  width: number;
};

type ChannelCanvasBlockDragSelection = {
  currentX: number;
  currentY: number;
  lineSegments: ChannelCanvasBlockLineSelectionSegment[];
  scope: ChannelCanvasBlockDragSelectionScope;
  startX: number;
  startY: number;
};

type ChannelCanvasComment = {
  anchorText?: string;
  blockId?: string;
  createdAt: string;
  id: string;
  scope: 'annotation' | 'document';
  text: string;
};

type ChannelCanvasVersionBlockSnapshot = Pick<ChannelCanvasBlock, 'body' | 'kind' | 'order' | 'title'>;

type ChannelCanvasVersionSnapshot = {
  blocks: ChannelCanvasVersionBlockSnapshot[];
  createdAt: string;
  id: string;
  label: string;
  title: string;
};

const CHANNEL_CANVAS_BLOCK_DRAG_SELECT_THRESHOLD_PX = 8;

type ChannelCanvasVersionDiffTone = 'added' | 'deleted' | 'modified' | 'unchanged';

type ChannelCanvasVersionDiffPart = {
  text: string;
  tone: ChannelCanvasVersionDiffTone;
};

type ChannelCanvasVersionCompareBlock = {
  bodyParts: ChannelCanvasVersionDiffPart[];
  key: string;
  title: string;
};

type ChannelCanvasExportFormat = 'image' | 'pdf' | 'word';

const channelCanvasCommentRefPrefix = 'canvas-comment:';
const channelCanvasDocumentDiscussionRefPrefix = 'canvas-discussion-message:';
const channelCanvasDocumentDiscussionParticipantsRefPrefix = 'canvas-discussion-participants:';
const channelCanvasVersionRefPrefix = 'canvas-version:';
const channelCanvasVersionBlockKinds = new Set<ChannelCanvasBlockKind>([
  'note',
  'image',
  'attachment',
  'evidence',
  'assumption',
  'decision',
  'experiment',
  'list_ref',
  'package_ref',
]);

const channelCanvasTextColorOptions = [
  { color: '#0f172a', label: '黑色' },
  { color: '#0f766e', label: '绿色' },
  { color: '#2563eb', label: '蓝色' },
  { color: '#b45309', label: '橙色' },
  { color: '#be123c', label: '红色' },
  { color: '#7c3aed', label: '紫色' },
];

const escapeChannelCanvasRichText = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

type ChannelCanvasMediaPayload = {
  dataUrl: string;
  displayHeight?: number;
  displayWidth?: number;
  mimeType: string;
  name: string;
  size: number;
};

const channelCanvasMediaFallbackDataUrl = (file: { mimeType?: string; name?: string; type?: string }) =>
  `data:${file.type || file.mimeType || 'application/octet-stream'};name=${encodeURIComponent(file.name || 'file')};base64,`;

const directChannelCanvasImageInputId = 'channel-canvas-direct-image-input';
const directChannelCanvasAttachmentInputId = 'channel-canvas-direct-attachment-input';

const parseChannelCanvasMediaPayload = (body: string): ChannelCanvasMediaPayload | undefined => {
  try {
    const parsed = JSON.parse(body) as Partial<ChannelCanvasMediaPayload>;
    if (typeof parsed.name !== 'string' || !parsed.name.trim()) {
      return undefined;
    }

    return {
      dataUrl: typeof parsed.dataUrl === 'string' ? parsed.dataUrl : '',
      displayHeight:
        typeof parsed.displayHeight === 'number' && Number.isFinite(parsed.displayHeight)
          ? parsed.displayHeight
          : undefined,
      displayWidth:
        typeof parsed.displayWidth === 'number' && Number.isFinite(parsed.displayWidth)
          ? parsed.displayWidth
          : undefined,
      mimeType: typeof parsed.mimeType === 'string' && parsed.mimeType ? parsed.mimeType : 'application/octet-stream',
      name: parsed.name,
      size: typeof parsed.size === 'number' && Number.isFinite(parsed.size) ? parsed.size : 0,
    };
  } catch {
    return undefined;
  }
};

const serializeChannelCanvasMediaPayload = (payload: ChannelCanvasMediaPayload) => JSON.stringify(payload);

const formatChannelCanvasFileSize = (size: number) => {
  if (!Number.isFinite(size) || size <= 0) {
    return '大小未知';
  }

  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / 1024 / 1024).toFixed(1)} MB`;
};

const defaultChannelCanvasImageDisplayWidth = 640;
const defaultChannelCanvasImageDisplayHeight = 360;
const minChannelCanvasImageDisplayWidth = 180;
const minChannelCanvasImageDisplayHeight = 120;
const maxChannelCanvasImageDisplayWidth = 2400;
const maxChannelCanvasImageDisplayHeight = 900;

const clampChannelCanvasImageDisplayWidth = (width: number) =>
  Math.min(maxChannelCanvasImageDisplayWidth, Math.max(minChannelCanvasImageDisplayWidth, Math.round(width)));

const clampChannelCanvasImageDisplayHeight = (height: number) =>
  Math.min(maxChannelCanvasImageDisplayHeight, Math.max(minChannelCanvasImageDisplayHeight, Math.round(height)));

const readChannelCanvasFileAsDataUrl = (file: File) =>
  new Promise<string>((resolve) => {
    if (typeof FileReader === 'undefined') {
      resolve(channelCanvasMediaFallbackDataUrl(file));
      return;
    }

    const reader = new FileReader();
    reader.addEventListener('load', () => {
      resolve(typeof reader.result === 'string' ? reader.result : channelCanvasMediaFallbackDataUrl(file));
    });
    reader.addEventListener('error', () => {
      resolve(channelCanvasMediaFallbackDataUrl(file));
    });
    reader.readAsDataURL(file);
  });

const createChannelCanvasMediaPayloadFromFile = async (file: File): Promise<ChannelCanvasMediaPayload> => ({
  dataUrl: await readChannelCanvasFileAsDataUrl(file),
  mimeType: file.type || 'application/octet-stream',
  name: file.name || '未命名文件',
  size: file.size,
});

const getChannelCanvasPastedImageFiles = (clipboardData: DataTransfer | null | undefined) => {
  if (!clipboardData) {
    return [];
  }

  const filesFromItems = Array.from(clipboardData.items ?? [])
    .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
    .map((item) => item.getAsFile())
    .filter((file): file is File => Boolean(file));

  if (filesFromItems.length > 0) {
    return filesFromItems;
  }

  return Array.from(clipboardData.files ?? []).filter((file) => file.type.startsWith('image/'));
};

const getChannelCanvasMediaExportText = (block: ChannelCanvasBlock) => {
  const payload = parseChannelCanvasMediaPayload(block.body);
  if (!payload) {
    return block.kind === 'image' ? '图片未选择' : '附件未选择';
  }

  const kindLabel = block.kind === 'image' ? '图片' : '附件';
  return `${kindLabel}：${payload.name} (${payload.mimeType}, ${formatChannelCanvasFileSize(payload.size)})`;
};

const sanitizeChannelCanvasRichTextHtml = (html: string) => {
  if (typeof document === 'undefined') {
    return escapeChannelCanvasRichText(html);
  }

  const allowedTags = new Set(['B', 'BR', 'DIV', 'EM', 'FONT', 'I', 'LI', 'MARK', 'OL', 'P', 'S', 'SPAN', 'STRIKE', 'STRONG', 'U', 'UL']);
  const container = document.createElement('div');
  container.innerHTML = html;
  container.querySelectorAll('script, style').forEach((node) => node.remove());
  Array.from(container.querySelectorAll('*')).forEach((element) => {
    if (!allowedTags.has(element.tagName)) {
      const textNode = document.createTextNode(element.textContent ?? '');
      element.replaceWith(textNode);
      return;
    }

    Array.from(element.attributes).forEach((attribute) => {
      const attributeName = attribute.name.toLowerCase();
      const isAllowedStyle =
        attributeName === 'style' &&
        element instanceof HTMLElement &&
        /(^|;)\s*color\s*:\s*(#[0-9a-fA-F]{3,6}|rgb\([^)]+\))\s*;?\s*$/.test(element.getAttribute('style') ?? '');
      const isAllowedColor = attributeName === 'color' && element.tagName === 'FONT';
      const isAllowedCommentId = attributeName === 'data-comment-id' && element.tagName === 'MARK';
      const isAllowedClass =
        attributeName === 'class' &&
        element.tagName === 'MARK' &&
        (element.getAttribute('class') ?? '').split(/\s+/).every((className) => className === 'slack-canvas-annotation-mark');

      if (!isAllowedStyle && !isAllowedColor && !isAllowedCommentId && !isAllowedClass) {
        element.removeAttribute(attribute.name);
      }
    });
  });

  return container.innerHTML;
};

const normalizeLegacyChannelCanvasTextLine = (line: string) => line.replace(/^-\s*\[[ xX]\]\s*/, '');

const formatChannelCanvasRichTextBody = (body: string) => {
  const normalizedBody = body.trim();
  if (!normalizedBody) {
    return '';
  }

  if (/<\/?[a-z][\s\S]*>/i.test(normalizedBody)) {
    return sanitizeChannelCanvasRichTextHtml(normalizedBody);
  }

  const lines = body.split('\n');
  const bulletLines = lines.filter((line) => /^-\s+(?!\[[ xX]\])/.test(line.trim()));
  if (bulletLines.length === lines.length && bulletLines.length > 0) {
    return `<ul>${lines
      .map((line) => `<li>${escapeChannelCanvasRichText(line.trim().replace(/^-\s+/, ''))}</li>`)
      .join('')}</ul>`;
  }

  return sanitizeChannelCanvasRichTextHtml(
    lines
      .map((line) => escapeChannelCanvasRichText(normalizeLegacyChannelCanvasTextLine(line)))
      .join('<br>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/_([^_]+)_/g, '<em>$1</em>'),
  );
};

const serializeChannelCanvasCommentRef = (comment: ChannelCanvasComment) =>
  `${channelCanvasCommentRefPrefix}${encodeURIComponent(JSON.stringify(comment))}`;

const parseChannelCanvasCommentRef = (ref: string): ChannelCanvasComment | undefined => {
  if (!ref.startsWith(channelCanvasCommentRefPrefix)) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(decodeURIComponent(ref.slice(channelCanvasCommentRefPrefix.length))) as Partial<ChannelCanvasComment>;
    if (!parsed.id || !parsed.text || !parsed.scope || !parsed.createdAt) {
      return undefined;
    }

    return {
      anchorText: parsed.anchorText,
      blockId: parsed.blockId,
      createdAt: parsed.createdAt,
      id: parsed.id,
      scope: parsed.scope === 'annotation' ? 'annotation' : 'document',
      text: parsed.text,
    };
  } catch {
    return undefined;
  }
};

const getChannelCanvasComments = (sourceRefs: string[]) =>
  sourceRefs.map(parseChannelCanvasCommentRef).filter((comment): comment is ChannelCanvasComment => Boolean(comment));

const serializeChannelCanvasVersionRef = (version: ChannelCanvasVersionSnapshot) =>
  `${channelCanvasVersionRefPrefix}${encodeURIComponent(JSON.stringify(version))}`;

const normalizeChannelCanvasVersionBlockKind = (kind: unknown): ChannelCanvasBlockKind =>
  typeof kind === 'string' && channelCanvasVersionBlockKinds.has(kind as ChannelCanvasBlockKind)
    ? (kind as ChannelCanvasBlockKind)
    : 'note';

const parseChannelCanvasVersionRef = (ref: string): ChannelCanvasVersionSnapshot | undefined => {
  if (!ref.startsWith(channelCanvasVersionRefPrefix)) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(decodeURIComponent(ref.slice(channelCanvasVersionRefPrefix.length))) as Partial<ChannelCanvasVersionSnapshot>;
    if (!parsed.id || !parsed.label || !parsed.createdAt || !Array.isArray(parsed.blocks)) {
      return undefined;
    }

    const parsedBlocks = parsed.blocks as unknown[];

    return {
      blocks: parsedBlocks
        .filter(
          (block): block is Partial<ChannelCanvasVersionBlockSnapshot> =>
            typeof block === 'object' && block !== null,
        )
        .map((block, index) => ({
          body: typeof block.body === 'string' ? block.body : '',
          kind: normalizeChannelCanvasVersionBlockKind(block.kind),
          order: typeof block.order === 'number' ? block.order : index + 1,
          title: typeof block.title === 'string' ? block.title : '',
        })),
      createdAt: parsed.createdAt,
      id: parsed.id,
      label: parsed.label,
      title: typeof parsed.title === 'string' ? parsed.title : '未命名文档',
    };
  } catch {
    return undefined;
  }
};

const getChannelCanvasVersions = (sourceRefs: string[]) =>
  sourceRefs
    .map(parseChannelCanvasVersionRef)
    .filter((version): version is ChannelCanvasVersionSnapshot => Boolean(version))
    .sort((first, second) => first.createdAt.localeCompare(second.createdAt));

const formatChannelCanvasVersionTime = (createdAt: string) => {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) {
    return createdAt;
  }

  return `${date.toLocaleDateString('zh-CN')} ${date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};

const serializeChannelCanvasDocumentDiscussionMessageRef = (message: ChannelCanvasDocumentDiscussionMessage) =>
  `${channelCanvasDocumentDiscussionRefPrefix}${encodeURIComponent(JSON.stringify(message))}`;

const parseChannelCanvasDocumentDiscussionMessageRef = (ref: string): ChannelCanvasDocumentDiscussionMessage | undefined => {
  if (!ref.startsWith(channelCanvasDocumentDiscussionRefPrefix)) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(
      decodeURIComponent(ref.slice(channelCanvasDocumentDiscussionRefPrefix.length)),
    ) as Partial<ChannelCanvasDocumentDiscussionMessage>;
    if (!parsed.id || !parsed.authorLabel || !parsed.authorType || !parsed.text) {
      return undefined;
    }

	    return {
	      actionProposals: Array.isArray(parsed.actionProposals)
	        ? parsed.actionProposals
	            .map((action) => parseChannelCanvasDocumentDiscussionActionProposal(action))
	            .filter((action): action is ChannelCanvasDocumentDiscussionActionProposal => Boolean(action))
	        : undefined,
	      authorLabel: parsed.authorLabel,
	      authorType: parsed.authorType === 'user' ? 'user' : 'agent',
	      bodyToAppend: parsed.bodyToAppend,
	      id: parsed.id,
	      isAppendedToDocument: Boolean(parsed.isAppendedToDocument),
      text: parsed.text,
      titleToAppend: parsed.titleToAppend,
    };
  } catch {
    return undefined;
	  }
	};

const parseChannelCanvasDocumentDiscussionActionProposal = (
  value: unknown,
): ChannelCanvasDocumentDiscussionActionProposal | undefined => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const parsed = value as Partial<ChannelCanvasDocumentDiscussionActionProposal>;
  if (!parsed.id || !parsed.kind || !parsed.label || !parsed.description || !parsed.targetSystem) {
    return undefined;
  }

  if (
    !['create_list_item', 'handoff_deliveryhub', 'propose_opportunity', 'query_ontocore'].includes(parsed.kind) ||
    !['DeliveryHub', 'OntoCore', 'SignalHub'].includes(parsed.targetSystem)
  ) {
    return undefined;
  }

  return {
    confirmationRequired: Boolean(parsed.confirmationRequired),
    description: parsed.description,
    id: parsed.id,
    kind: parsed.kind,
    label: parsed.label,
    resultLabel: parsed.resultLabel,
    status: parsed.status === 'confirmed' || parsed.status === 'done' ? parsed.status : 'pending',
    targetSystem: parsed.targetSystem,
  };
};

const getChannelCanvasDocumentDiscussionMessages = (sourceRefs: string[]) =>
  sourceRefs
    .map(parseChannelCanvasDocumentDiscussionMessageRef)
    .filter((message): message is ChannelCanvasDocumentDiscussionMessage => Boolean(message));

const createChannelCanvasDocumentDiscussionActionProposals = (
  authorLabel: string,
): ChannelCanvasDocumentDiscussionActionProposal[] => [
  {
    description: `把 ${authorLabel} 的建议转成当前频道 List 里的后续动作。`,
    id: 'action-create-list-item',
    kind: 'create_list_item',
    label: '创建 List item',
    status: 'pending',
    targetSystem: 'SignalHub',
  },
  {
    description: `把 ${authorLabel} 的判断记录为机会提案，等待人工进入机会流程。`,
    id: 'action-propose-opportunity',
    kind: 'propose_opportunity',
    label: '提出机会',
    status: 'pending',
    targetSystem: 'SignalHub',
  },
  {
    confirmationRequired: true,
    description: `请求 OntoCore 基于当前文档上下文补充本体、决策和治理线索。`,
    id: 'action-query-ontocore',
    kind: 'query_ontocore',
    label: '请求 OntoCore 查询',
    status: 'pending',
    targetSystem: 'OntoCore',
  },
  {
    confirmationRequired: true,
    description: `生成 DeliveryHub 交接意图，等待执行系统确认接收。`,
    id: 'action-handoff-deliveryhub',
    kind: 'handoff_deliveryhub',
    label: '交接 DeliveryHub',
    status: 'pending',
    targetSystem: 'DeliveryHub',
  },
];

const createEmptyChannelCanvasDocumentDiscussionParticipants = (): ChannelCanvasDocumentDiscussionParticipants => ({
  managedAgentIds: [],
  memberIds: [],
  roleKeys: [],
});

const serializeChannelCanvasDocumentDiscussionParticipantsRef = (
  participants: ChannelCanvasDocumentDiscussionParticipants,
) => `${channelCanvasDocumentDiscussionParticipantsRefPrefix}${encodeURIComponent(JSON.stringify(participants))}`;

const parseChannelCanvasDocumentDiscussionParticipantsRef = (
  ref: string,
): ChannelCanvasDocumentDiscussionParticipants | undefined => {
  if (!ref.startsWith(channelCanvasDocumentDiscussionParticipantsRefPrefix)) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(
      decodeURIComponent(ref.slice(channelCanvasDocumentDiscussionParticipantsRefPrefix.length)),
    ) as Partial<ChannelCanvasDocumentDiscussionParticipants>;

    return {
      managedAgentIds: Array.isArray(parsed.managedAgentIds)
        ? parsed.managedAgentIds.filter((agentId): agentId is string => typeof agentId === 'string')
        : [],
      memberIds: Array.isArray(parsed.memberIds)
        ? parsed.memberIds.filter((memberId): memberId is string => typeof memberId === 'string')
        : [],
      roleKeys: Array.isArray(parsed.roleKeys)
        ? parsed.roleKeys.filter(
            (roleKey): roleKey is ChannelCanvasRoleAgentKey =>
              typeof roleKey === 'string' && roleKey in channelCanvasRoleAgentProfiles,
          )
        : [],
    };
  } catch {
    return undefined;
  }
};

const getChannelCanvasDocumentDiscussionParticipants = (sourceRefs: string[]) =>
  sourceRefs
    .map(parseChannelCanvasDocumentDiscussionParticipantsRef)
    .find((participants): participants is ChannelCanvasDocumentDiscussionParticipants => Boolean(participants)) ??
  createEmptyChannelCanvasDocumentDiscussionParticipants();

const getVisibleChannelCanvasSourceRefs = (sourceRefs: string[]) =>
  sourceRefs.filter(
    (ref) =>
      !ref.startsWith(channelCanvasCommentRefPrefix) &&
      !ref.startsWith(channelCanvasDocumentDiscussionRefPrefix) &&
      !ref.startsWith(channelCanvasDocumentDiscussionParticipantsRefPrefix) &&
      !ref.startsWith(channelCanvasVersionRefPrefix),
  );

const createChannelCanvasRoleAgentActionBody = (
  roleKey: ChannelCanvasRoleAgentKey,
  userPrompt: string,
  { blocks, canvas }: ChannelCanvasSlashCommandContext,
) => {
  const profile = channelCanvasRoleAgentProfiles[roleKey];
  const canvasTitle = formatChannelDocumentTitle(canvas.title);
  const contextSummary = blocks
    .slice(0, 4)
    .map((block) => `${formatChannelDocumentTitle(block.title, '无标题块')}：${stripChannelCanvasHtmlToText(block.body).slice(0, 48)}`)
    .filter((line) => !line.endsWith('：'))
    .join('；');

  return sanitizeChannelCanvasRichTextHtml(
    [
      `<p>从${profile.label.replace(' Agent', '')}视角，我会围绕《${escapeChannelCanvasRichText(canvasTitle)}》${profile.focus}。</p>`,
      `<p><strong>你的指令：</strong>${escapeChannelCanvasRichText(userPrompt.trim() || profile.prompt)}</p>`,
      '<ul>',
      `<li>待补充：${profile.focus}。</li>`,
      `<li>建议动作：${profile.prompt}</li>`,
      `<li>当前上下文：${escapeChannelCanvasRichText(contextSummary || '暂无可引用内容，请先补充核心段落。')}</li>`,
      '</ul>',
    ].join(''),
  );
};

const createChannelCanvasManagedAgentActionBody = (
  agent: ManagedAgentDefinition,
  userPrompt: string,
  { blocks, canvas }: ChannelCanvasSlashCommandContext,
) => {
  const canvasTitle = formatChannelDocumentTitle(canvas.title);
  const contextSummary = blocks
    .slice(0, 4)
    .map((block) => `${formatChannelDocumentTitle(block.title, '无标题块')}：${stripChannelCanvasHtmlToText(block.body).slice(0, 48)}`)
    .filter((line) => !line.endsWith('：'))
    .join('；');

  return sanitizeChannelCanvasRichTextHtml(
    [
      `<p>从${escapeChannelCanvasRichText(agent.name)}视角，我会围绕《${escapeChannelCanvasRichText(canvasTitle)}》${escapeChannelCanvasRichText(agent.responsibility)}。</p>`,
      `<p><strong>你的指令：</strong>${escapeChannelCanvasRichText(userPrompt.trim())}</p>`,
      '<ul>',
      `<li>职责范围：${escapeChannelCanvasRichText(agent.responsibility)}</li>`,
      `<li>可用范围：${escapeChannelCanvasRichText(agent.scope)}</li>`,
      `<li>当前上下文：${escapeChannelCanvasRichText(contextSummary || '暂无可引用内容，请先补充核心段落。')}</li>`,
      '</ul>',
    ].join(''),
  );
};

const stripChannelCanvasHtmlToText = (value: string) => {
  if (!value.trim()) {
    return '';
  }

  if (typeof document === 'undefined') {
    return value.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
  }

  const container = document.createElement('div');
  container.innerHTML = formatChannelCanvasRichTextBody(value);
  return container.textContent ?? '';
};

const tokenizeChannelCanvasVersionDiffText = (value: string) =>
  value.match(/[\u3400-\u9fff]+|[A-Za-z0-9_]+|\s+|[^\sA-Za-z0-9_\u3400-\u9fff]+/g) ?? [];

const appendChannelCanvasVersionDiffPart = (
  parts: ChannelCanvasVersionDiffPart[],
  tone: ChannelCanvasVersionDiffTone,
  text: string,
) => {
  if (!text) {
    return;
  }

  const lastPart = parts.at(-1);
  if (lastPart?.tone === tone) {
    lastPart.text += text;
    return;
  }

  parts.push({ text, tone });
};

const createChannelCanvasVersionBodyDiffParts = (
  lowVersionText: string,
  highVersionText: string,
): { highParts: ChannelCanvasVersionDiffPart[]; lowParts: ChannelCanvasVersionDiffPart[] } => {
  const lowTokens = tokenizeChannelCanvasVersionDiffText(lowVersionText);
  const highTokens = tokenizeChannelCanvasVersionDiffText(highVersionText);
  const lcs = Array.from({ length: lowTokens.length + 1 }, () => Array<number>(highTokens.length + 1).fill(0));

  for (let lowIndex = lowTokens.length - 1; lowIndex >= 0; lowIndex -= 1) {
    for (let highIndex = highTokens.length - 1; highIndex >= 0; highIndex -= 1) {
      lcs[lowIndex][highIndex] =
        lowTokens[lowIndex] === highTokens[highIndex]
          ? lcs[lowIndex + 1][highIndex + 1] + 1
          : Math.max(lcs[lowIndex + 1][highIndex], lcs[lowIndex][highIndex + 1]);
    }
  }

  const operations: Array<{ text: string; type: 'add' | 'delete' | 'equal' }> = [];
  const appendOperation = (type: 'add' | 'delete' | 'equal', text: string) => {
    const lastOperation = operations.at(-1);
    if (lastOperation?.type === type) {
      lastOperation.text += text;
      return;
    }
    operations.push({ text, type });
  };

  let lowIndex = 0;
  let highIndex = 0;
  while (lowIndex < lowTokens.length || highIndex < highTokens.length) {
    if (lowIndex < lowTokens.length && highIndex < highTokens.length && lowTokens[lowIndex] === highTokens[highIndex]) {
      appendOperation('equal', lowTokens[lowIndex]);
      lowIndex += 1;
      highIndex += 1;
      continue;
    }

    if (highIndex >= highTokens.length || (lowIndex < lowTokens.length && lcs[lowIndex + 1][highIndex] >= lcs[lowIndex][highIndex + 1])) {
      appendOperation('delete', lowTokens[lowIndex]);
      lowIndex += 1;
      continue;
    }

    appendOperation('add', highTokens[highIndex]);
    highIndex += 1;
  }

  const lowParts: ChannelCanvasVersionDiffPart[] = [];
  const highParts: ChannelCanvasVersionDiffPart[] = [];
  const appendReplacementParts = (deletedText: string, addedText: string) => {
    const deletedTokens = tokenizeChannelCanvasVersionDiffText(deletedText);
    const addedTokens = tokenizeChannelCanvasVersionDiffText(addedText);
    const pairedTokenCount = Math.min(deletedTokens.length, addedTokens.length);
    const deletedReplacement = deletedTokens.slice(0, pairedTokenCount).join('');
    const addedReplacement = addedTokens.slice(0, pairedTokenCount).join('');
    const deletedRemainder = deletedTokens.slice(pairedTokenCount).join('');
    const addedRemainder = addedTokens.slice(pairedTokenCount).join('');

    appendChannelCanvasVersionDiffPart(lowParts, 'modified', deletedReplacement);
    appendChannelCanvasVersionDiffPart(highParts, 'modified', addedReplacement);
    appendChannelCanvasVersionDiffPart(lowParts, 'deleted', deletedRemainder);
    appendChannelCanvasVersionDiffPart(highParts, 'added', addedRemainder);
  };

  for (let operationIndex = 0; operationIndex < operations.length; operationIndex += 1) {
    const operation = operations[operationIndex];
    const nextOperation = operations[operationIndex + 1];
    if (operation.type === 'equal') {
      appendChannelCanvasVersionDiffPart(lowParts, 'unchanged', operation.text);
      appendChannelCanvasVersionDiffPart(highParts, 'unchanged', operation.text);
      continue;
    }

    if (operation.type === 'delete' && nextOperation?.type === 'add') {
      appendReplacementParts(operation.text, nextOperation.text);
      operationIndex += 1;
      continue;
    }

    if (operation.type === 'add' && nextOperation?.type === 'delete') {
      appendReplacementParts(nextOperation.text, operation.text);
      operationIndex += 1;
      continue;
    }

    if (operation.type === 'delete') {
      appendChannelCanvasVersionDiffPart(lowParts, 'deleted', operation.text);
      continue;
    }

    appendChannelCanvasVersionDiffPart(highParts, 'added', operation.text);
  }

  return { highParts, lowParts };
};

const getChannelCanvasVersionCompareBlocks = (
  version: ChannelCanvasVersionSnapshot,
  otherVersion: ChannelCanvasVersionSnapshot,
  highVersionId: string,
) => {
  const isVersionHigh = version.id === highVersionId;
  const lowBlocks = isVersionHigh ? otherVersion.blocks : version.blocks;
  const highBlocks = isVersionHigh ? version.blocks : otherVersion.blocks;
  const maxBlockCount = Math.max(lowBlocks.length, highBlocks.length);
  const compareBlocks: ChannelCanvasVersionCompareBlock[] = [];

  for (let blockIndex = 0; blockIndex < maxBlockCount; blockIndex += 1) {
    const lowBlock = lowBlocks[blockIndex];
    const highBlock = highBlocks[blockIndex];
    const versionBlock = isVersionHigh ? highBlock : lowBlock;
    const fallbackBlock = highBlock ?? lowBlock;
    if (!versionBlock && !fallbackBlock) {
      continue;
    }

    const lowText = lowBlock ? stripChannelCanvasHtmlToText(lowBlock.body) : '';
    const highText = highBlock ? stripChannelCanvasHtmlToText(highBlock.body) : '';
    const { highParts, lowParts } = createChannelCanvasVersionBodyDiffParts(lowText, highText);
    const bodyParts = isVersionHigh ? highParts : lowParts;
    compareBlocks.push({
      bodyParts,
      key: `${version.id}-compare-block-${blockIndex}`,
      title: formatChannelDocumentTitle(versionBlock?.title ?? fallbackBlock?.title, '无标题块'),
    });
  }

  return compareBlocks;
};

const getHigherChannelCanvasVersionId = (firstVersion: ChannelCanvasVersionSnapshot, secondVersion: ChannelCanvasVersionSnapshot) =>
  firstVersion.createdAt.localeCompare(secondVersion.createdAt) >= 0 ? firstVersion.id : secondVersion.id;

const renderChannelCanvasVersionDiffParts = (parts: ChannelCanvasVersionDiffPart[]) => {
  if (parts.length === 0) {
    return '空内容';
  }

  return parts.map((part, index) =>
    part.tone === 'unchanged' ? (
      <Fragment key={`${part.tone}-${index}`}>{part.text}</Fragment>
    ) : (
      <span className={`slack-canvas-version-diff slack-canvas-version-diff-${part.tone}`} key={`${part.tone}-${index}`}>
        {part.text}
      </span>
    ),
  );
};

const sanitizeChannelCanvasExportFileName = (value: string) => {
  const normalizedValue = value.trim().replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-');
  return normalizedValue || '未命名文档';
};

const getChannelCanvasExportLines = (canvas: ChannelCanvas, blocks: ChannelCanvasBlock[]) => {
  const title = formatChannelDocumentTitle(canvas.title);
  return [
    title,
    '',
    ...blocks.flatMap((block) => {
      const blockTitle = formatChannelDocumentTitle(block.title, '无标题块');
      const bodyText =
        block.kind === 'image' || block.kind === 'attachment'
          ? getChannelCanvasMediaExportText(block)
          : stripChannelCanvasHtmlToText(block.body);
      return [blockTitle, bodyText, ''].filter((line) => line.length > 0);
    }),
  ];
};

const escapeChannelCanvasPdfText = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

const createChannelCanvasPdfBlob = (canvas: ChannelCanvas, blocks: ChannelCanvasBlock[]) => {
  const lines = getChannelCanvasExportLines(canvas, blocks)
    .map((line) => escapeChannelCanvasPdfText(line))
    .slice(0, 38);
  const stream = lines
    .map((line, index) => `BT /F1 ${index === 0 ? 18 : 11} Tf 48 ${790 - index * 19} Td (${line}) Tj ET`)
    .join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >> endobj',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const object of objects) {
    offsets.push(pdf.length);
    pdf += `${object}\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
    .join('');
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
};

const createChannelCanvasWordBlob = (canvas: ChannelCanvas, blocks: ChannelCanvasBlock[]) => {
  const title = formatChannelDocumentTitle(canvas.title);
  const body = blocks
    .map((block) => {
      const blockTitle = formatChannelDocumentTitle(block.title, '无标题块');
      const blockBody =
        block.kind === 'image' || block.kind === 'attachment'
          ? escapeChannelCanvasRichText(getChannelCanvasMediaExportText(block))
          : sanitizeChannelCanvasRichTextHtml(formatChannelCanvasRichTextBody(block.body));
      return `<section><h2>${escapeChannelCanvasRichText(blockTitle)}</h2><div>${blockBody}</div></section>`;
    })
    .join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeChannelCanvasRichText(title)}</title></head><body><h1>${escapeChannelCanvasRichText(title)}</h1>${body}</body></html>`;
  return new Blob([html], { type: 'application/msword' });
};

const createChannelCanvasImageBlob = (canvas: ChannelCanvas, blocks: ChannelCanvasBlock[]) => {
  const lines = getChannelCanvasExportLines(canvas, blocks).slice(0, 32);
  const height = Math.max(260, 90 + lines.length * 24);
  const text = lines
    .map(
      (line, index) =>
        `<text x="44" y="${62 + index * 24}" class="${index === 0 ? 'title' : 'body'}">${escapeChannelCanvasRichText(line)}</text>`,
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="${height}" viewBox="0 0 960 ${height}"><style>.title{font:700 28px Arial,sans-serif;fill:#0f172a}.body{font:500 16px Arial,sans-serif;fill:#334155}</style><rect width="960" height="${height}" rx="18" fill="#ffffff"/><rect x="24" y="24" width="912" height="${height - 48}" rx="14" fill="#f8fbfa" stroke="#d9e4df"/>${text}</svg>`;
  return new Blob([svg], { type: 'image/svg+xml' });
};

const createChannelCanvasExportBlob = (
  canvas: ChannelCanvas,
  blocks: ChannelCanvasBlock[],
  format: ChannelCanvasExportFormat,
) => {
  if (format === 'word') {
    return createChannelCanvasWordBlob(canvas, blocks);
  }
  if (format === 'pdf') {
    return createChannelCanvasPdfBlob(canvas, blocks);
  }

  return createChannelCanvasImageBlob(canvas, blocks);
};

const downloadChannelCanvasDocument = (
  canvas: ChannelCanvas,
  blocks: ChannelCanvasBlock[],
  format: ChannelCanvasExportFormat,
) => {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }

  const extensionByFormat: Record<ChannelCanvasExportFormat, string> = {
    image: 'svg',
    pdf: 'pdf',
    word: 'doc',
  };
  const blob = createChannelCanvasExportBlob(canvas, blocks, format);
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `${sanitizeChannelCanvasExportFileName(formatChannelDocumentTitle(canvas.title))}.${extensionByFormat[format]}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL?.(objectUrl);
};

const channelCanvasSlashCommandOptions: ChannelCanvasSlashCommandOption[] = [
  { kind: 'note', label: '文本', hint: '普通段落内容' },
  { kind: 'note', label: '标题 1', hint: '一级标题', defaultTitle: '标题 1' },
  { kind: 'note', label: '待办事项', hint: '勾选式行动项', defaultBody: '- [ ] ', defaultTitle: '待办事项' },
  {
    kind: 'note',
    label: '表格',
    hint: '轻量二维内容',
    defaultBody: '| 列 1 | 列 2 |\n| --- | --- |\n|  |  |',
    defaultTitle: '表格',
  },
  { iconLabel: '图', kind: 'image', label: '图片', hint: '上传或粘贴图片', defaultTitle: '图片' },
  { iconLabel: '附', kind: 'attachment', label: '附件', hint: '上传文件附件', defaultTitle: '附件' },
  { kind: 'list_ref', label: 'List', hint: '插入频道 Lists 数据表', defaultTitle: 'List' },
  { iconLabel: 'AI', kind: 'note', label: '邀请 Agent', hint: '选择角色单独对话', opensAgentPicker: true },
];

const channelCanvasListRefPrefix = 'list:';

const serializeChannelCanvasListRef = (listId: string) => `${channelCanvasListRefPrefix}${listId}`;

const getChannelCanvasListRefId = (body: string) => {
  const normalizedBody = body.trim();
  return normalizedBody.startsWith(channelCanvasListRefPrefix)
    ? normalizedBody.slice(channelCanvasListRefPrefix.length)
    : normalizedBody;
};

const isChannelCanvasListBlock = (block: ChannelCanvasBlock) => block.kind === 'list_ref';

const isChannelCanvasMediaBlock = (block: ChannelCanvasBlock) => block.kind === 'image' || block.kind === 'attachment';

const shouldShowChannelCanvasBlockTitleField = (block: ChannelCanvasBlock) =>
  !isChannelCanvasListBlock(block) &&
  !isChannelCanvasMediaBlock(block) &&
  (block.kind !== 'note' || block.title.trim().length > 0);

const isPlainChannelCanvasTextBlock = (block: ChannelCanvasBlock) =>
  block.kind === 'note' && block.title.trim().length === 0;

type ChannelCanvasTodoItem = {
  checked: boolean;
  text: string;
};

const parseChannelCanvasTodoItems = (body: string): ChannelCanvasTodoItem[] => {
  const todoItems = body
    .split('\n')
    .map((line) => line.match(/^\s*-\s*\[([ xX])\]\s?(.*)$/s))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => ({
      checked: match[1].toLowerCase() === 'x',
      text: match[2] ?? '',
    }));

  return todoItems.length > 0 ? todoItems : [{ checked: false, text: '' }];
};

const formatChannelCanvasTodoItems = (items: ChannelCanvasTodoItem[]) =>
  items.map((item) => `- [${item.checked ? 'x' : ' '}] ${item.text}`).join('\n');

const isChannelCanvasTodoBlock = (block: ChannelCanvasBlock) =>
  block.kind === 'note' && /^\s*-\s*\[[ xX]\]/.test(block.body);

type ChannelCanvasTableMergedCell = {
  columnSpan: number;
  rowSpan: number;
};

const channelCanvasTableHighlightColors = [
  'blue',
  'gray',
  'green',
  'orange',
  'pink',
  'purple',
  'red',
  'teal',
  'yellow',
] as const;

type ChannelCanvasTableHighlightColor = (typeof channelCanvasTableHighlightColors)[number];

type ChannelCanvasTableVerticalAlign = 'bottom' | 'middle' | 'top';

type ChannelCanvasTableMetadata = {
  columnWidths?: Record<number, number>;
  hasLeftHeaderColumn?: boolean;
  highlightedCells?: Record<string, ChannelCanvasTableHighlightColor>;
  mergedCells?: Record<string, ChannelCanvasTableMergedCell>;
  rowHeights?: Record<number, number>;
  tableWidth?: number;
  verticalAlign?: ChannelCanvasTableVerticalAlign;
};

const channelCanvasTableMetadataPattern = /<!--\s*cognitive-os-table-meta:(.*?)\s*-->/s;

const stripChannelCanvasTableMetadata = (body: string) => body.replace(channelCanvasTableMetadataPattern, '').trimEnd();

const sanitizeChannelCanvasTableSizeRecord = (value: unknown) => {
  const sizeRecord: Record<number, number> = {};

  if (!value || typeof value !== 'object') {
    return sizeRecord;
  }

  Object.entries(value as Record<string, unknown>).forEach(([rawIndex, rawSize]) => {
    const index = Number(rawIndex);
    const size = typeof rawSize === 'number' ? rawSize : Number(rawSize);
    if (Number.isInteger(index) && index >= 0 && Number.isFinite(size) && size > 0) {
      sizeRecord[index] = size;
    }
  });

  return sizeRecord;
};

const sanitizeChannelCanvasTableMergedCells = (value: unknown) => {
  const mergedCells: Record<string, ChannelCanvasTableMergedCell> = {};

  if (!value || typeof value !== 'object') {
    return mergedCells;
  }

  Object.entries(value as Record<string, unknown>).forEach(([cellKey, rawSpan]) => {
    if (!/^\d+:\d+$/.test(cellKey) || !rawSpan || typeof rawSpan !== 'object') {
      return;
    }

    const span = rawSpan as Record<string, unknown>;
    const columnSpan = typeof span.columnSpan === 'number' ? span.columnSpan : Number(span.columnSpan);
    const rowSpan = typeof span.rowSpan === 'number' ? span.rowSpan : Number(span.rowSpan);
    if (Number.isInteger(columnSpan) && columnSpan >= 1 && Number.isInteger(rowSpan) && rowSpan >= 1) {
      mergedCells[cellKey] = { columnSpan, rowSpan };
    }
  });

  return mergedCells;
};

const sanitizeChannelCanvasTableHighlightedCells = (value: unknown) => {
  const highlightedCells: Record<string, ChannelCanvasTableHighlightColor> = {};

  if (!value || typeof value !== 'object') {
    return highlightedCells;
  }

  Object.entries(value as Record<string, unknown>).forEach(([cellKey, color]) => {
    if (/^\d+:\d+$/.test(cellKey) && channelCanvasTableHighlightColors.includes(color as ChannelCanvasTableHighlightColor)) {
      highlightedCells[cellKey] = color as ChannelCanvasTableHighlightColor;
    }
  });

  return highlightedCells;
};

const sanitizeChannelCanvasTableVerticalAlign = (value: unknown): ChannelCanvasTableVerticalAlign | undefined =>
  value === 'bottom' || value === 'middle' || value === 'top' ? value : undefined;

const sanitizeChannelCanvasTableWidth = (value: unknown) => {
  const width = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(width) && width > 0 ? width : undefined;
};

const normalizeChannelCanvasTableMetadata = (metadata?: ChannelCanvasTableMetadata): ChannelCanvasTableMetadata => {
  const columnWidths = sanitizeChannelCanvasTableSizeRecord(metadata?.columnWidths);
  const highlightedCells = sanitizeChannelCanvasTableHighlightedCells(metadata?.highlightedCells);
  const mergedCells = sanitizeChannelCanvasTableMergedCells(metadata?.mergedCells);
  const rowHeights = sanitizeChannelCanvasTableSizeRecord(metadata?.rowHeights);
  const tableWidth = sanitizeChannelCanvasTableWidth(metadata?.tableWidth);
  const verticalAlign = sanitizeChannelCanvasTableVerticalAlign(metadata?.verticalAlign);

  return {
    ...(Object.keys(columnWidths).length > 0 ? { columnWidths } : {}),
    ...(metadata?.hasLeftHeaderColumn ? { hasLeftHeaderColumn: true } : {}),
    ...(Object.keys(highlightedCells).length > 0 ? { highlightedCells } : {}),
    ...(Object.keys(mergedCells).length > 0 ? { mergedCells } : {}),
    ...(Object.keys(rowHeights).length > 0 ? { rowHeights } : {}),
    ...(tableWidth ? { tableWidth } : {}),
    ...(verticalAlign && verticalAlign !== 'top' ? { verticalAlign } : {}),
  };
};

const hasChannelCanvasTableMetadata = (metadata: ChannelCanvasTableMetadata) =>
  Boolean(
    (metadata.columnWidths && Object.keys(metadata.columnWidths).length > 0) ||
      metadata.hasLeftHeaderColumn ||
      (metadata.highlightedCells && Object.keys(metadata.highlightedCells).length > 0) ||
      (metadata.mergedCells && Object.keys(metadata.mergedCells).length > 0) ||
      (metadata.rowHeights && Object.keys(metadata.rowHeights).length > 0) ||
      metadata.tableWidth ||
      (metadata.verticalAlign && metadata.verticalAlign !== 'top'),
  );

const parseChannelCanvasTableMetadata = (body: string): ChannelCanvasTableMetadata => {
  const metadataMatch = body.match(channelCanvasTableMetadataPattern);
  if (!metadataMatch) {
    return {};
  }

  try {
    return normalizeChannelCanvasTableMetadata(JSON.parse(metadataMatch[1]) as ChannelCanvasTableMetadata);
  } catch {
    return {};
  }
};

const parseChannelCanvasTableBody = (body: string) => {
  const rows = stripChannelCanvasTableMetadata(body)
    .split('\n')
    .map((line) => {
      const trimmedLine = line.trim();
      if (!trimmedLine.includes('|')) {
        return [];
      }

      const trimmedCells = trimmedLine.replace(/^\|/, '').replace(/\|$/, '');
      return trimmedCells.split('|').map((cell) => cell.trim().replace(/<br\s*\/?>/gi, '\n'));
    })
    .filter((cells) => cells.length > 0)
    .filter((cells) => !cells.every((cell) => /^:?-{3,}:?$/.test(cell)));

  const columnCount = Math.max(2, ...rows.map((row) => row.length));
  const normalizedRows = (rows.length > 0 ? rows : [['列 1', '列 2'], ['', '']]).map((row) =>
    Array.from({ length: columnCount }, (_, index) => row[index] ?? ''),
  );

  return normalizedRows.length > 1 ? normalizedRows : [...normalizedRows, Array.from({ length: columnCount }, () => '')];
};

const formatChannelCanvasTableBody = (rows: string[][], metadata?: ChannelCanvasTableMetadata) => {
  const columnCount = Math.max(2, ...rows.map((row) => row.length));
  const normalizedRows = (rows.length > 0 ? rows : [['列 1', '列 2'], ['', '']]).map((row) =>
    Array.from({ length: columnCount }, (_, index) =>
      (row[index] ?? '').replaceAll('|', '｜').replace(/\r?\n/g, '<br>'),
    ),
  );
  const [headerRow, ...bodyRows] = normalizedRows.length > 1 ? normalizedRows : [normalizedRows[0], []];
  const tableRows = [
    `| ${headerRow.join(' | ')} |`,
    `| ${headerRow.map(() => '---').join(' | ')} |`,
    ...bodyRows.map((row) => `| ${row.join(' | ')} |`),
  ];

  const tableBody = tableRows.join('\n');
  const normalizedMetadata = normalizeChannelCanvasTableMetadata(metadata);
  if (!hasChannelCanvasTableMetadata(normalizedMetadata)) {
    return tableBody;
  }

  return `${tableBody}\n<!-- cognitive-os-table-meta:${JSON.stringify(normalizedMetadata)} -->`;
};

const isChannelCanvasTableBlock = (block: ChannelCanvasBlock) =>
  block.kind === 'note' && /\|[\s:-]*---[\s:-]*\|/.test(block.body);

type ChannelCanvasTableCellPosition = {
  columnIndex: number;
  rowIndex: number;
};

type ChannelCanvasTableSelectionRange = {
  end: ChannelCanvasTableCellPosition;
  start: ChannelCanvasTableCellPosition;
};

type ChannelCanvasTableClipboard =
  | { columns: string[][]; kind: 'column' }
  | { kind: 'row'; rows: string[][] }
  | { kind: 'table'; rows: string[][] };

const defaultChannelCanvasTableColumnWidth = 150;
const defaultChannelCanvasTableRowHeight = 32;
const defaultChannelCanvasTableWidth = 640;
const minimumChannelCanvasTableColumnWidth = 72;
const minimumChannelCanvasTableRowHeight = 28;
const minimumChannelCanvasTableWidth = 320;

const channelCanvasTableHighlightColorOptions: Array<{
  color: ChannelCanvasTableHighlightColor;
  label: string;
}> = [
  { color: 'gray', label: '灰色' },
  { color: 'red', label: '红色' },
  { color: 'orange', label: '橙色' },
  { color: 'yellow', label: '黄色' },
  { color: 'green', label: '绿色' },
  { color: 'teal', label: '青色' },
  { color: 'blue', label: '蓝色' },
  { color: 'purple', label: '紫色' },
  { color: 'pink', label: '粉色' },
];

const getChannelCanvasTableCellKey = (cell: ChannelCanvasTableCellPosition) => `${cell.rowIndex}:${cell.columnIndex}`;

const normalizeChannelCanvasTableRange = (
  range: ChannelCanvasTableSelectionRange,
): {
  endColumnIndex: number;
  endRowIndex: number;
  startColumnIndex: number;
  startRowIndex: number;
} => ({
  endColumnIndex: Math.max(range.start.columnIndex, range.end.columnIndex),
  endRowIndex: Math.max(range.start.rowIndex, range.end.rowIndex),
  startColumnIndex: Math.min(range.start.columnIndex, range.end.columnIndex),
  startRowIndex: Math.min(range.start.rowIndex, range.end.rowIndex),
});

const transposeChannelCanvasTableRows = (rows: string[][]) => {
  const columnCount = Math.max(2, ...rows.map((row) => row.length));

  return Array.from({ length: columnCount }, (_, columnIndex) =>
    rows.map((row) => row[columnIndex] ?? ''),
  );
};

function ChannelCanvasRichTextBlockEditor({
  block,
  blockTitle,
  isNativeSelectionMode = false,
  onAddComment,
  onExitToInsertLine,
  onSelect,
  onUpdateBlock,
}: {
  block: ChannelCanvasBlock;
  blockTitle: string;
  isNativeSelectionMode?: boolean;
  onAddComment: (comment: Omit<ChannelCanvasComment, 'createdAt' | 'id'>) => ChannelCanvasComment | undefined;
  onExitToInsertLine?: () => void;
  onSelect?: () => void;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
}) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const pendingExitEnterRef = useRef(false);
  const savedAnnotationRangeRef = useRef<Range | undefined>(undefined);
  const [isColorPaletteOpen, setIsColorPaletteOpen] = useState(false);
  const [isFormatMenuOpen, setIsFormatMenuOpen] = useState(false);
  const [annotationAnchorText, setAnnotationAnchorText] = useState('');
  const [annotationDraft, setAnnotationDraft] = useState('');
  const [isAnnotationComposerOpen, setIsAnnotationComposerOpen] = useState(false);
  const normalizedBody = formatChannelCanvasRichTextBody(block.body);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || editor.innerHTML === normalizedBody) {
      return;
    }

    editor.innerHTML = normalizedBody;
  }, [block.id, normalizedBody]);

  const persistEditorBody = () => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    onUpdateBlock(block.id, { body: sanitizeChannelCanvasRichTextHtml(editor.innerHTML) });
  };

  const handleEditorKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) {
      pendingExitEnterRef.current = false;
      return;
    }

    if (!pendingExitEnterRef.current) {
      pendingExitEnterRef.current = true;
      return;
    }

    event.preventDefault();
    pendingExitEnterRef.current = false;
    persistEditorBody();
    onExitToInsertLine?.();
  };

  const getSelectionRangeInsideEditor = () => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection || selection.rangeCount === 0) {
      return undefined;
    }

    const range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) {
      return undefined;
    }

    return range;
  };

  const selectWholeEditorIfNeeded = () => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    const currentRange = getSelectionRangeInsideEditor();
    if (currentRange && !currentRange.collapsed) {
      return;
    }

    const range = document.createRange();
    range.selectNodeContents(editor);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  };

  const applyFallbackRichTextAction = (action: ChannelCanvasRichTextAction, color?: string) => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    const currentHtml = editor.innerHTML || escapeChannelCanvasRichText(editor.textContent ?? '');
    if (action === 'bold') {
      editor.innerHTML = `<strong>${currentHtml}</strong>`;
    } else if (action === 'italic') {
      editor.innerHTML = `<em>${currentHtml}</em>`;
    } else if (action === 'strike') {
      editor.innerHTML = `<s>${currentHtml}</s>`;
    } else if (action === 'bullet') {
      const lines = (editor.textContent ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      editor.innerHTML = `<ul>${(lines.length > 0 ? lines : ['列表项'])
        .map((line) => `<li>${escapeChannelCanvasRichText(line)}</li>`)
        .join('')}</ul>`;
    }

    if (color) {
      editor.innerHTML = `<span style="color: ${color};">${editor.innerHTML}</span>`;
    }
  };

  const applyRichTextAction = (action: ChannelCanvasRichTextAction, color?: string) => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    editor.focus();
    selectWholeEditorIfNeeded();
    const commandByAction: Record<ChannelCanvasRichTextAction, string> = {
      bold: 'bold',
      bullet: 'insertUnorderedList',
      italic: 'italic',
      strike: 'strikeThrough',
    };

    if (typeof document.execCommand === 'function') {
      document.execCommand(commandByAction[action], false, color);
      if (color) {
        document.execCommand('foreColor', false, color);
      }
    } else {
      applyFallbackRichTextAction(action, color);
    }

    persistEditorBody();
    setIsColorPaletteOpen(false);
  };

  const applyTextColor = (color: string) => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    editor.focus();
    selectWholeEditorIfNeeded();
    if (typeof document.execCommand === 'function') {
      document.execCommand('foreColor', false, color);
    } else {
      applyFallbackRichTextAction('bold', color);
    }
    persistEditorBody();
    setIsColorPaletteOpen(false);
  };

  const openAnnotationComposer = () => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    editor.focus();
    selectWholeEditorIfNeeded();
    const range = getSelectionRangeInsideEditor();
    savedAnnotationRangeRef.current = range?.cloneRange();
    setAnnotationAnchorText((range?.toString() || editor.textContent || blockTitle).trim());
    setAnnotationDraft('');
    setIsAnnotationComposerOpen(true);
  };

  const saveAnnotation = () => {
    const annotationText = annotationDraft.trim();
    if (!annotationText) {
      return;
    }

    const comment = onAddComment({
      anchorText: annotationAnchorText,
      blockId: block.id,
      scope: 'annotation',
      text: annotationText,
    });
    const editor = editorRef.current;
    const savedRange = savedAnnotationRangeRef.current;
    if (comment && editor && savedRange) {
      const marker = document.createElement('mark');
      marker.className = 'slack-canvas-annotation-mark';
      marker.dataset.commentId = comment.id;
      try {
        savedRange.surroundContents(marker);
      } catch {
        marker.textContent = savedRange.toString() || annotationAnchorText;
        savedRange.deleteContents();
        savedRange.insertNode(marker);
      }
      persistEditorBody();
    }

    savedAnnotationRangeRef.current = undefined;
    setAnnotationDraft('');
    setIsAnnotationComposerOpen(false);
  };

  return (
    <div className="slack-canvas-rich-text-editor" onFocus={onSelect}>
      <div
        aria-label={`编辑块：${blockTitle}`}
        aria-multiline="true"
        className={`slack-canvas-block-body rich${isPlainChannelCanvasTextBlock(block) ? ' compact' : ''}`}
        contentEditable={!isNativeSelectionMode}
        data-placeholder="输入内容"
        onInput={persistEditorBody}
        onKeyDown={handleEditorKeyDown}
        ref={editorRef}
        role="textbox"
        suppressContentEditableWarning
        tabIndex={0}
      />
      <div className="slack-canvas-format-toolbar" role="toolbar" aria-label={`块格式工具：${blockTitle}`}>
        <button
          aria-expanded={isFormatMenuOpen}
          aria-label={`文本操作：${blockTitle}`}
          onClick={() => {
            setIsFormatMenuOpen((current) => !current);
            setIsColorPaletteOpen(false);
          }}
          onMouseDown={(event) => event.preventDefault()}
          title="文本操作"
          type="button"
        >
          <MoreVertical size={14} aria-hidden="true" />
        </button>
      </div>
      {isFormatMenuOpen ? (
        <div className="slack-canvas-format-menu" role="menu" aria-label={`文本操作菜单：${blockTitle}`}>
          <button
            aria-label={`加粗：${blockTitle}`}
            onClick={() => applyRichTextAction('bold')}
            onMouseDown={(event) => event.preventDefault()}
            title="加粗"
            type="button"
          >
            <Bold size={14} aria-hidden="true" />
          </button>
          <button
            aria-label={`斜体：${blockTitle}`}
            onClick={() => applyRichTextAction('italic')}
            onMouseDown={(event) => event.preventDefault()}
            title="斜体"
            type="button"
          >
            <Italic size={14} aria-hidden="true" />
          </button>
          <button
            aria-label={`删除线：${blockTitle}`}
            onClick={() => applyRichTextAction('strike')}
            onMouseDown={(event) => event.preventDefault()}
            title="删除线"
            type="button"
          >
            <Strikethrough size={14} aria-hidden="true" />
          </button>
          <button
            aria-label={`项目符号：${blockTitle}`}
            onClick={() => applyRichTextAction('bullet')}
            onMouseDown={(event) => event.preventDefault()}
            title="项目符号"
            type="button"
          >
            <List size={14} aria-hidden="true" />
          </button>
          <button
            aria-expanded={isColorPaletteOpen}
            aria-label={`文字颜色：${blockTitle}`}
            onClick={() => setIsColorPaletteOpen((current) => !current)}
            onMouseDown={(event) => event.preventDefault()}
            title="文字颜色"
            type="button"
          >
            <PaintBucket size={14} aria-hidden="true" />
          </button>
          <button
            aria-label={`批注：${blockTitle}`}
            onClick={openAnnotationComposer}
            onMouseDown={(event) => event.preventDefault()}
            title="批注"
            type="button"
          >
            <MessageSquareText size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}
      {isColorPaletteOpen ? (
        <div className="slack-canvas-text-color-palette" role="menu" aria-label={`文字颜色：${blockTitle}`}>
          {channelCanvasTextColorOptions.map((option) => (
            <button
              aria-label={`设置文字颜色为${option.label}：${blockTitle}`}
              key={option.color}
              onClick={() => applyTextColor(option.color)}
              onMouseDown={(event) => event.preventDefault()}
              style={{ '--text-swatch-color': option.color } as CSSProperties}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
      {isAnnotationComposerOpen ? (
        <div className="slack-canvas-annotation-composer" role="region" aria-label={`批注输入：${blockTitle}`}>
          <span>批注到：{annotationAnchorText || blockTitle}</span>
          <input
            aria-label={`批注内容：${blockTitle}`}
            onChange={(event) => setAnnotationDraft(event.target.value)}
            placeholder="输入批注意见"
            type="text"
            value={annotationDraft}
          />
          <button className="secondary-action compact-action" onClick={saveAnnotation} type="button">
            保存批注
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ChannelCanvasMediaBlockEditor({
  block,
  blockTitle,
  isEditing,
  onSelect,
  onUpdateBlock,
}: {
  block: ChannelCanvasBlock;
  blockTitle: string;
  isEditing: boolean;
  onSelect?: () => void;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
}) {
  const isImageBlock = block.kind === 'image';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const payload = parseChannelCanvasMediaPayload(block.body);
  const inputLabel = `选择${isImageBlock ? '图片' : '附件'}：${blockTitle}`;
  const emptyTitle = isImageBlock ? '插入图片' : '插入附件';
  const emptyHint = isImageBlock ? '选择图片文件，或直接把剪贴板图片粘贴到文档。' : '选择要附加到当前文档的文件。';
  const imageDisplayWidth = clampChannelCanvasImageDisplayWidth(
    payload?.displayWidth ?? defaultChannelCanvasImageDisplayWidth,
  );
  const imageDisplayHeight = clampChannelCanvasImageDisplayHeight(
    payload?.displayHeight ?? defaultChannelCanvasImageDisplayHeight,
  );

  const handleFileChange = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) {
      return;
    }

    const mediaPayload = await createChannelCanvasMediaPayloadFromFile(file);
    onUpdateBlock(block.id, {
      body: serializeChannelCanvasMediaPayload(mediaPayload),
      title: file.name || block.title || (isImageBlock ? '图片' : '附件'),
    });
  };

  const handleUploadButtonClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const fileInput = fileInputRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
    if (typeof fileInput?.showPicker === 'function') {
      fileInput.showPicker();
      return;
    }

    fileInput?.click();
  };

  const handleResizePointerDown =
    (mode: 'corner' | 'height' | 'width') => (event: PointerEvent<HTMLButtonElement>) => {
      if (!payload || !isImageBlock) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      const startX = event.clientX;
      const startY = event.clientY;
      const startWidth = imageDisplayWidth;
      const startHeight = imageDisplayHeight;
      const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
        const nextWidth =
          mode === 'width' || mode === 'corner'
            ? clampChannelCanvasImageDisplayWidth(startWidth + moveEvent.clientX - startX)
            : startWidth;
        const nextHeight =
          mode === 'height' || mode === 'corner'
            ? clampChannelCanvasImageDisplayHeight(startHeight + moveEvent.clientY - startY)
            : startHeight;

        onUpdateBlock(block.id, {
          body: serializeChannelCanvasMediaPayload({
            ...payload,
            displayHeight: nextHeight,
            displayWidth: nextWidth,
          }),
        });
      };
      const handlePointerUp = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp, { once: true });
    };

  return (
    <div className={`slack-canvas-media-block ${isImageBlock ? 'image' : 'attachment'}`} onFocus={onSelect}>
      <input
        accept={isImageBlock ? 'image/*' : undefined}
        aria-label={inputLabel}
        className="slack-canvas-media-file-input"
        onChange={(event) => void handleFileChange(event.target.files)}
        ref={fileInputRef}
        type="file"
      />
      {payload ? (
        isImageBlock ? (
          <figure
            aria-label={`图片：${payload.name}`}
            className="slack-canvas-image-figure"
            style={
              {
                '--slack-canvas-image-height': `${imageDisplayHeight}px`,
                '--slack-canvas-image-width': `${imageDisplayWidth}px`,
              } as CSSProperties
            }
          >
            <div className="slack-canvas-image-frame">
              <img alt={payload.name} src={payload.dataUrl || channelCanvasMediaFallbackDataUrl(payload)} />
              {isEditing ? (
                <>
                  <button
                    aria-label="拖拽调整图片宽度"
                    className="slack-canvas-image-resize-handle width"
                    onPointerDown={handleResizePointerDown('width')}
                    title="拖拽调整图片宽度"
                    type="button"
                  />
                  <button
                    aria-label="拖拽调整图片高度"
                    className="slack-canvas-image-resize-handle height"
                    onPointerDown={handleResizePointerDown('height')}
                    title="拖拽调整图片高度"
                    type="button"
                  />
                  <button
                    aria-label="拖拽调整图片宽高"
                    className="slack-canvas-image-resize-handle corner"
                    onPointerDown={handleResizePointerDown('corner')}
                    title="拖拽调整图片宽高"
                    type="button"
                  />
                </>
              ) : null}
            </div>
            <div className="slack-canvas-media-actions">
              <button className="ghost-action compact-action" onClick={handleUploadButtonClick} type="button">
                更换图片
              </button>
            </div>
          </figure>
        ) : (
          <div className="slack-canvas-attachment-row">
            <a
              aria-label={`附件：${payload.name}`}
              className="slack-canvas-attachment-card"
              download={payload.name}
              href={payload.dataUrl || channelCanvasMediaFallbackDataUrl(payload)}
            >
              <Paperclip size={18} aria-hidden="true" />
              <span>
                <strong>{payload.name}</strong>
                <small>
                  {payload.mimeType} · {formatChannelCanvasFileSize(payload.size)}
                </small>
              </span>
            </a>
            <button className="ghost-action compact-action" onClick={handleUploadButtonClick} type="button">
              更换附件
            </button>
          </div>
        )
      ) : (
        <div className="slack-canvas-media-empty">
          {isImageBlock ? <ImageIcon size={20} aria-hidden="true" /> : <Paperclip size={20} aria-hidden="true" />}
          <span>
            <strong>{emptyTitle}</strong>
            <small>{emptyHint}</small>
          </span>
          <button
            aria-label={`上传${isImageBlock ? '图片' : '附件'}：${blockTitle}`}
            className="secondary-action compact-action"
            onClick={handleUploadButtonClick}
            type="button"
          >
            <Upload size={14} aria-hidden="true" />
            上传{isImageBlock ? '图片' : '附件'}
          </button>
        </div>
      )}
    </div>
  );
}

function ChannelCanvasTodoBlockEditor({
  autoFocusFirstItem = false,
  block,
  blockTitle,
  onSelect,
  onUpdateBlock,
}: {
  autoFocusFirstItem?: boolean;
  block: ChannelCanvasBlock;
  blockTitle: string;
  onSelect?: () => void;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
}) {
  const todoItems = parseChannelCanvasTodoItems(block.body);
  const todoInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const pendingTodoFocusIndexRef = useRef<number | undefined>(autoFocusFirstItem ? 0 : undefined);

  useEffect(() => {
    const pendingTodoFocusIndex = pendingTodoFocusIndexRef.current;
    if (pendingTodoFocusIndex === undefined) {
      return;
    }

    const targetInput = todoInputRefs.current[pendingTodoFocusIndex];
    if (!targetInput) {
      return;
    }

    targetInput.focus();
    pendingTodoFocusIndexRef.current = undefined;
  }, [todoItems.length]);

  const updateTodoItem = (itemIndex: number, patch: Partial<ChannelCanvasTodoItem>) => {
    const nextItems = todoItems.map((item, index) => (index === itemIndex ? { ...item, ...patch } : item));
    onUpdateBlock(block.id, { body: formatChannelCanvasTodoItems(nextItems) });
  };

  const insertTodoItemAfter = (itemIndex: number) => {
    const nextFocusIndex = itemIndex + 1;
    const nextItems = [...todoItems];
    nextItems.splice(nextFocusIndex, 0, { checked: false, text: '' });
    pendingTodoFocusIndexRef.current = nextFocusIndex;
    onUpdateBlock(block.id, { body: formatChannelCanvasTodoItems(nextItems) });
  };

  return (
    <div className="slack-canvas-todo-list-editor" onFocus={onSelect} onPointerDown={onSelect}>
      {todoItems.map((todo, itemIndex) => {
        const itemLabel = itemIndex === 0 ? blockTitle : `${blockTitle} ${itemIndex + 1}`;

        return (
          <label className="slack-canvas-todo-editor" key={`${block.id}-todo-${itemIndex}`}>
            <input
              aria-label={`完成${itemLabel}`}
              checked={todo.checked}
              onChange={(event) => updateTodoItem(itemIndex, { checked: event.target.checked })}
              type="checkbox"
            />
            <input
              aria-label={`待办文字：${itemLabel}`}
              onChange={(event) => updateTodoItem(itemIndex, { text: event.target.value })}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') {
                  return;
                }

                event.preventDefault();
                insertTodoItemAfter(itemIndex);
              }}
              placeholder="输入待办内容"
              ref={(element) => {
                todoInputRefs.current[itemIndex] = element;
              }}
              type="text"
              value={todo.text}
            />
          </label>
        );
      })}
    </div>
  );
}

function ChannelCanvasTableBlockEditor({
  block,
  blockTitle,
  onDeleteBlock,
  onSelect,
  onUpdateBlock,
}: {
  block: ChannelCanvasBlock;
  blockTitle: string;
  onDeleteBlock?: (blockId: string) => void;
  onSelect?: () => void;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
}) {
  const tableRows = parseChannelCanvasTableBody(block.body);
  const initialTableMetadata = parseChannelCanvasTableMetadata(block.body);
  const [activeTableCell, setActiveTableCell] = useState<ChannelCanvasTableCellPosition | undefined>();
  const [selectedTableRange, setSelectedTableRange] = useState<ChannelCanvasTableSelectionRange | undefined>();
  const [tableClipboard, setTableClipboard] = useState<ChannelCanvasTableClipboard | undefined>();
  const [tableClipboardStatus, setTableClipboardStatus] = useState('');
  const [tableFilterStatus, setTableFilterStatus] = useState('');
  const [verticalAlign, setVerticalAlign] = useState<ChannelCanvasTableVerticalAlign>(
    () => initialTableMetadata.verticalAlign ?? 'top',
  );
  const [hasLeftHeaderColumn, setHasLeftHeaderColumn] = useState(() => initialTableMetadata.hasLeftHeaderColumn ?? false);
  const [isFilterActive, setIsFilterActive] = useState(false);
  const [tableFilterQuery, setTableFilterQuery] = useState('');
  const [highlightedTableCells, setHighlightedTableCells] = useState<Record<string, ChannelCanvasTableHighlightColor>>(
    () => initialTableMetadata.highlightedCells ?? {},
  );
  const [mergedTableCells, setMergedTableCells] = useState<Record<string, ChannelCanvasTableMergedCell>>(
    () => initialTableMetadata.mergedCells ?? {},
  );
  const [tableColumnWidths, setTableColumnWidths] = useState<Record<number, number>>(
    () => initialTableMetadata.columnWidths ?? {},
  );
  const [tableRowHeights, setTableRowHeights] = useState<Record<number, number>>(
    () => initialTableMetadata.rowHeights ?? {},
  );
  const [tableWidth, setTableWidth] = useState<number | undefined>(() => initialTableMetadata.tableWidth);
  const [isColorPaletteOpen, setIsColorPaletteOpen] = useState(false);
  const [isTableMaximized, setIsTableMaximized] = useState(false);
  const [isSelectingTableRange, setIsSelectingTableRange] = useState(false);
  const [tableSelectionMode, setTableSelectionMode] = useState<'cell' | 'column' | 'row' | 'table'>('cell');
  const [tableSelectionAnchor, setTableSelectionAnchor] = useState<ChannelCanvasTableCellPosition | undefined>();
  const [pendingTableFocus, setPendingTableFocus] = useState<ChannelCanvasTableCellPosition | undefined>();
  const [trendChartValues, setTrendChartValues] = useState<number[] | undefined>();
  const tableEditorRef = useRef<HTMLDivElement | null>(null);
  const tableInputRefs = useRef<Array<Array<HTMLTextAreaElement | null>>>([]);
  const isSelectingTableRangeRef = useRef(false);
  const skipNextFocusSelectionRef = useRef(false);
  const tableSelectionAnchorRef = useRef<ChannelCanvasTableCellPosition | undefined>(undefined);
  const tableRangeSelectionCleanupRef = useRef<(() => void) | undefined>(undefined);
  const tableColumnCount = Math.max(2, tableRows[0]?.length ?? 2);

  const getTableColumnWidth = (columnIndex: number) =>
    tableColumnWidths[columnIndex] ?? defaultChannelCanvasTableColumnWidth;
  const getTableRowHeight = (rowIndex: number) => tableRowHeights[rowIndex] ?? defaultChannelCanvasTableRowHeight;
  const getPersistableTableMetadata = (overrides: Partial<ChannelCanvasTableMetadata> = {}) =>
    normalizeChannelCanvasTableMetadata({
      columnWidths: overrides.columnWidths ?? tableColumnWidths,
      hasLeftHeaderColumn: overrides.hasLeftHeaderColumn ?? hasLeftHeaderColumn,
      highlightedCells: overrides.highlightedCells ?? highlightedTableCells,
      mergedCells: overrides.mergedCells ?? mergedTableCells,
      rowHeights: overrides.rowHeights ?? tableRowHeights,
      tableWidth: overrides.tableWidth ?? tableWidth,
      verticalAlign: overrides.verticalAlign ?? verticalAlign,
    });
  const persistTableMetadata = (overrides: Partial<ChannelCanvasTableMetadata>) => {
    const nextMetadata = getPersistableTableMetadata(overrides);
    setHasLeftHeaderColumn(nextMetadata.hasLeftHeaderColumn ?? false);
    setHighlightedTableCells(nextMetadata.highlightedCells ?? {});
    setMergedTableCells(nextMetadata.mergedCells ?? {});
    setTableColumnWidths(nextMetadata.columnWidths ?? {});
    setTableRowHeights(nextMetadata.rowHeights ?? {});
    setTableWidth(nextMetadata.tableWidth);
    setVerticalAlign(nextMetadata.verticalAlign ?? 'top');
    onUpdateBlock(block.id, { body: formatChannelCanvasTableBody(tableRows, nextMetadata) });
  };
  const resizeTableTextarea = (element: HTMLTextAreaElement | null) => {
    if (!element) {
      return;
    }

    element.style.height = 'auto';
    element.style.height = `${Math.max(defaultChannelCanvasTableRowHeight, element.scrollHeight)}px`;
  };

  useEffect(() => {
    if (!pendingTableFocus) {
      return;
    }

    const targetInput = tableInputRefs.current[pendingTableFocus.rowIndex]?.[pendingTableFocus.columnIndex];
    if (!targetInput) {
      return;
    }

    targetInput.focus();
    setPendingTableFocus(undefined);
  }, [pendingTableFocus, tableColumnCount, tableRows.length]);

  useEffect(() => {
    tableInputRefs.current.forEach((row) => {
      row.forEach((element) => resizeTableTextarea(element));
    });
  }, [tableRows, mergedTableCells]);

  useEffect(() => {
    if (!activeTableCell || typeof document === 'undefined') {
      return undefined;
    }

    const handlePointerDown = (event: globalThis.PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && tableEditorRef.current?.contains(target)) {
        return;
      }

      setActiveTableCell(undefined);
      setSelectedTableRange(undefined);
      setTableSelectionMode('cell');
      setTableSelectionAnchor(undefined);
      tableSelectionAnchorRef.current = undefined;
      setIsColorPaletteOpen(false);
      isSelectingTableRangeRef.current = false;
      setIsSelectingTableRange(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [activeTableCell]);

  const updateTableCell = (rowIndex: number, columnIndex: number, value: string, element?: HTMLTextAreaElement) => {
    resizeTableTextarea(element ?? null);
    const nextRows = tableRows.map((row) => [...row]);
    nextRows[rowIndex][columnIndex] = value;
    onUpdateBlock(block.id, { body: formatChannelCanvasTableBody(nextRows, getPersistableTableMetadata()) });
  };
  const normalizeRowsForCommit = (rows: string[][]) => {
    const columnCount = Math.max(2, ...rows.map((row) => row.length));
    const normalizedRows = (rows.length > 0 ? rows : [Array.from({ length: columnCount }, () => '')]).map((row) =>
      Array.from({ length: columnCount }, (_, columnIndex) => row[columnIndex] ?? ''),
    );

    while (normalizedRows.length < 2) {
      normalizedRows.push(Array.from({ length: columnCount }, () => ''));
    }

    return normalizedRows;
  };
  const clampTableCell = (rows: string[][], cell: ChannelCanvasTableCellPosition): ChannelCanvasTableCellPosition => {
    const rowIndex = Math.max(0, Math.min(cell.rowIndex, rows.length - 1));
    const columnIndex = Math.max(0, Math.min(cell.columnIndex, (rows[rowIndex]?.length ?? 1) - 1));

    return { columnIndex, rowIndex };
  };
  const getAdjacentTableCell = (
    cell: ChannelCanvasTableCellPosition,
    direction: 'down' | 'left' | 'right' | 'up',
  ): ChannelCanvasTableCellPosition => {
    const nextCell = {
      columnIndex:
        direction === 'left' ? cell.columnIndex - 1 : direction === 'right' ? cell.columnIndex + 1 : cell.columnIndex,
      rowIndex: direction === 'up' ? cell.rowIndex - 1 : direction === 'down' ? cell.rowIndex + 1 : cell.rowIndex,
    };

    return clampTableCell(tableRows, nextCell);
  };
  const getTabTargetTableCell = (
    cell: ChannelCanvasTableCellPosition,
    reverse = false,
  ): ChannelCanvasTableCellPosition => {
    if (reverse) {
      if (cell.columnIndex > 0) {
        return { columnIndex: cell.columnIndex - 1, rowIndex: cell.rowIndex };
      }

      if (cell.rowIndex > 0) {
        return { columnIndex: tableColumnCount - 1, rowIndex: cell.rowIndex - 1 };
      }

      return cell;
    }

    if (cell.columnIndex < tableColumnCount - 1) {
      return { columnIndex: cell.columnIndex + 1, rowIndex: cell.rowIndex };
    }

    if (cell.rowIndex < tableRows.length - 1) {
      return { columnIndex: 0, rowIndex: cell.rowIndex + 1 };
    }

    return { columnIndex: 0, rowIndex: tableRows.length };
  };
  const focusTableCellInput = (cell: ChannelCanvasTableCellPosition) => {
    const targetInput = tableInputRefs.current[cell.rowIndex]?.[cell.columnIndex];
    if (targetInput) {
      targetInput.focus();
      return;
    }

    setPendingTableFocus(cell);
  };
  const selectTableRange = (
    start: ChannelCanvasTableCellPosition,
    end: ChannelCanvasTableCellPosition,
    activeCell = end,
    mode: 'cell' | 'column' | 'row' | 'table' = 'cell',
  ) => {
    setTableSelectionMode(mode);
    setTableSelectionAnchor(start);
    setActiveTableCell(activeCell);
    setSelectedTableRange({ end, start });
  };
  const selectTableCell = (
    cell: ChannelCanvasTableCellPosition,
    extendSelection = false,
    anchorOverride?: ChannelCanvasTableCellPosition,
  ) => {
    const selectionStart = extendSelection ? (anchorOverride ?? tableSelectionAnchor ?? activeTableCell ?? cell) : cell;
    if (!extendSelection) {
      setTableSelectionAnchor(cell);
    }
    setTableSelectionMode('cell');
    setActiveTableCell(cell);
    setSelectedTableRange({
      end: cell,
      start: selectionStart,
    });
  };
  const stopTableRangeSelection = () => {
    isSelectingTableRangeRef.current = false;
    setIsSelectingTableRange(false);
  };
  const clearTableRangeSelectionListeners = () => {
    tableRangeSelectionCleanupRef.current?.();
    tableRangeSelectionCleanupRef.current = undefined;
  };
  const getTableCellPositionFromElement = (element: Element | null): ChannelCanvasTableCellPosition | undefined => {
    const cellElement = element?.closest<HTMLElement>('[data-table-row-index][data-table-column-index]');
    if (!cellElement || !tableEditorRef.current?.contains(cellElement)) {
      return undefined;
    }

    const rowIndex = Number(cellElement.dataset.tableRowIndex);
    const columnIndex = Number(cellElement.dataset.tableColumnIndex);
    if (
      Number.isNaN(rowIndex) ||
      Number.isNaN(columnIndex) ||
      rowIndex < 0 ||
      rowIndex >= tableRows.length ||
      columnIndex < 0 ||
      columnIndex >= tableColumnCount
    ) {
      return undefined;
    }

    return { columnIndex, rowIndex };
  };
  const selectTableCellFromPoint = (clientX: number, clientY: number) => {
    const elementAtPoint = tableEditorRef.current?.ownerDocument.elementFromPoint?.(clientX, clientY);
    const cellPosition = getTableCellPositionFromElement(elementAtPoint ?? null);
    if (!cellPosition) {
      return;
    }

    selectTableCell(cellPosition, true, tableSelectionAnchorRef.current);
  };
  const startTableRangeSelection = (
    cellPosition: ChannelCanvasTableCellPosition,
    event: ReactMouseEvent<HTMLTextAreaElement> | PointerEvent<HTMLTextAreaElement>,
  ) => {
    event.stopPropagation();
    clearTableRangeSelectionListeners();
    onSelect?.();
    isSelectingTableRangeRef.current = true;
    setIsSelectingTableRange(true);
    skipNextFocusSelectionRef.current = event.shiftKey;
    const selectionAnchor = event.shiftKey ? (tableSelectionAnchor ?? activeTableCell ?? cellPosition) : cellPosition;
    tableSelectionAnchorRef.current = selectionAnchor;
    selectTableCell(cellPosition, event.shiftKey, selectionAnchor);

    const ownerDocument = event.currentTarget.ownerDocument;
    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      if (!isSelectingTableRangeRef.current) {
        return;
      }

      selectTableCellFromPoint(moveEvent.clientX, moveEvent.clientY);
    };
    const handleMouseMove = (moveEvent: globalThis.MouseEvent) => {
      if (!isSelectingTableRangeRef.current) {
        return;
      }

      selectTableCellFromPoint(moveEvent.clientX, moveEvent.clientY);
    };
    const handlePointerUp = (upEvent: globalThis.MouseEvent | globalThis.PointerEvent) => {
      selectTableCellFromPoint(upEvent.clientX, upEvent.clientY);
      stopTableRangeSelection();
      clearTableRangeSelectionListeners();
    };

    ownerDocument.addEventListener('pointermove', handlePointerMove);
    ownerDocument.addEventListener('mousemove', handleMouseMove);
    ownerDocument.addEventListener('pointerup', handlePointerUp, { once: true });
    ownerDocument.addEventListener('mouseup', handlePointerUp, { once: true });
    tableRangeSelectionCleanupRef.current = () => {
      ownerDocument.removeEventListener('pointermove', handlePointerMove);
      ownerDocument.removeEventListener('mousemove', handleMouseMove);
      ownerDocument.removeEventListener('pointerup', handlePointerUp);
      ownerDocument.removeEventListener('mouseup', handlePointerUp);
    };
  };
  const handleTableCellKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement>,
    cellPosition: ChannelCanvasTableCellPosition,
  ) => {
    if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      event.stopPropagation();
      const targetCell = getTabTargetTableCell(cellPosition, event.shiftKey);
      if (targetCell.rowIndex >= tableRows.length) {
        const nextRows = tableRows.map((row) => [...row]);
        nextRows.push(Array.from({ length: tableColumnCount }, () => ''));
        commitTableRows(nextRows, targetCell);
        return;
      }

      tableSelectionAnchorRef.current = targetCell;
      selectTableCell(targetCell);
      skipNextFocusSelectionRef.current = true;
      focusTableCellInput(targetCell);
      return;
    }

    const directionByKey: Record<string, 'down' | 'left' | 'right' | 'up' | undefined> = {
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'up',
    };
    const direction = directionByKey[event.key];
    if (!direction || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

    const targetCell = getAdjacentTableCell(cellPosition, direction);
    if (targetCell.rowIndex === cellPosition.rowIndex && targetCell.columnIndex === cellPosition.columnIndex) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    skipNextFocusSelectionRef.current = true;
    if (event.shiftKey) {
      const selectionAnchor = tableSelectionAnchor ?? activeTableCell ?? cellPosition;
      tableSelectionAnchorRef.current = selectionAnchor;
      selectTableCell(targetCell, true, selectionAnchor);
    } else {
      tableSelectionAnchorRef.current = targetCell;
      selectTableCell(targetCell);
    }
    focusTableCellInput(targetCell);
  };
  useEffect(
    () => () => {
      clearTableRangeSelectionListeners();
    },
    [],
  );
  const selectTableRow = (rowIndex: number) => {
    selectTableRange(
      { columnIndex: 0, rowIndex },
      { columnIndex: tableColumnCount - 1, rowIndex },
      { columnIndex: 0, rowIndex },
      'row',
    );
  };
  const selectTableColumn = (columnIndex: number) => {
    selectTableRange(
      { columnIndex, rowIndex: 0 },
      { columnIndex, rowIndex: tableRows.length - 1 },
      { columnIndex, rowIndex: 0 },
      'column',
    );
  };
  const selectEntireTable = () => {
    selectTableRange(
      { columnIndex: 0, rowIndex: 0 },
      { columnIndex: tableColumnCount - 1, rowIndex: tableRows.length - 1 },
      { columnIndex: 0, rowIndex: 0 },
      'table',
    );
  };
  const commitTableRows = (
    rows: string[][],
    focusCell: ChannelCanvasTableCellPosition,
    metadataOverrides: Partial<ChannelCanvasTableMetadata> = { mergedCells: {} },
  ) => {
    const nextRows = normalizeRowsForCommit(rows);
    const nextFocus = clampTableCell(nextRows, focusCell);
    const nextMetadata = getPersistableTableMetadata(metadataOverrides);
    setHasLeftHeaderColumn(nextMetadata.hasLeftHeaderColumn ?? false);
    setHighlightedTableCells(nextMetadata.highlightedCells ?? {});
    setMergedTableCells(nextMetadata.mergedCells ?? {});
    setTableColumnWidths(nextMetadata.columnWidths ?? {});
    setTableRowHeights(nextMetadata.rowHeights ?? {});
    setVerticalAlign(nextMetadata.verticalAlign ?? 'top');
    setPendingTableFocus(nextFocus);
    selectTableCell(nextFocus);
    onUpdateBlock(block.id, { body: formatChannelCanvasTableBody(nextRows, nextMetadata) });
  };
  const getSelectedTableCell = () => activeTableCell;
  const getNormalizedSelectedRange = () => {
    const selectedCell = getSelectedTableCell();
    if (!selectedCell) {
      return undefined;
    }

    return normalizeChannelCanvasTableRange(selectedTableRange ?? { end: selectedCell, start: selectedCell });
  };
  const getSelectedTableRowIndexes = () => {
    const normalizedRange = getNormalizedSelectedRange();
    if (!normalizedRange) {
      return [];
    }

    return Array.from(
      { length: normalizedRange.endRowIndex - normalizedRange.startRowIndex + 1 },
      (_, offset) => normalizedRange.startRowIndex + offset,
    );
  };
  const getSelectedTableColumnIndexes = () => {
    const normalizedRange = getNormalizedSelectedRange();
    if (!normalizedRange) {
      return [];
    }

    return Array.from(
      { length: normalizedRange.endColumnIndex - normalizedRange.startColumnIndex + 1 },
      (_, offset) => normalizedRange.startColumnIndex + offset,
    );
  };
  const getMergedCellForRender = (cell: ChannelCanvasTableCellPosition) =>
    mergedTableCells[getChannelCanvasTableCellKey(cell)];
  const isCellCoveredByMerge = (cell: ChannelCanvasTableCellPosition) =>
    Object.entries(mergedTableCells).some(([mergedCellKey, span]) => {
      const [rowIndex, columnIndex] = mergedCellKey.split(':').map(Number);
      const isRootCell = rowIndex === cell.rowIndex && columnIndex === cell.columnIndex;

      return (
        !isRootCell &&
        cell.rowIndex >= rowIndex &&
        cell.rowIndex < rowIndex + span.rowSpan &&
        cell.columnIndex >= columnIndex &&
        cell.columnIndex < columnIndex + span.columnSpan
      );
    });
  const startTableColumnResize = (columnIndex: number, event: PointerEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startWidth = getTableColumnWidth(columnIndex);
    let nextWidth = startWidth;
    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      nextWidth = Math.max(minimumChannelCanvasTableColumnWidth, startWidth + moveEvent.clientX - startX);
      setTableColumnWidths((current) => ({ ...current, [columnIndex]: nextWidth }));
    };
    const handlePointerUp = () => {
      document.removeEventListener('pointermove', handlePointerMove);
      const nextColumnWidths = { ...tableColumnWidths, [columnIndex]: nextWidth };
      setTableColumnWidths(nextColumnWidths);
      onUpdateBlock(block.id, {
        body: formatChannelCanvasTableBody(
          tableRows,
          getPersistableTableMetadata({ columnWidths: nextColumnWidths }),
        ),
      });
    };

    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp, { once: true });
  };
  const startTableRowResize = (rowIndex: number, event: PointerEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const startY = event.clientY;
    const startHeight = getTableRowHeight(rowIndex);
    let nextHeight = startHeight;
    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      nextHeight = Math.max(minimumChannelCanvasTableRowHeight, startHeight + moveEvent.clientY - startY);
      setTableRowHeights((current) => ({ ...current, [rowIndex]: nextHeight }));
    };
    const handlePointerUp = () => {
      document.removeEventListener('pointermove', handlePointerMove);
      const nextRowHeights = { ...tableRowHeights, [rowIndex]: nextHeight };
      setTableRowHeights(nextRowHeights);
      onUpdateBlock(block.id, {
        body: formatChannelCanvasTableBody(tableRows, getPersistableTableMetadata({ rowHeights: nextRowHeights })),
      });
    };

    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp, { once: true });
  };
  const startTableWidthResize = (event: PointerEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startWidth = tableWidth ?? defaultChannelCanvasTableWidth;
    let nextWidth = startWidth;
    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      nextWidth = Math.max(minimumChannelCanvasTableWidth, startWidth + moveEvent.clientX - startX);
      setTableWidth(nextWidth);
    };
    const handlePointerUp = () => {
      document.removeEventListener('pointermove', handlePointerMove);
      const nextMetadata = getPersistableTableMetadata({ tableWidth: nextWidth });
      setTableWidth(nextMetadata.tableWidth);
      onUpdateBlock(block.id, { body: formatChannelCanvasTableBody(tableRows, nextMetadata) });
    };

    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp, { once: true });
  };
  const insertTableRowAt = (rowIndex: number, focusColumnIndex?: number) => {
    const selectedCell = getSelectedTableCell();
    if (!selectedCell) {
      return;
    }

    const nextRows = tableRows.map((row) => [...row]);
    nextRows.splice(rowIndex, 0, Array.from({ length: tableColumnCount }, () => ''));
    commitTableRows(nextRows, { columnIndex: focusColumnIndex ?? selectedCell.columnIndex, rowIndex });
  };
  const insertTableRowAfter = (rowIndex: number, focusColumnIndex?: number) => {
    insertTableRowAt(rowIndex + 1, focusColumnIndex);
  };
  const deleteCurrentTableRow = () => {
    const selectedCell = getSelectedTableCell();
    const selectedRowIndexes = getSelectedTableRowIndexes();
    if (!selectedCell || selectedRowIndexes.length === 0) {
      return;
    }

    const deletedRowIndexes = new Set(selectedRowIndexes);
    const firstDeletedRowIndex = Math.min(...selectedRowIndexes);
    const nextRows = tableRows.filter((_, rowIndex) => !deletedRowIndexes.has(rowIndex));
    commitTableRows(nextRows, {
      columnIndex: selectedCell.columnIndex,
      rowIndex: Math.min(firstDeletedRowIndex, Math.max(nextRows.length - 1, 0)),
    });
  };
  const copyCurrentTableRow = () => {
    const selectedRowIndexes = getSelectedTableRowIndexes();
    if (selectedRowIndexes.length === 0) {
      return;
    }

    setTableClipboard({
      kind: 'row',
      rows: selectedRowIndexes.map((rowIndex) =>
        Array.from({ length: tableColumnCount }, (_, columnIndex) => tableRows[rowIndex]?.[columnIndex] ?? ''),
      ),
    });
    setTableClipboardStatus(selectedRowIndexes.length > 1 ? '已复制多行' : '已复制行');
  };
  const cutCurrentTableRow = () => {
    copyCurrentTableRow();
    deleteCurrentTableRow();
  };
  const pasteTableRowBelow = () => {
    const selectedCell = getSelectedTableCell();
    const clipboard = tableClipboard;
    if (!selectedCell || clipboard?.kind !== 'row') {
      return;
    }

    const nextRows = tableRows.map((row) => [...row]);
    const nextRowIndex = selectedCell.rowIndex + 1;
    const pastedRows = clipboard.rows.map((row) =>
      Array.from({ length: tableColumnCount }, (_, columnIndex) => row[columnIndex] ?? ''),
    );
    nextRows.splice(nextRowIndex, 0, ...pastedRows);
    commitTableRows(nextRows, { columnIndex: selectedCell.columnIndex, rowIndex: nextRowIndex });
  };
  const insertTableColumnAt = (columnIndex: number) => {
    const selectedCell = getSelectedTableCell();
    if (!selectedCell) {
      return;
    }

    const nextRows = tableRows.map((row) => {
      const nextRow = [...row];
      nextRow.splice(columnIndex, 0, '');
      return nextRow;
    });
    commitTableRows(nextRows, { columnIndex, rowIndex: selectedCell.rowIndex });
  };
  const insertTableColumnAfter = () => {
    const selectedCell = getSelectedTableCell();
    if (!selectedCell) {
      return;
    }

    insertTableColumnAt(selectedCell.columnIndex + 1);
  };
  const deleteCurrentTableColumn = () => {
    const selectedCell = getSelectedTableCell();
    const selectedColumnIndexes = getSelectedTableColumnIndexes();
    if (!selectedCell || selectedColumnIndexes.length === 0) {
      return;
    }

    const deletedColumnIndexes = new Set(selectedColumnIndexes);
    const firstDeletedColumnIndex = Math.min(...selectedColumnIndexes);
    const nextRows = tableRows.map((row) => row.filter((_, columnIndex) => !deletedColumnIndexes.has(columnIndex)));
    const nextColumnCount = Math.max(1, ...nextRows.map((row) => row.length));
    commitTableRows(nextRows, {
      columnIndex: Math.min(firstDeletedColumnIndex, Math.max(nextColumnCount - 1, 0)),
      rowIndex: selectedCell.rowIndex,
    });
  };
  const copyCurrentTableColumn = () => {
    const selectedColumnIndexes = getSelectedTableColumnIndexes();
    if (selectedColumnIndexes.length === 0) {
      return;
    }

    setTableClipboard({
      columns: selectedColumnIndexes.map((columnIndex) => tableRows.map((row) => row[columnIndex] ?? '')),
      kind: 'column',
    });
    setTableClipboardStatus(selectedColumnIndexes.length > 1 ? '已复制多列' : '已复制列');
  };
  const cutCurrentTableColumn = () => {
    copyCurrentTableColumn();
    deleteCurrentTableColumn();
  };
  const pasteTableColumnRight = () => {
    const selectedCell = getSelectedTableCell();
    const clipboard = tableClipboard;
    if (!selectedCell || clipboard?.kind !== 'column') {
      return;
    }

    const nextColumnIndex = selectedCell.columnIndex + 1;
    const nextRows = tableRows.map((row, rowIndex) => {
      const nextRow = [...row];
      clipboard.columns.forEach((column, columnOffset) => {
        nextRow.splice(nextColumnIndex + columnOffset, 0, column[rowIndex] ?? '');
      });
      return nextRow;
    });
    commitTableRows(nextRows, { columnIndex: nextColumnIndex, rowIndex: selectedCell.rowIndex });
  };
  const mergeSelectedTableCells = () => {
    const normalizedRange = getNormalizedSelectedRange();
    if (!normalizedRange) {
      return;
    }

    const rowSpan = normalizedRange.endRowIndex - normalizedRange.startRowIndex + 1;
    const columnSpan = normalizedRange.endColumnIndex - normalizedRange.startColumnIndex + 1;
    if (rowSpan <= 1 && columnSpan <= 1) {
      return;
    }

    const nextRows = tableRows.map((row) => [...row]);
    const mergedValue = nextRows
      .slice(normalizedRange.startRowIndex, normalizedRange.endRowIndex + 1)
      .flatMap((row) => row.slice(normalizedRange.startColumnIndex, normalizedRange.endColumnIndex + 1))
      .map((cell) => cell.trim())
      .filter(Boolean)
      .join(' ');

    for (let rowIndex = normalizedRange.startRowIndex; rowIndex <= normalizedRange.endRowIndex; rowIndex += 1) {
      for (let columnIndex = normalizedRange.startColumnIndex; columnIndex <= normalizedRange.endColumnIndex; columnIndex += 1) {
        nextRows[rowIndex][columnIndex] =
          rowIndex === normalizedRange.startRowIndex && columnIndex === normalizedRange.startColumnIndex ? mergedValue : '';
      }
    }
    const nextMergedCells = {
      [getChannelCanvasTableCellKey({
        columnIndex: normalizedRange.startColumnIndex,
        rowIndex: normalizedRange.startRowIndex,
      })]: {
        columnSpan,
        rowSpan,
      },
    };
    commitTableRows(
      nextRows,
      {
        columnIndex: normalizedRange.startColumnIndex,
        rowIndex: normalizedRange.startRowIndex,
      },
      { mergedCells: nextMergedCells },
    );
  };
  const splitCurrentTableCell = () => {
    const selectedCell = getSelectedTableCell();
    if (!selectedCell) {
      return;
    }

    const cellValue = tableRows[selectedCell.rowIndex]?.[selectedCell.columnIndex] ?? '';
    const parts = cellValue.split(/\s+/).filter(Boolean);
    const nextRows = tableRows.map((row) => [...row]);
    const nextMergedCells = { ...mergedTableCells };
    delete nextMergedCells[getChannelCanvasTableCellKey(selectedCell)];
    if (parts.length <= 1) {
      nextRows.forEach((row) => row.splice(selectedCell.columnIndex + 1, 0, ''));
    } else {
      while ((nextRows[selectedCell.rowIndex]?.length ?? 0) < selectedCell.columnIndex + parts.length) {
        nextRows.forEach((row) => row.push(''));
      }
      parts.forEach((part, partIndex) => {
        nextRows[selectedCell.rowIndex][selectedCell.columnIndex + partIndex] = part;
      });
    }
    commitTableRows(nextRows, selectedCell, { mergedCells: nextMergedCells });
  };
  const setCurrentRowAsHeader = () => {
    const selectedCell = getSelectedTableCell();
    if (!selectedCell || selectedCell.rowIndex === 0) {
      return;
    }

    const nextRows = tableRows.map((row) => [...row]);
    const [headerRow] = nextRows.splice(selectedCell.rowIndex, 1);
    nextRows.unshift(headerRow);
    commitTableRows(nextRows, { columnIndex: selectedCell.columnIndex, rowIndex: 0 });
  };
  const transposeTable = () => {
    const selectedCell = getSelectedTableCell();
    const nextRows = transposeChannelCanvasTableRows(tableRows);
    commitTableRows(nextRows, {
      columnIndex: selectedCell?.rowIndex ?? 0,
      rowIndex: selectedCell?.columnIndex ?? 0,
    });
  };
  const createTrendChartFromSelection = () => {
    const normalizedRange = getNormalizedSelectedRange();
    if (!normalizedRange) {
      return;
    }

    const values: number[] = [];
    for (let rowIndex = normalizedRange.startRowIndex; rowIndex <= normalizedRange.endRowIndex; rowIndex += 1) {
      for (let columnIndex = normalizedRange.startColumnIndex; columnIndex <= normalizedRange.endColumnIndex; columnIndex += 1) {
        const numericValue = Number.parseFloat(tableRows[rowIndex]?.[columnIndex] ?? '');
        if (Number.isFinite(numericValue)) {
          values.push(numericValue);
        }
      }
    }
    setTrendChartValues(values.length > 0 ? values : [0]);
  };
  const copyTable = () => {
    setTableClipboard({ kind: 'table', rows: tableRows.map((row) => [...row]) });
    setTableClipboardStatus('已复制表格');
  };
  const applySelectedCellColor = (color: ChannelCanvasTableHighlightColor) => {
    const normalizedRange = getNormalizedSelectedRange();
    if (!normalizedRange) {
      return;
    }

    const nextHighlightedCells = { ...highlightedTableCells };
    for (let rowIndex = normalizedRange.startRowIndex; rowIndex <= normalizedRange.endRowIndex; rowIndex += 1) {
      for (let columnIndex = normalizedRange.startColumnIndex; columnIndex <= normalizedRange.endColumnIndex; columnIndex += 1) {
        nextHighlightedCells[getChannelCanvasTableCellKey({ columnIndex, rowIndex })] = color;
      }
    }
    persistTableMetadata({ highlightedCells: nextHighlightedCells });
    setIsColorPaletteOpen(false);
  };
  const clearSelectedCellColor = () => {
    const normalizedRange = getNormalizedSelectedRange();
    if (!normalizedRange) {
      return;
    }

    const nextHighlightedCells = { ...highlightedTableCells };
    for (let rowIndex = normalizedRange.startRowIndex; rowIndex <= normalizedRange.endRowIndex; rowIndex += 1) {
      for (let columnIndex = normalizedRange.startColumnIndex; columnIndex <= normalizedRange.endColumnIndex; columnIndex += 1) {
        delete nextHighlightedCells[getChannelCanvasTableCellKey({ columnIndex, rowIndex })];
      }
    }
    persistTableMetadata({ highlightedCells: nextHighlightedCells });
    setIsColorPaletteOpen(false);
  };
  const toggleTableFilter = () => {
    setIsFilterActive((current) => {
      const next = !current;
      setTableFilterStatus(next ? '已开启筛选' : '已关闭筛选');
      if (!next) {
        setTableFilterQuery('');
      }
      return next;
    });
  };
  const normalizedTableFilterQuery = tableFilterQuery.trim().toLocaleLowerCase('zh-CN');
  const visibleTableRowEntries = tableRows
    .map((row, rowIndex) => ({ row, rowIndex }))
    .filter(({ row, rowIndex }) => {
      if (rowIndex === 0 || !isFilterActive || normalizedTableFilterQuery.length === 0) {
        return true;
      }

      return row.some((cell) => cell.toLocaleLowerCase('zh-CN').includes(normalizedTableFilterQuery));
    });
  const selectedRangeForRender = selectedTableRange ? normalizeChannelCanvasTableRange(selectedTableRange) : undefined;
  const filteredBodyRowCount = visibleTableRowEntries.filter(({ rowIndex }) => rowIndex > 0).length;
  const totalBodyRowCount = Math.max(0, tableRows.length - 1);
  const isTableEditing = Boolean(activeTableCell);
  const isCellInSelectedRange = (cell: ChannelCanvasTableCellPosition) => {
    if (!selectedRangeForRender) {
      return false;
    }

    return (
      cell.rowIndex >= selectedRangeForRender.startRowIndex &&
      cell.rowIndex <= selectedRangeForRender.endRowIndex &&
      cell.columnIndex >= selectedRangeForRender.startColumnIndex &&
      cell.columnIndex <= selectedRangeForRender.endColumnIndex
    );
  };
  const isTableRowSelected = (rowIndex: number) =>
    Boolean(
      selectedRangeForRender &&
        rowIndex >= selectedRangeForRender.startRowIndex &&
        rowIndex <= selectedRangeForRender.endRowIndex &&
        selectedRangeForRender.startColumnIndex === 0 &&
        selectedRangeForRender.endColumnIndex === tableColumnCount - 1,
    );
  const isTableColumnSelected = (columnIndex: number) =>
    Boolean(
      selectedRangeForRender &&
        columnIndex >= selectedRangeForRender.startColumnIndex &&
        columnIndex <= selectedRangeForRender.endColumnIndex &&
        selectedRangeForRender.startRowIndex === 0 &&
        selectedRangeForRender.endRowIndex === tableRows.length - 1,
    );
  const tableSelectionSummary = (() => {
    if (!selectedRangeForRender) {
      return activeTableCell
        ? `已选第 ${activeTableCell.rowIndex + 1} 行第 ${activeTableCell.columnIndex + 1} 列`
        : '未选择单元格';
    }

    const selectedRowCount = selectedRangeForRender.endRowIndex - selectedRangeForRender.startRowIndex + 1;
    const selectedColumnCount = selectedRangeForRender.endColumnIndex - selectedRangeForRender.startColumnIndex + 1;

    const isExplicitRowSelection = tableSelectionMode === 'row';
    const isExplicitColumnSelection = tableSelectionMode === 'column';

    if (tableSelectionMode === 'table') {
      return '已选整张表格';
    }

    if (isExplicitRowSelection) {
      return `已选 ${selectedRowCount} 行`;
    }

    if (isExplicitColumnSelection) {
      return `已选 ${selectedColumnCount} 列`;
    }

    if (selectedRowCount === 1 && selectedColumnCount === 1) {
      return `已选第 ${selectedRangeForRender.startRowIndex + 1} 行第 ${selectedRangeForRender.startColumnIndex + 1} 列`;
    }

    return `已选 ${selectedRowCount} 行 x ${selectedColumnCount} 列`;
  })();
  const maxTrendValue = Math.max(1, ...(trendChartValues ?? [1]));
  const tableEditorClassName = [
    'slack-canvas-table-editor',
    'responsive',
    isTableEditing ? 'editing' : 'viewing',
    `vertical-${verticalAlign}`,
    hasLeftHeaderColumn ? 'has-row-header' : '',
    isFilterActive ? 'filter-active' : '',
    isSelectingTableRange ? 'selecting-range' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const renderScopedTableToolIcon = (scope: 'column' | 'row', actionIcon: ReactNode) => (
    <span className={`slack-canvas-table-tool-glyph ${scope}`} aria-hidden="true">
      {scope === 'row' ? <Rows3 className="slack-canvas-table-tool-scope" size={18} /> : <Columns3 className="slack-canvas-table-tool-scope" size={18} />}
      <span className="slack-canvas-table-tool-badge">{actionIcon}</span>
    </span>
  );
  const tableToolbarActions: Array<{
    active?: boolean;
    alignAxis?: 'vertical';
    disabled?: boolean;
    icon: ReactNode;
    label: string;
    onClick: () => void;
    separatorAfter?: boolean;
  }> = [
    {
      icon: <ArrowUpFromLine size={17} aria-hidden="true" />,
      label: '在当前行上方插入行',
      onClick: () => {
        const selectedCell = getSelectedTableCell();
        if (selectedCell) {
          insertTableRowAt(selectedCell.rowIndex);
        }
      },
    },
    {
      icon: <ArrowDownFromLine size={17} aria-hidden="true" />,
      label: '在当前行下方插入行',
      onClick: () => {
        const selectedCell = getSelectedTableCell();
        if (selectedCell) {
          insertTableRowAfter(selectedCell.rowIndex);
        }
      },
    },
    {
      icon: renderScopedTableToolIcon('row', <Trash2 size={10} />),
      label: '删除当前行',
      onClick: deleteCurrentTableRow,
      separatorAfter: true,
    },
    { icon: renderScopedTableToolIcon('row', <Scissors size={10} />), label: '剪切当前行', onClick: cutCurrentTableRow },
    { icon: renderScopedTableToolIcon('row', <Copy size={10} />), label: '复制当前行', onClick: copyCurrentTableRow },
    {
      disabled: tableClipboard?.kind !== 'row',
      icon: renderScopedTableToolIcon('row', <Clipboard size={10} />),
      label: '粘贴行到下方',
      onClick: pasteTableRowBelow,
      separatorAfter: true,
    },
    { icon: renderScopedTableToolIcon('column', <Scissors size={10} />), label: '剪切当前列', onClick: cutCurrentTableColumn },
    { icon: renderScopedTableToolIcon('column', <Copy size={10} />), label: '复制当前列', onClick: copyCurrentTableColumn },
    {
      disabled: tableClipboard?.kind !== 'column',
      icon: renderScopedTableToolIcon('column', <Clipboard size={10} />),
      label: '粘贴列到右方',
      onClick: pasteTableColumnRight,
      separatorAfter: true,
    },
    {
      icon: <TableColumnsSplit size={17} aria-hidden="true" />,
      label: '在当前列左侧插入列',
      onClick: () => {
        const selectedCell = getSelectedTableCell();
        if (selectedCell) {
          insertTableColumnAt(selectedCell.columnIndex);
        }
      },
    },
    { icon: <Columns3 size={17} aria-hidden="true" />, label: '在当前列右侧插入列', onClick: insertTableColumnAfter },
    {
      icon: renderScopedTableToolIcon('column', <Trash2 size={10} />),
      label: '删除当前列',
      onClick: deleteCurrentTableColumn,
      separatorAfter: true,
    },
    { icon: <TableCellsMerge size={17} aria-hidden="true" />, label: '合并选中单元格', onClick: mergeSelectedTableCells },
    { icon: <TableCellsSplit size={17} aria-hidden="true" />, label: '分割当前单元格', onClick: splitCurrentTableCell, separatorAfter: true },
    {
      active: verticalAlign === 'top',
      alignAxis: 'vertical',
      icon: <AlignVerticalJustifyStart size={17} aria-hidden="true" />,
      label: '单元格内容靠上',
      onClick: () => persistTableMetadata({ verticalAlign: 'top' }),
    },
    {
      active: verticalAlign === 'middle',
      alignAxis: 'vertical',
      icon: <AlignVerticalJustifyCenter size={17} aria-hidden="true" />,
      label: '单元格内容垂直居中',
      onClick: () => persistTableMetadata({ verticalAlign: 'middle' }),
    },
    {
      active: verticalAlign === 'bottom',
      alignAxis: 'vertical',
      icon: <AlignVerticalJustifyEnd size={17} aria-hidden="true" />,
      label: '单元格内容靠下',
      onClick: () => persistTableMetadata({ verticalAlign: 'bottom' }),
      separatorAfter: true,
    },
    { icon: <PanelTop size={17} aria-hidden="true" />, label: '设置当前行为标题行', onClick: setCurrentRowAsHeader },
    {
      active: hasLeftHeaderColumn,
      icon: <PanelLeft size={17} aria-hidden="true" />,
      label: '设置最左列为标题列',
      onClick: () => persistTableMetadata({ hasLeftHeaderColumn: !hasLeftHeaderColumn }),
      separatorAfter: true,
    },
    { active: isFilterActive, icon: <ListFilter size={17} aria-hidden="true" />, label: '筛选', onClick: toggleTableFilter },
    { icon: <ArrowUpDown size={17} aria-hidden="true" />, label: '转置表格', onClick: transposeTable },
    {
      icon: <ChartNoAxesCombined size={17} aria-hidden="true" />,
      label: '根据选中序列创建趋势图',
      onClick: createTrendChartFromSelection,
      separatorAfter: true,
    },
    { icon: <Table2 size={17} aria-hidden="true" />, label: '复制表格', onClick: copyTable },
    {
      icon: (
        <>
          <PaintBucket size={17} aria-hidden="true" />
          <ChevronDown className="slack-canvas-table-toolbar-chevron" size={11} aria-hidden="true" />
        </>
      ),
      label: '设置选中单元格底色',
      onClick: () => setIsColorPaletteOpen((current) => !current),
    },
    {
      disabled: !onDeleteBlock,
      icon: <Grid2x2X size={17} aria-hidden="true" />,
      label: '删除表格',
      onClick: () => onDeleteBlock?.(block.id),
    },
  ];
  const renderReadOnlyTable = (variant: string) => (
    <table aria-label={`表格：${blockTitle}`} className={`slack-canvas-table-readonly ${variant}`}>
      <colgroup>
        {Array.from({ length: tableColumnCount }, (_, columnIndex) => (
          <col
            data-table-column-index={columnIndex}
            key={`${block.id}-${variant}-table-column-width-${columnIndex}`}
            style={{ width: `${getTableColumnWidth(columnIndex)}px` }}
          />
        ))}
      </colgroup>
      <tbody>
        {visibleTableRowEntries.map(({ row, rowIndex }) => (
          <tr
            className={rowIndex === 0 ? 'header-row' : undefined}
            data-table-row-index={rowIndex}
            key={`${block.id}-${variant}-table-row-${rowIndex}`}
            style={{ height: `${getTableRowHeight(rowIndex)}px` }}
          >
            {Array.from({ length: tableColumnCount }, (_, columnIndex) => {
              const cell = row[columnIndex] ?? '';
              const cellPosition = { columnIndex, rowIndex };
              if (isCellCoveredByMerge(cellPosition)) {
                return null;
              }
              const CellTag = rowIndex === 0 || (hasLeftHeaderColumn && columnIndex === 0) ? 'th' : 'td';
              const cellKey = getChannelCanvasTableCellKey(cellPosition);
              const mergedCell = getMergedCellForRender(cellPosition);
              const highlightColor = highlightedTableCells[cellKey];
              const cellClassName = [
                'slack-canvas-table-data-cell',
                rowIndex === 0 ? 'column-header-cell' : '',
                hasLeftHeaderColumn && columnIndex === 0 ? 'row-header-cell' : '',
                highlightColor ? `highlight-${highlightColor}` : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <CellTag
                  className={cellClassName}
                  colSpan={mergedCell?.columnSpan}
                  key={`${block.id}-${variant}-table-cell-${rowIndex}-${columnIndex}`}
                  rowSpan={mergedCell?.rowSpan}
                >
                  <div className="slack-canvas-table-readonly-cell">{cell || '\u00a0'}</div>
                </CellTag>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div
      className={tableEditorClassName}
      onFocus={onSelect}
      onPointerDown={onSelect}
      ref={tableEditorRef}
      style={tableWidth ? ({ '--slack-canvas-table-width': `${tableWidth}px` } as CSSProperties) : undefined}
    >
      {isTableEditing ? (
        <div className="slack-canvas-table-toolbar responsive" role="toolbar" aria-label={`表格工具：${blockTitle}`}>
          {tableToolbarActions.map((action) => (
            <Fragment key={action.label}>
              <button
                aria-label={`${action.label}：${blockTitle}`}
                aria-pressed={action.active}
                data-align-axis={action.alignAxis}
                disabled={action.disabled}
                onClick={action.onClick}
                onMouseDown={(event) => event.preventDefault()}
                title={action.label}
                type="button"
              >
                {action.icon}
              </button>
              {action.separatorAfter ? <span className="slack-canvas-table-toolbar-separator" aria-hidden="true" /> : null}
            </Fragment>
          ))}
        </div>
      ) : null}
      {isColorPaletteOpen ? (
        <div className="slack-canvas-table-color-palette" role="menu" aria-label={`表格底色：${blockTitle}`}>
          <button
            aria-label={`清除底色：${blockTitle}`}
            className="slack-canvas-table-color-swatch clear"
            onClick={clearSelectedCellColor}
            onMouseDown={(event) => event.preventDefault()}
            title="清除底色"
            type="button"
          >
            <span>清除</span>
          </button>
          {channelCanvasTableHighlightColorOptions.map((option) => (
            <button
              aria-label={`设置底色为${option.label}：${blockTitle}`}
              className={`slack-canvas-table-color-swatch ${option.color}`}
              key={option.color}
              onClick={() => applySelectedCellColor(option.color)}
              onMouseDown={(event) => event.preventDefault()}
              title={option.label}
              type="button"
            >
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      ) : null}
      <span className="slack-canvas-table-status" role="status" aria-label="表格复制状态">
        {tableClipboardStatus}
      </span>
      <span className="slack-canvas-table-status" role="status" aria-label="表格筛选状态">
        {tableFilterStatus}
      </span>
      <span className="slack-canvas-table-status" role="status" aria-label="表格选区">
        {tableSelectionSummary}
      </span>
      {isFilterActive && isTableEditing ? (
        <div className="slack-canvas-table-filter-bar">
          <Search size={15} aria-hidden="true" />
          <input
            aria-label={`筛选表格：${blockTitle}`}
            className="slack-canvas-table-filter-input"
            onChange={(event) => setTableFilterQuery(event.target.value)}
            placeholder="输入关键词筛选行"
            type="text"
            value={tableFilterQuery}
          />
          <span className="slack-canvas-table-filter-count" role="status" aria-label="表格筛选结果">
            显示 {filteredBodyRowCount} / {totalBodyRowCount} 行
          </span>
          {tableFilterQuery ? (
            <button
              aria-label={`清空筛选：${blockTitle}`}
              className="slack-canvas-table-filter-clear"
              onClick={() => setTableFilterQuery('')}
              onMouseDown={(event) => event.preventDefault()}
              title="清空筛选"
              type="button"
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}
      {!isTableEditing ? (
        <div className="slack-canvas-table-view-actions">
          <button
            aria-label={`最大化表格：${blockTitle}`}
            onClick={() => setIsTableMaximized(true)}
            onMouseDown={(event) => event.preventDefault()}
            title="最大化表格"
            type="button"
          >
            <Maximize2 size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}
      <div className="slack-canvas-table-viewport">
        <table aria-label={`表格：${blockTitle}`} onPointerLeave={stopTableRangeSelection} onPointerUp={stopTableRangeSelection}>
        <colgroup>
          {isTableEditing ? <col className="slack-canvas-table-row-number-col" /> : null}
          {Array.from({ length: tableColumnCount }, (_, columnIndex) => (
            <col
              data-table-column-index={columnIndex}
              key={`${block.id}-table-column-width-${columnIndex}`}
              style={{ width: `${getTableColumnWidth(columnIndex)}px` }}
            />
          ))}
        </colgroup>
        {isTableEditing ? (
          <thead>
            <tr className="slack-canvas-table-column-selector-row">
              <th className="slack-canvas-table-selector-cell slack-canvas-table-corner-selector" scope="col">
                <button
                  aria-label={`选择整张表格：${blockTitle}`}
                  onClick={selectEntireTable}
                  onMouseDown={(event) => event.preventDefault()}
                  title="选择整张表格"
                  type="button"
                >
                  <Table2 size={14} aria-hidden="true" />
                </button>
              </th>
              {Array.from({ length: tableColumnCount }, (_, columnIndex) => (
                <th
                  className={`slack-canvas-table-selector-cell${isTableColumnSelected(columnIndex) ? ' selected' : ''}`}
                  key={`${block.id}-table-column-selector-${columnIndex}`}
                  scope="col"
                >
                  <button
                    aria-label={`选择第 ${columnIndex + 1} 列：${blockTitle}`}
                    onClick={() => selectTableColumn(columnIndex)}
                    onMouseDown={(event) => event.preventDefault()}
                    title={`选择第 ${columnIndex + 1} 列`}
                    type="button"
                  >
                    <Columns3 size={12} aria-hidden="true" />
                    <span>{columnIndex + 1}</span>
                  </button>
                  <span
                    aria-label={`调整第 ${columnIndex + 1} 列宽度：${blockTitle}`}
                    className="slack-canvas-table-column-resize-handle"
                    onPointerDown={(event) => startTableColumnResize(columnIndex, event)}
                    role="separator"
                    tabIndex={0}
                  />
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {visibleTableRowEntries.map(({ row, rowIndex }) => (
            <tr
              className={rowIndex === 0 ? 'header-row' : undefined}
              data-table-row-index={rowIndex}
              key={`${block.id}-table-row-${rowIndex}`}
              style={{ height: `${getTableRowHeight(rowIndex)}px` }}
            >
              {isTableEditing ? (
                <th className={`slack-canvas-table-selector-cell${isTableRowSelected(rowIndex) ? ' selected' : ''}`} scope="row">
                  <button
                    aria-label={`选择第 ${rowIndex + 1} 行：${blockTitle}`}
                    onClick={() => selectTableRow(rowIndex)}
                    onMouseDown={(event) => event.preventDefault()}
                    title={`选择第 ${rowIndex + 1} 行`}
                    type="button"
                  >
                    <Rows3 size={12} aria-hidden="true" />
                    <span>{rowIndex + 1}</span>
                  </button>
                  <span
                    aria-label={`调整第 ${rowIndex + 1} 行高度：${blockTitle}`}
                    className="slack-canvas-table-row-resize-handle"
                    onPointerDown={(event) => startTableRowResize(rowIndex, event)}
                    role="separator"
                    tabIndex={0}
                  />
                </th>
              ) : null}
              {Array.from({ length: tableColumnCount }, (_, columnIndex) => {
                const cell = row[columnIndex] ?? '';
                const cellPosition = { columnIndex, rowIndex };
                if (isCellCoveredByMerge(cellPosition)) {
                  return null;
                }
                const CellTag = rowIndex === 0 || (hasLeftHeaderColumn && columnIndex === 0) ? 'th' : 'td';
                const cellKey = getChannelCanvasTableCellKey(cellPosition);
                const mergedCell = getMergedCellForRender(cellPosition);
                const highlightColor = highlightedTableCells[cellKey];
                const cellClassName = [
                  'slack-canvas-table-data-cell',
                  rowIndex === 0 ? 'column-header-cell' : '',
                  hasLeftHeaderColumn && columnIndex === 0 ? 'row-header-cell' : '',
                  isCellInSelectedRange(cellPosition) ? 'selected' : '',
                  highlightColor ? `highlight-${highlightColor}` : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <CellTag
                    className={cellClassName}
                    colSpan={mergedCell?.columnSpan}
                    data-table-column-index={columnIndex}
                    data-table-row-index={rowIndex}
                    key={`${block.id}-table-cell-${rowIndex}-${columnIndex}`}
                    rowSpan={mergedCell?.rowSpan}
                  >
                    <textarea
                      aria-label={`表格单元格：第 ${rowIndex + 1} 行第 ${columnIndex + 1} 列`}
                      onChange={(event) => updateTableCell(rowIndex, columnIndex, event.target.value, event.currentTarget)}
                      onInput={(event) => resizeTableTextarea(event.currentTarget)}
                      onKeyDown={(event) => handleTableCellKeyDown(event, cellPosition)}
                      onFocus={() => {
                        if (skipNextFocusSelectionRef.current) {
                          skipNextFocusSelectionRef.current = false;
                          return;
                        }

                        onSelect?.();
                        selectTableCell(cellPosition);
                      }}
                      onMouseDown={(event) => {
                        if (isSelectingTableRangeRef.current) {
                          return;
                        }

                        startTableRangeSelection(cellPosition, event);
                      }}
                      onPointerDown={(event) => startTableRangeSelection(cellPosition, event)}
                      onPointerEnter={() => {
                        if (!isSelectingTableRangeRef.current) {
                          return;
                        }

                        selectTableCell(cellPosition, true, tableSelectionAnchorRef.current);
                      }}
                      onPointerUp={stopTableRangeSelection}
                      ref={(element) => {
                        tableInputRefs.current[rowIndex] = tableInputRefs.current[rowIndex] ?? [];
                        tableInputRefs.current[rowIndex][columnIndex] = element;
                        resizeTableTextarea(element);
                      }}
                      rows={1}
                      value={cell}
                    />
                  </CellTag>
                );
              })}
            </tr>
          ))}
        </tbody>
        </table>
      </div>
      <span
        aria-label={`调整表格宽度：${blockTitle}`}
        className="slack-canvas-table-width-resize-handle"
        onPointerDown={startTableWidthResize}
        role="separator"
        tabIndex={0}
      />
      {trendChartValues ? (
        <svg
          aria-label={`表格趋势图：${blockTitle}`}
          className="slack-canvas-table-trend-chart"
          role="img"
          viewBox="0 0 180 56"
        >
          {trendChartValues.map((value, index) => {
            const barHeight = Math.max(4, (value / maxTrendValue) * 42);
            const x = 12 + index * 24;
            const y = 48 - barHeight;

            return <rect height={barHeight} key={`${value}-${index}`} rx="2" width="14" x={x} y={y} />;
          })}
        </svg>
      ) : null}
      {isTableMaximized && typeof document !== 'undefined'
        ? createPortal(
        <div
          aria-label={`表格最大化：${blockTitle}`}
          aria-modal="true"
          className="slack-canvas-table-maximized-layer"
          role="dialog"
          style={tableWidth ? ({ '--slack-canvas-table-width': `${tableWidth}px` } as CSSProperties) : undefined}
        >
          <header className="slack-canvas-table-maximized-header">
            <div>
              <span>表格预览</span>
              <strong>{blockTitle}</strong>
            </div>
            <button
              aria-label={`退出表格最大化：${blockTitle}`}
              onClick={() => setIsTableMaximized(false)}
              type="button"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </header>
          <div className="slack-canvas-table-maximized-viewport">{renderReadOnlyTable('maximized')}</div>
        </div>,
          document.body,
        )
        : null}
    </div>
  );
}

function ChannelCanvasListBlockEditor({
  block,
  listItems,
  lists,
  onCreateList,
  onCreateItem,
  onUpdateBlock,
  onUpdateList,
  onUpdateItem,
}: {
  block: ChannelCanvasBlock;
  listItems: ChannelListItem[];
  lists: ChannelList[];
  onCreateList: () => string | undefined;
  onCreateItem: (listId: string) => string | undefined;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateList: (listId: string, patch: ChannelListPatch) => void;
  onUpdateItem: (itemId: string, patch: ChannelListItemPatch) => void;
}) {
  const [isFieldFormOpen, setIsFieldFormOpen] = useState(false);
  const [activeFieldMenuId, setActiveFieldMenuId] = useState<string | null>(null);
  const [deleteFieldCandidate, setDeleteFieldCandidate] = useState<ChannelList['fields'][number] | undefined>();
  const [editFieldCandidate, setEditFieldCandidate] = useState<ChannelList['fields'][number] | undefined>();
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<ChannelListFieldType>('text');
  const [fieldFormError, setFieldFormError] = useState<string | undefined>();
  const [editFieldLabel, setEditFieldLabel] = useState('');
  const [editFieldType, setEditFieldType] = useState<ChannelListFieldType>('text');
  const [editFieldOptions, setEditFieldOptions] = useState('');
  const [editFieldError, setEditFieldError] = useState<string | undefined>();
  const [pendingTitleFocusListId, setPendingTitleFocusListId] = useState<string | undefined>();
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const activeLists = lists.filter((list) => list.status === 'active');
  const referencedListId = getChannelCanvasListRefId(block.body);
  const selectedList =
    lists.find((list) => list.id === referencedListId) ?? activeLists[0] ?? lists[0];
  const selectedListTitle = selectedList?.title.trim() || '未命名 List';
  const selectedListItems = selectedList
    ? listItems
        .filter((item) => item.listId === selectedList.id && item.status !== 'archived')
        .sort((left, right) => left.order - right.order || left.createdAt.localeCompare(right.createdAt))
    : [];
  const primaryField = selectedList ? getChannelListPrimaryField(selectedList) : undefined;
  const editableFields = selectedList ? selectedList.fields.filter((field) => field.id !== primaryField?.id) : [];
  const tableColumnCount = editableFields.length + 3;

  const closeFieldMenu = useCallback(() => {
    setActiveFieldMenuId(null);
  }, []);

  useEffect(() => {
    if (!activeFieldMenuId) {
      return;
    }

    const handleDocumentPointerDown = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) {
        return;
      }
      if (target.closest('.slack-canvas-list-embed-column-header, .slack-canvas-list-embed-column-menu')) {
        return;
      }

      closeFieldMenu();
    };

    document.addEventListener('pointerdown', handleDocumentPointerDown, true);

    return () => {
      document.removeEventListener('pointerdown', handleDocumentPointerDown, true);
    };
  }, [activeFieldMenuId, closeFieldMenu]);

  useEffect(() => {
    if (!selectedList || selectedList.id !== pendingTitleFocusListId || !titleInputRef.current) {
      return;
    }

    titleInputRef.current.focus();
    titleInputRef.current.select();
    setPendingTitleFocusListId(undefined);
  }, [pendingTitleFocusListId, selectedList]);

  const resetEditFieldState = () => {
    setEditFieldCandidate(undefined);
    setEditFieldLabel('');
    setEditFieldType('text');
    setEditFieldOptions('');
    setEditFieldError(undefined);
  };

  const openEditFieldDialog = (field: ChannelList['fields'][number]) => {
    setEditFieldCandidate(field);
    setEditFieldLabel(field.label);
    setEditFieldType(field.type);
    setEditFieldOptions(getChannelListFieldOptionsText(field));
    setEditFieldError(undefined);
    setDeleteFieldCandidate(undefined);
    setIsFieldFormOpen(false);
    setFieldFormError(undefined);
    closeFieldMenu();
  };

  const handleTitleChange = (item: ChannelListItem, value: string) => {
    onUpdateItem(item.id, {
      fieldValues: primaryField ? { [primaryField.id]: value } : undefined,
      title: value,
    });
  };

  const handleListTitleChange = (value: string) => {
    if (!selectedList) {
      return;
    }

    onUpdateList(selectedList.id, { title: value });
  };

  const handleAddItem = () => {
    if (selectedList) {
      closeFieldMenu();
      onCreateItem(selectedList.id);
    }
  };

  const handleCreateList = () => {
    closeFieldMenu();
    resetEditFieldState();
    setDeleteFieldCandidate(undefined);
    setFieldFormError(undefined);
    setIsFieldFormOpen(false);

    const listId = onCreateList();
    if (!listId) {
      return;
    }

    setPendingTitleFocusListId(listId);
    onUpdateBlock(block.id, { body: serializeChannelCanvasListRef(listId) });
  };

  const handleListEmbedPointerDown = (event: PointerEvent<HTMLElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    if (target.closest('.slack-canvas-list-embed-column-header, .slack-canvas-list-embed-column-menu')) {
      return;
    }

    closeFieldMenu();
  };

  const handleAddField = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedList) {
      return;
    }

    const label = newFieldLabel.trim();
    if (!label) {
      setFieldFormError('请输入列名称');
      return;
    }
    if (selectedList.fields.some((field) => field.label.trim().toLowerCase() === label.toLowerCase())) {
      setFieldFormError('列名称已存在');
      return;
    }

    const field = createChannelListField(label, newFieldType, selectedList.fields);
    onUpdateList(selectedList.id, { fields: [...selectedList.fields, field] });
    setNewFieldLabel('');
    setNewFieldType('text');
    setFieldFormError(undefined);
    setIsFieldFormOpen(false);
  };

  const handleEditFieldTypeChange = (type: ChannelListFieldType) => {
    setEditFieldType(type);
    setEditFieldError(undefined);

    if (channelListFieldTypeHasOptions(type) && !editFieldOptions.trim()) {
      setEditFieldOptions((channelListDefaultFieldOptions[type] ?? []).join('\n'));
    }
  };

  const handleSaveEditedField = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedList || !editFieldCandidate) {
      return;
    }

    const label = editFieldLabel.trim();
    if (!label) {
      setEditFieldError('请输入列名称');
      return;
    }
    if (
      selectedList.fields.some(
        (field) => field.id !== editFieldCandidate.id && field.label.trim().toLowerCase() === label.toLowerCase(),
      )
    ) {
      setEditFieldError('列名称已存在');
      return;
    }

    const options = channelListFieldTypeHasOptions(editFieldType)
      ? parseChannelListFieldOptions(editFieldOptions)
      : undefined;
    if (channelListFieldTypeHasOptions(editFieldType) && options?.length === 0) {
      setEditFieldError('请至少保留一个选项');
      return;
    }

    const nextFields = selectedList.fields.map((field) => {
      if (field.id !== editFieldCandidate.id) {
        return field;
      }

      const nextField: ChannelList['fields'][number] = {
        ...field,
        label,
        type: editFieldType,
      };
      if (options) {
        nextField.options = options;
      } else {
        delete nextField.options;
      }

      return nextField;
    });

    onUpdateList(selectedList.id, { fields: nextFields });
    resetEditFieldState();
  };

  const handleDeleteField = (fieldId: string) => {
    if (!selectedList || fieldId === primaryField?.id) {
      return;
    }

    onUpdateList(selectedList.id, { fields: selectedList.fields.filter((field) => field.id !== fieldId) });
    setDeleteFieldCandidate(undefined);
    closeFieldMenu();
  };

  if (lists.length === 0) {
    return (
      <section className="slack-canvas-list-embed empty" role="region" aria-label="文档 List：空">
        <p className="empty-note">当前频道还没有可插入的 List。</p>
        <button
          aria-label="新建 List：空"
          className="slack-canvas-list-embed-add-field"
          onClick={handleCreateList}
          type="button"
        >
          <Plus aria-hidden="true" size={14} />
          新建 List
        </button>
      </section>
    );
  }

  if (!selectedList) {
    return null;
  }

  return (
    <section
      className="slack-canvas-list-embed"
      role="region"
      aria-label={`文档 List：${selectedListTitle}`}
      onPointerDown={handleListEmbedPointerDown}
    >
      <div className="slack-canvas-list-embed-header">
        <div>
          <span>List</span>
          <input
            aria-label="文档 List 名称"
            className="slack-canvas-list-embed-title-input"
            onChange={(event) => handleListTitleChange(event.target.value)}
            placeholder="未命名表格"
            ref={titleInputRef}
            value={selectedList.title}
          />
          <small>{selectedListItems.length} 项</small>
        </div>
        <label>
          <span>选择文档 List</span>
          <select
            aria-label="选择文档 List"
            onChange={(event) => {
              resetEditFieldState();
              setDeleteFieldCandidate(undefined);
              closeFieldMenu();
              onUpdateBlock(block.id, { body: serializeChannelCanvasListRef(event.target.value) });
            }}
            value={selectedList.id}
          >
            {lists.map((list) => {
              const listTitle = list.title.trim() || '未命名 List';

              return (
                <option key={list.id} value={list.id}>
                  {listTitle}
                </option>
              );
            })}
          </select>
        </label>
        <button
          aria-label={`新建 List：${selectedListTitle}`}
          className="slack-canvas-list-embed-add-field"
          onClick={handleCreateList}
          type="button"
        >
          <Plus aria-hidden="true" size={14} />
          新建 List
        </button>
        <button
          aria-expanded={isFieldFormOpen}
          aria-label={`添加列：${selectedListTitle}`}
          className="slack-canvas-list-embed-add-field"
          onClick={() => {
            setFieldFormError(undefined);
            setDeleteFieldCandidate(undefined);
            resetEditFieldState();
            closeFieldMenu();
            setIsFieldFormOpen((isOpen) => !isOpen);
          }}
          type="button"
        >
          <Plus aria-hidden="true" size={14} />
          添加列
        </button>
      </div>
      {isFieldFormOpen ? (
        <form className="slack-canvas-list-embed-field-form" onSubmit={handleAddField}>
          <label>
            <span>列名称</span>
            <input
              aria-label="文档 List 列名称"
              autoFocus
              onChange={(event) => {
                setNewFieldLabel(event.target.value);
                setFieldFormError(undefined);
              }}
              placeholder="例如：预算状态"
              value={newFieldLabel}
            />
          </label>
          <label>
            <span>列类型</span>
            <select
              aria-label="文档 List 列类型"
              onChange={(event) => setNewFieldType(event.target.value as ChannelListFieldType)}
              value={newFieldType}
            >
              {channelListFieldTypeOptions.map((option) => (
                <option key={option.type} value={option.type}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button aria-label={`保存列：${selectedListTitle}`} className="primary-action compact" type="submit">
            保存列
          </button>
          <button
            className="ghost-action compact-action"
            onClick={() => {
              setIsFieldFormOpen(false);
              setNewFieldLabel('');
              setNewFieldType('text');
              setFieldFormError(undefined);
            }}
            type="button"
          >
            取消
          </button>
          {fieldFormError ? <p className="inline-error">{fieldFormError}</p> : null}
        </form>
      ) : null}
      <div className="slack-canvas-list-embed-table-wrap">
        <table className="slack-canvas-list-embed-table" aria-label={`文档 List 表：${selectedListTitle}`}>
          <thead>
            <tr>
              <th scope="col">完成</th>
              <th scope="col">{primaryField?.label ?? '名称'}</th>
              {editableFields.map((field) => (
                <th aria-label={field.label} key={field.id} scope="col">
                  <span className="slack-canvas-list-embed-column-header">
                    <button
                      aria-expanded={activeFieldMenuId === field.id}
                      aria-haspopup="menu"
                      aria-label={`列设置：${field.label}`}
                      className="slack-list-column-trigger slack-canvas-list-embed-column-trigger"
                      onClick={() => {
                        setIsFieldFormOpen(false);
                        setFieldFormError(undefined);
                        resetEditFieldState();
                        setDeleteFieldCandidate(undefined);
                        setActiveFieldMenuId((current) => (current === field.id ? null : field.id));
                      }}
                      type="button"
                    >
                      <span>{field.label}</span>
                      <ChevronDown aria-hidden="true" size={12} />
                    </button>
                    {activeFieldMenuId === field.id && (
                      <div
                        aria-label={`${field.label} 列设置`}
                        className="slack-list-column-menu slack-canvas-list-embed-column-menu"
                        role="menu"
                      >
                        <button
                          className="slack-list-column-menu-item"
                          onClick={() => openEditFieldDialog(field)}
                          role="menuitem"
                          type="button"
                        >
                          <Cog aria-hidden="true" size={13} />
                          编辑列
                        </button>
                        <button
                          className="slack-list-column-menu-item danger"
                          onClick={() => {
                            setDeleteFieldCandidate(field);
                            resetEditFieldState();
                            closeFieldMenu();
                          }}
                          role="menuitem"
                          type="button"
                        >
                          <X aria-hidden="true" size={13} />
                          删除列
                        </button>
                      </div>
                    )}
                  </span>
                </th>
              ))}
              <th scope="col">截止日期</th>
            </tr>
          </thead>
          <tbody>
            {selectedListItems.length === 0 ? (
              <tr>
                <td colSpan={tableColumnCount}>
                  <p className="empty-note">暂无项目。点击下方添加项目开始录入。</p>
                </td>
              </tr>
            ) : (
              selectedListItems.map((item) => {
                const itemLabel = getChannelListItemLabel(item);

                return (
                  <tr key={item.id}>
                    <td className="slack-list-check-cell">
                      <input
                        aria-label={`完成：${itemLabel}`}
                        checked={item.status === 'done'}
                        onChange={(event) => {
                          onUpdateItem(item.id, { status: event.target.checked ? 'done' : 'open' });
                        }}
                        type="checkbox"
                      />
                    </td>
                    <td className="slack-list-name-cell">
                      <input
                        aria-label={`编辑名称：${itemLabel}`}
                        className="slack-list-cell-input slack-list-name-input slack-canvas-list-embed-cell-input"
                        onChange={(event) => handleTitleChange(item, event.target.value)}
                        placeholder="无标题项目"
                        value={item.title}
                      />
                    </td>
                    {editableFields.map((field) => {
                      const value = formatChannelListEditableValue(item.fieldValues[field.id]);
                      if (field.type === 'select' || field.type === 'status') {
                        return (
                          <td key={field.id}>
                            <select
                              aria-label={`编辑${field.label}：${itemLabel}`}
                              className="slack-list-cell-input slack-canvas-list-embed-cell-input"
                              onChange={(event) => {
                                onUpdateItem(item.id, { fieldValues: { [field.id]: event.target.value } });
                              }}
                              value={value}
                            >
                              <option value="">选择</option>
                              {(field.options ?? []).map((option) => (
                                <option key={option} value={option}>
                                  {option}
                                </option>
                              ))}
                            </select>
                          </td>
                        );
                      }

                      return (
                        <td key={field.id}>
                          <input
                            aria-label={`编辑${field.label}：${itemLabel}`}
                            className="slack-list-cell-input slack-canvas-list-embed-cell-input"
                            onChange={(event) => {
                              onUpdateItem(item.id, { fieldValues: { [field.id]: event.target.value } });
                            }}
                            placeholder={getChannelListFieldPlaceholder(field)}
                            type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                            value={value}
                          />
                        </td>
                      );
                    })}
                    <td>
                      <input
                        aria-label={`编辑截止日期：${itemLabel}`}
                        className="slack-list-cell-input slack-canvas-list-embed-cell-input"
                        onChange={(event) => {
                          onUpdateItem(item.id, { fieldValues: { dueDate: event.target.value } });
                        }}
                        type="date"
                        value={formatChannelListEditableValue(item.fieldValues.dueDate)}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={tableColumnCount}>
                <button
                  aria-label={`添加项目：${selectedListTitle}`}
                  className="slack-list-add-row"
                  onClick={handleAddItem}
                  type="button"
                >
                  <Plus aria-hidden="true" size={15} />
                  添加项目
                </button>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      {editFieldCandidate ? (
        <div className="slack-list-confirmation-layer">
          <form
            aria-label={`编辑文档 List 列：${editFieldCandidate.label}`}
            aria-modal="true"
            className="slack-list-field-dialog"
            onSubmit={handleSaveEditedField}
            role="dialog"
          >
            <h4>编辑列</h4>
            <label>
              <span>列名称</span>
              <input
                aria-label="文档 List 编辑列名称"
                autoFocus
                onChange={(event) => {
                  setEditFieldLabel(event.target.value);
                  setEditFieldError(undefined);
                }}
                value={editFieldLabel}
              />
            </label>
            <label>
              <span>列类型</span>
              <select
                aria-label="文档 List 编辑列类型"
                onChange={(event) => handleEditFieldTypeChange(event.target.value as ChannelListFieldType)}
                value={editFieldType}
              >
                {channelListFieldTypeOptions.map((option) => (
                  <option key={option.type} value={option.type}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            {channelListFieldTypeHasOptions(editFieldType) && (
              <label className="slack-list-field-dialog-wide">
                <span>选项</span>
                <textarea
                  aria-label="文档 List 编辑列选项"
                  onChange={(event) => {
                    setEditFieldOptions(event.target.value);
                    setEditFieldError(undefined);
                  }}
                  rows={4}
                  value={editFieldOptions}
                />
              </label>
            )}
            {editFieldError ? <p className="inline-error">{editFieldError}</p> : null}
            <div className="slack-list-confirmation-actions">
              <button className="ghost-action compact-action" onClick={resetEditFieldState} type="button">
                取消
              </button>
              <button
                aria-label={`保存编辑列：${editFieldCandidate.label}`}
                className="primary-action compact"
                type="submit"
              >
                保存列
              </button>
            </div>
          </form>
        </div>
      ) : null}
      {deleteFieldCandidate ? (
        <div className="slack-list-confirmation-layer">
          <div
            aria-label={`删除文档 List 列：${deleteFieldCandidate.label}`}
            aria-modal="true"
            className="slack-list-confirmation-dialog"
            role="dialog"
          >
            <h4>删除“{deleteFieldCandidate.label}”列？</h4>
            <p>删除后，这一列会从当前文档 List 移除，并清理所有项目里的对应字段值。</p>
            <div className="slack-list-confirmation-actions">
              <button
                className="ghost-action compact-action"
                onClick={() => setDeleteFieldCandidate(undefined)}
                type="button"
              >
                取消
              </button>
              <button
                aria-label={`确认删除列：${deleteFieldCandidate.label}`}
                className="slack-list-danger-button"
                onClick={() => handleDeleteField(deleteFieldCandidate.id)}
                type="button"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

const channelListKindLabel: Record<ChannelList['kind'], string> = {
  custom: '自定义表',
  decision_tracker: '决策追踪',
  experiment_tracker: '实验追踪',
  risk_tracker: '风险追踪',
  signal_tracker: '信号追踪',
};

const channelListPrimaryFieldIdByKind: Record<ChannelList['kind'], string> = {
  custom: 'name',
  decision_tracker: 'decision',
  experiment_tracker: 'hypothesis',
  risk_tracker: 'risk',
  signal_tracker: 'source',
};

const channelListFieldTypeOptions: Array<{ label: string; type: ChannelListFieldType }> = [
  { label: '文本', type: 'text' },
  { label: '状态', type: 'status' },
  { label: '选择', type: 'select' },
  { label: '人员', type: 'user' },
  { label: '日期', type: 'date' },
  { label: '数字', type: 'number' },
  { label: '链接', type: 'url' },
];

const channelListDefaultFieldOptions: Partial<Record<ChannelListFieldType, string[]>> = {
  select: ['选项 1', '选项 2'],
  status: ['planned', 'running', 'done', 'blocked'],
};

const channelListViewOptions: Array<{ id: ChannelListViewFilter; label: string }> = [
  { id: 'all', label: '所有项目' },
  { id: 'open', label: '未完成项目' },
  { id: 'done', label: '已完成项目' },
];

const channelListSortDirectionOptions: Array<{ direction: ChannelListSortDirection; label: string }> = [
  { direction: 'asc', label: '升序' },
  { direction: 'desc', label: '降序' },
];

function channelListFieldTypeHasOptions(type: ChannelListFieldType) {
  return type === 'select' || type === 'status';
}

function getChannelListFieldOptionsText(field: ChannelList['fields'][number]) {
  const options = field.options && field.options.length > 0 ? field.options : channelListDefaultFieldOptions[field.type] ?? [];

  return options.join('\n');
}

function parseChannelListFieldOptions(value: string) {
  const seenOptions = new Set<string>();

  return value
    .split(/[\n,，]/)
    .map((option) => option.trim())
    .filter((option) => {
      if (!option) {
        return false;
      }

      const optionKey = option.toLowerCase();
      if (seenOptions.has(optionKey)) {
        return false;
      }

      seenOptions.add(optionKey);
      return true;
    });
}

export function ChannelCanvasSurface({
  documentAgentApi,
  focusCanvasId,
  managedAgents,
  workspace,
  onCreateCanvas,
  onCreateBlock,
  onCreateList,
  onCreateListItem,
  onCopyCanvas,
  onDeleteCanvas,
  onDeleteBlock,
  onFocusCanvasSettled,
  onUpdateBlock,
  onUpdateCanvas,
  onUpdateList,
  onUpdateListItem,
}: {
  documentAgentApi?: Pick<CognitiveOsBackendCommandApi, 'generateDocumentAgentDraft'>;
  focusCanvasId?: string;
  managedAgents: ManagedAgentDefinition[];
  workspace: ChannelWorkspace;
  onCreateCanvas: () => string | undefined;
  onCreateBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onCreateList: (options?: ChannelListCreateOptions) => string | undefined;
  onCreateListItem: (listId: string) => string | undefined;
  onCopyCanvas: (canvasId: string) => string | undefined;
  onDeleteCanvas: (canvasId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onFocusCanvasSettled?: (canvasId: string) => void;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateCanvas: (canvasId: string, patch: ChannelCanvasPatch) => void;
  onUpdateList: (listId: string, patch: ChannelListPatch) => void;
  onUpdateListItem: (itemId: string, patch: ChannelListItemPatch) => void;
}) {
  const [activeCanvasId, setActiveCanvasId] = useState<string | undefined>(workspace.canvases[0]?.id);
  const [selectedBlockIds, setSelectedBlockIds] = useState<string[]>([]);
  const [blockClipboard, setBlockClipboard] = useState<ChannelCanvasBlockClipboard | undefined>();
  const [blockDragSelection, setBlockDragSelection] = useState<ChannelCanvasBlockDragSelection | undefined>();
  const [blockLineSelectionSegments, setBlockLineSelectionSegments] = useState<ChannelCanvasBlockLineSelectionSegment[]>([]);
  const [isBlockNativeSelectionMode, setIsBlockNativeSelectionMode] = useState(false);
  const [deleteBlockCandidate, setDeleteBlockCandidate] = useState<ChannelCanvasBlock[] | undefined>();
  const isBlockMultiSelectModifierActiveRef = useRef(false);
  const shouldIgnoreNextBlockFocusSelectionRef = useRef(false);
  const blockDragSelectionRef = useRef<ChannelCanvasBlockDragSelection | undefined>(undefined);
  const blockDragSelectionContainerRef = useRef<HTMLElement | null>(null);
  const blockDragSelectionCleanupRef = useRef<(() => void) | undefined>(undefined);
  const [deleteCanvasCandidate, setDeleteCanvasCandidate] = useState<ChannelCanvas | undefined>();
  const [slashCommandValue, setSlashCommandValue] = useState('');
  const [isSlashCommandMenuOpen, setIsSlashCommandMenuOpen] = useState(false);
  const [isSlashAgentRoleMenuOpen, setIsSlashAgentRoleMenuOpen] = useState(false);
  const [inlineSlashAnchorBlockId, setInlineSlashAnchorBlockId] = useState<string | undefined>();
  const [inlineSlashCommandValue, setInlineSlashCommandValue] = useState('');
  const [isInlineSlashCommandMenuOpen, setIsInlineSlashCommandMenuOpen] = useState(false);
  const [isInlineSlashAgentRoleMenuOpen, setIsInlineSlashAgentRoleMenuOpen] = useState(false);
  const [isDocumentMenuOpen, setIsDocumentMenuOpen] = useState(false);
  const [isDocumentMaximized, setIsDocumentMaximized] = useState(false);
  const [isVersionHistoryOpen, setIsVersionHistoryOpen] = useState(false);
  const [selectedVersionId, setSelectedVersionId] = useState<string | undefined>();
  const [compareVersionId, setCompareVersionId] = useState<string | undefined>();
  const [checkedVersionIds, setCheckedVersionIds] = useState<string[]>([]);
  const [agentChat, setAgentChat] = useState<ChannelCanvasAgentChatState | undefined>();
  const [documentDiscussionDraft, setDocumentDiscussionDraft] = useState('');
  const [isDocumentDiscussionMemberPickerOpen, setIsDocumentDiscussionMemberPickerOpen] = useState(false);
  const [isDocumentDiscussionAgentPickerOpen, setIsDocumentDiscussionAgentPickerOpen] = useState(false);
  const [documentDiscussionActionCandidate, setDocumentDiscussionActionCandidate] = useState<
    ChannelCanvasDocumentDiscussionActionCandidate | undefined
  >();
  const [documentCommentDraft, setDocumentCommentDraft] = useState('');
  const [pendingDirectMediaInsertion, setPendingDirectMediaInsertion] = useState<
    | {
        anchorBlockId?: string;
        kind: Extract<ChannelCanvasBlockKind, 'attachment' | 'image'>;
      }
    | undefined
  >(undefined);
  const slashCommandInputRef = useRef<HTMLInputElement | null>(null);
  const inlineSlashCommandInputRef = useRef<HTMLInputElement | null>(null);
  const blocksByCanvasId = new Map<string, ChannelCanvasBlock[]>();
  for (const block of workspace.canvasBlocks) {
    const blocks = blocksByCanvasId.get(block.canvasId) ?? [];
    blocks.push(block);
    blocksByCanvasId.set(block.canvasId, blocks);
  }
  useEffect(() => {
    if (!focusCanvasId || !workspace.canvases.some((canvas) => canvas.id === focusCanvasId)) {
      return;
    }

    const focusTimer = window.setTimeout(() => {
      setActiveCanvasId(focusCanvasId);
      onFocusCanvasSettled?.(focusCanvasId);
    }, 0);

    return () => window.clearTimeout(focusTimer);
  }, [focusCanvasId, onFocusCanvasSettled, workspace.canvases]);
  const activeCanvas = workspace.canvases.find((canvas) => canvas.id === activeCanvasId) ?? workspace.canvases[0];
  const activeCanvasTitle = formatChannelDocumentTitle(activeCanvas?.title);
  const activeCanvasSourceRefs = activeCanvas?.sourceRefs;
  const activeCanvasComments = activeCanvas ? getChannelCanvasComments(activeCanvas.sourceRefs) : [];
  const activeCanvasVersions = activeCanvas ? getChannelCanvasVersions(activeCanvas.sourceRefs) : [];
  const selectedCanvasVersion =
    activeCanvasVersions.find((version) => version.id === selectedVersionId) ?? activeCanvasVersions.at(-1);
  const compareCanvasVersion =
    activeCanvasVersions.find((version) => version.id === compareVersionId) ??
    (compareVersionId ? selectedCanvasVersion : undefined);
  const checkedCanvasVersions = checkedVersionIds
    .map((versionId) => activeCanvasVersions.find((version) => version.id === versionId))
    .filter((version): version is ChannelCanvasVersionSnapshot => Boolean(version))
    .slice(0, 2);
  const persistedDocumentDiscussionMessages = useMemo(
    () => (activeCanvasSourceRefs ? getChannelCanvasDocumentDiscussionMessages(activeCanvasSourceRefs) : []),
    [activeCanvasSourceRefs],
  );
  const persistedDocumentDiscussionParticipants = useMemo(
    () =>
      activeCanvasSourceRefs
        ? getChannelCanvasDocumentDiscussionParticipants(activeCanvasSourceRefs)
        : createEmptyChannelCanvasDocumentDiscussionParticipants(),
    [activeCanvasSourceRefs],
  );
  const documentDiscussionManagedAgentIds = persistedDocumentDiscussionParticipants.managedAgentIds;
  const documentDiscussionMemberIds = persistedDocumentDiscussionParticipants.memberIds;
  const documentDiscussionMessages = persistedDocumentDiscussionMessages;
  const documentDiscussionRoleKeys = persistedDocumentDiscussionParticipants.roleKeys;
  const activeCanvasVisibleSourceRefs = activeCanvas ? getVisibleChannelCanvasSourceRefs(activeCanvas.sourceRefs) : [];
  const activeCanvasBlocks = activeCanvas
    ? [...(blocksByCanvasId.get(activeCanvas.id) ?? [])].sort((first, second) => first.order - second.order)
    : [];
  const activeCanvasCurrentVersion: ChannelCanvasVersionSnapshot | undefined = activeCanvas
    ? {
        blocks: activeCanvasBlocks.map((block) => ({
          body: block.body,
          kind: block.kind,
          order: block.order,
          title: block.title,
        })),
        createdAt: activeCanvas.updatedAt,
        id: `${activeCanvas.id}-current-version`,
        label: '当前版本',
        title: activeCanvas.title,
      }
    : undefined;
  const selectedBlockId = selectedBlockIds.at(-1);
  const getVisibleSlashCommandOptions = (value: string) => {
    const slashCommandQuery = value.trimStart().replace(/^\//, '').trim().toLowerCase();
    const filteredSlashCommandOptions = channelCanvasSlashCommandOptions.filter((option) => {
      if (!slashCommandQuery) {
        return true;
      }

      return (
        option.kind.includes(slashCommandQuery) ||
        option.label.toLowerCase().includes(slashCommandQuery) ||
        option.hint.toLowerCase().includes(slashCommandQuery)
      );
    });

    return filteredSlashCommandOptions.length > 0 ? filteredSlashCommandOptions : channelCanvasSlashCommandOptions;
  };
  const visibleSlashCommandOptions = getVisibleSlashCommandOptions(slashCommandValue);
  const visibleInlineSlashCommandOptions = getVisibleSlashCommandOptions(inlineSlashCommandValue);
  const inlineSlashAnchorBlock = activeCanvasBlocks.find((block) => block.id === inlineSlashAnchorBlockId);
  const activeAgentProfile = agentChat ? channelCanvasRoleAgentProfiles[agentChat.roleKey] : undefined;
  const documentDiscussionHumanCandidates = workspace.participants.filter((member) => member.kind === 'human');
  const documentDiscussionMembers = documentDiscussionMemberIds
    .map((memberId) => documentDiscussionHumanCandidates.find((member) => member.id === memberId))
    .filter((member): member is (typeof documentDiscussionHumanCandidates)[number] => Boolean(member));
  const documentDiscussionAvailableMembers = documentDiscussionHumanCandidates.filter(
    (member) => !documentDiscussionMemberIds.includes(member.id),
  );
  const documentDiscussionAvailableAgentKeys = channelCanvasRoleAgentKeys.filter(
    (roleKey) => !documentDiscussionRoleKeys.includes(roleKey),
  );
  const activeManagedAgents = managedAgents.filter((agent) => agent.status === 'active');
  const documentDiscussionManagedAgents = documentDiscussionManagedAgentIds
    .map((agentId) => activeManagedAgents.find((agent) => agent.id === agentId))
    .filter((agent): agent is ManagedAgentDefinition => Boolean(agent));
  const documentDiscussionAvailableManagedAgents = activeManagedAgents.filter(
    (agent) => !documentDiscussionManagedAgentIds.includes(agent.id),
  );
  const hasAvailableDocumentDiscussionAgents =
    documentDiscussionAvailableAgentKeys.length > 0 || documentDiscussionAvailableManagedAgents.length > 0;
  const activeDocumentDiscussionActionCandidateMessage = documentDiscussionMessages.find(
    (message) => message.id === documentDiscussionActionCandidate?.messageId,
  );
  const activeDocumentDiscussionActionCandidate = activeDocumentDiscussionActionCandidateMessage?.actionProposals?.find(
    (action) => action.id === documentDiscussionActionCandidate?.actionId,
  );

  useEffect(() => {
    if (!inlineSlashAnchorBlockId) {
      return;
    }

    inlineSlashCommandInputRef.current?.focus();
  }, [inlineSlashAnchorBlockId]);

  const clearBottomSlashCommand = () => {
    setSlashCommandValue('');
    setIsSlashCommandMenuOpen(false);
    setIsSlashAgentRoleMenuOpen(false);
  };

  const closeInlineSlashCommand = () => {
    setInlineSlashAnchorBlockId(undefined);
    setInlineSlashCommandValue('');
    setIsInlineSlashCommandMenuOpen(false);
    setIsInlineSlashAgentRoleMenuOpen(false);
  };

  const openInlineSlashCommandAfterBlock = (block: ChannelCanvasBlock) => {
    setInlineSlashAnchorBlockId(block.id);
    setInlineSlashCommandValue('');
    setIsInlineSlashCommandMenuOpen(false);
    setIsInlineSlashAgentRoleMenuOpen(false);
    clearBottomSlashCommand();
  };

  const agentDiscussionCollaborators: NonNullable<CognitiveOsBackendDocumentAgentDraftRequest['collaborators']> = [
    { label: '你', type: 'user' },
    ...(activeAgentProfile
      ? [
          {
            focus: activeAgentProfile.focus,
            label: activeAgentProfile.label,
            type: 'agent' as const,
          },
        ]
      : []),
  ];

  useEffect(() => {
    if (!isDocumentMenuOpen || typeof document === 'undefined') {
      return undefined;
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('.slack-canvas-document-menu-shell')) {
        return;
      }
      setIsDocumentMenuOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isDocumentMenuOpen]);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return undefined;
    }

    const isMultiSelectKey = (event: globalThis.KeyboardEvent) =>
      event.key === 'Meta' || event.key === 'Control' || event.key === 'Shift';
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (isMultiSelectKey(event)) {
        isBlockMultiSelectModifierActiveRef.current = true;
      }
    };
    const handleKeyUp = (event: globalThis.KeyboardEvent) => {
      if (isMultiSelectKey(event)) {
        isBlockMultiSelectModifierActiveRef.current = false;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const selectSingleBlock = (blockId?: string) => {
    setIsBlockNativeSelectionMode(false);
    setBlockLineSelectionSegments([]);
    setSelectedBlockIds(blockId ? [blockId] : []);
  };

  const selectBlockFromEditorFocus = (blockId: string) => {
    if (shouldIgnoreNextBlockFocusSelectionRef.current) {
      return;
    }

    selectSingleBlock(blockId);
  };

  const clearBlockDragSelectionListeners = () => {
    blockDragSelectionCleanupRef.current?.();
    blockDragSelectionCleanupRef.current = undefined;
  };

  const getBlockDragSelectionDistance = (
    selection: Pick<ChannelCanvasBlockDragSelection, 'currentX' | 'currentY' | 'startX' | 'startY'>,
  ) =>
    Math.hypot(selection.currentX - selection.startX, selection.currentY - selection.startY);

  const getBlockDragSelectionViewportRect = (
    selection: Pick<ChannelCanvasBlockDragSelection, 'currentX' | 'currentY' | 'startX' | 'startY'>,
  ) => ({
    bottom: Math.max(selection.startY, selection.currentY),
    left: Math.min(selection.startX, selection.currentX),
    right: Math.max(selection.startX, selection.currentX),
    top: Math.min(selection.startY, selection.currentY),
  });

  const getBlockLineSelectionSegmentsInsideDragSelection = (
    selection: Pick<ChannelCanvasBlockDragSelection, 'currentX' | 'currentY' | 'startX' | 'startY'>,
  ): ChannelCanvasBlockLineSelectionSegment[] => {
    if (getBlockDragSelectionDistance(selection) < CHANNEL_CANVAS_BLOCK_DRAG_SELECT_THRESHOLD_PX) {
      return [];
    }

    const container = blockDragSelectionContainerRef.current;
    if (!container) {
      return [];
    }

    const selectionRect = getBlockDragSelectionViewportRect(selection);
    return Array.from(container.querySelectorAll<HTMLElement>('[data-canvas-block-id]'))
      .map((blockElement) => {
        const blockRect = blockElement.getBoundingClientRect();
        const intersectionTop = Math.max(blockRect.top, selectionRect.top);
        const intersectionBottom = Math.min(blockRect.bottom, selectionRect.bottom);
        if (
          intersectionBottom <= intersectionTop ||
          blockRect.right < selectionRect.left ||
          blockRect.left > selectionRect.right
        ) {
          return undefined;
        }

        const contentElement = blockElement.querySelector<HTMLElement>('.slack-canvas-block-content');
        const contentRect = contentElement?.getBoundingClientRect();
        const contentWidth = contentRect && contentRect.width > 0 ? contentRect.width : blockRect.width;
        const contentLeft = contentRect && contentRect.width > 0 ? contentRect.left - blockRect.left : 0;

        return {
          blockId: blockElement.dataset.canvasBlockId ?? '',
          height: Math.max(intersectionBottom - intersectionTop, 1),
          left: contentLeft,
          top: Math.max(intersectionTop - blockRect.top, 0),
          width: contentWidth,
        };
      })
      .filter((segment): segment is ChannelCanvasBlockLineSelectionSegment => Boolean(segment?.blockId));
  };

  const getFirstTextNode = (node: Node): Text | undefined => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node as Text;
    }

    for (const childNode of Array.from(node.childNodes)) {
      const textNode = getFirstTextNode(childNode);
      if (textNode) {
        return textNode;
      }
    }

    return undefined;
  };

  const getLastTextNode = (node: Node): Text | undefined => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node as Text;
    }

    const childNodes = Array.from(node.childNodes);
    for (let index = childNodes.length - 1; index >= 0; index -= 1) {
      const textNode = getLastTextNode(childNodes[index]);
      if (textNode) {
        return textNode;
      }
    }

    return undefined;
  };

  const getSelectableBlockContentElement = (blockElement: HTMLElement) =>
    blockElement.querySelector<HTMLElement>(
      [
        '.slack-canvas-block-body.rich',
        '.slack-canvas-todo-list-editor',
        '.slack-canvas-list-embed',
        '.slack-canvas-table-viewport table',
        '.slack-canvas-block-content',
      ].join(', '),
    );

  const getFallbackSelectionBoundary = (element: HTMLElement, boundary: 'end' | 'start') => {
    if (boundary === 'end') {
      const textNode = getLastTextNode(element);
      return textNode
        ? { node: textNode, offset: textNode.data.length }
        : { node: element, offset: element.childNodes.length };
    }

    const textNode = getFirstTextNode(element);
    return textNode ? { node: textNode, offset: 0 } : { node: element, offset: 0 };
  };

  const getSelectionBoundaryFromPoint = (element: HTMLElement, clientX: number, clientY: number) => {
    const ownerDocument = element.ownerDocument;
    const documentWithCaret = ownerDocument as Document & {
      caretPositionFromPoint?: (x: number, y: number) => { offset: number; offsetNode: Node } | null;
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
    };
    const rangeFromPoint = documentWithCaret.caretRangeFromPoint?.(clientX, clientY);
    if (rangeFromPoint && element.contains(rangeFromPoint.startContainer)) {
      return { node: rangeFromPoint.startContainer, offset: rangeFromPoint.startOffset };
    }

    const positionFromPoint = documentWithCaret.caretPositionFromPoint?.(clientX, clientY);
    if (positionFromPoint && element.contains(positionFromPoint.offsetNode)) {
      return { node: positionFromPoint.offsetNode, offset: positionFromPoint.offset };
    }

    return undefined;
  };

  const applyNativeBlockDragTextSelection = (
    selection: Pick<ChannelCanvasBlockDragSelection, 'currentX' | 'currentY' | 'startX' | 'startY'>,
    lineSegments: ChannelCanvasBlockLineSelectionSegment[],
  ) => {
    const container = blockDragSelectionContainerRef.current;
    if (!container || lineSegments.length === 0 || typeof window === 'undefined') {
      return;
    }

    const selectedBlockIdSet = new Set(lineSegments.map((segment) => segment.blockId));
    const selectedBlockElements = Array.from(container.querySelectorAll<HTMLElement>('[data-canvas-block-id]')).filter(
      (blockElement) => selectedBlockIdSet.has(blockElement.dataset.canvasBlockId ?? ''),
    );
    const firstBlockContent = selectedBlockElements.at(0)
      ? getSelectableBlockContentElement(selectedBlockElements[0])
      : undefined;
    const lastBlockElement = selectedBlockElements.at(-1);
    const lastBlockContent = lastBlockElement ? getSelectableBlockContentElement(lastBlockElement) : undefined;
    if (!firstBlockContent || !lastBlockContent) {
      return;
    }

    const hasMultipleSelectedBlocks = selectedBlockElements.length > 1;
    const startBoundary = hasMultipleSelectedBlocks
      ? getFallbackSelectionBoundary(firstBlockContent, 'start')
      : (getSelectionBoundaryFromPoint(firstBlockContent, selection.startX, selection.startY) ??
        getFallbackSelectionBoundary(firstBlockContent, 'start'));
    const endBoundary = hasMultipleSelectedBlocks
      ? getFallbackSelectionBoundary(lastBlockContent, 'end')
      : (getSelectionBoundaryFromPoint(lastBlockContent, selection.currentX, selection.currentY) ??
        getFallbackSelectionBoundary(lastBlockContent, 'end'));

    const nativeSelection = window.getSelection();
    if (!nativeSelection) {
      return;
    }

    try {
      const range = container.ownerDocument.createRange();
      range.setStart(startBoundary.node, startBoundary.offset);
      range.setEnd(endBoundary.node, endBoundary.offset);
      nativeSelection.removeAllRanges();
      nativeSelection.addRange(range);
    } catch {
      const fallbackRange = container.ownerDocument.createRange();
      fallbackRange.setStartBefore(firstBlockContent);
      fallbackRange.setEndAfter(lastBlockContent);
      nativeSelection.removeAllRanges();
      nativeSelection.addRange(fallbackRange);
    }
  };

  const updateBlockDragSelectionFromPoint = (clientX: number, clientY: number) => {
    const currentSelection = blockDragSelectionRef.current;
    if (!currentSelection) {
      return;
    }

    const nextSelectionBase: Omit<ChannelCanvasBlockDragSelection, 'lineSegments'> = {
      ...currentSelection,
      currentX: clientX,
      currentY: clientY,
    };
    const lineSegments = getBlockLineSelectionSegmentsInsideDragSelection(nextSelectionBase);
    const nextSelection: ChannelCanvasBlockDragSelection = {
      ...nextSelectionBase,
      lineSegments,
    };
    blockDragSelectionRef.current = nextSelection;
    setBlockDragSelection(nextSelection);
    setBlockLineSelectionSegments(lineSegments);

    const selectedDragBlockIds = lineSegments.map((segment) => segment.blockId);
    if (selectedDragBlockIds.length > 0) {
      flushSync(() => setIsBlockNativeSelectionMode(selectedDragBlockIds.length > 1));
      setSelectedBlockIds(selectedDragBlockIds);
      applyNativeBlockDragTextSelection(nextSelectionBase, lineSegments);
    }
  };

  const shouldIgnoreBlockDragSelectionTarget = (target: EventTarget | null) =>
    target instanceof Element &&
    Boolean(
      target.closest(
        [
          'button',
          'input',
          'select',
          '.slack-canvas-table-editor',
          '.slack-canvas-block-operation-toolbar',
        ].join(', '),
      ),
    );

  const handleBlockListDragSelectPointerDown = (
    event: PointerEvent<HTMLElement>,
    scope: ChannelCanvasBlockDragSelectionScope,
  ) => {
    if (event.button !== 0 || shouldIgnoreBlockDragSelectionTarget(event.target)) {
      return;
    }

    clearBlockDragSelectionListeners();
    flushSync(() => setIsBlockNativeSelectionMode(false));
    blockDragSelectionContainerRef.current = event.currentTarget;
    const initialSelectionBase: Omit<ChannelCanvasBlockDragSelection, 'lineSegments'> = {
      currentX: event.clientX,
      currentY: event.clientY,
      scope,
      startX: event.clientX,
      startY: event.clientY,
    };
    const initialSelection: ChannelCanvasBlockDragSelection = {
      ...initialSelectionBase,
      lineSegments: [],
    };
    blockDragSelectionRef.current = initialSelection;
    setBlockDragSelection(undefined);
    setBlockLineSelectionSegments([]);
    event.currentTarget.setPointerCapture?.(event.pointerId);

    let isDragSelectionActive = false;
    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      const distance = Math.hypot(moveEvent.clientX - event.clientX, moveEvent.clientY - event.clientY);
      if (!isDragSelectionActive && distance < 4) {
        return;
      }

      isDragSelectionActive = true;
      moveEvent.preventDefault();
      updateBlockDragSelectionFromPoint(moveEvent.clientX, moveEvent.clientY);
    };
    const handlePointerUp = (upEvent: globalThis.PointerEvent) => {
      if (isDragSelectionActive) {
        updateBlockDragSelectionFromPoint(upEvent.clientX, upEvent.clientY);
      }
      blockDragSelectionRef.current = undefined;
      blockDragSelectionContainerRef.current = null;
      setBlockDragSelection(undefined);
      clearBlockDragSelectionListeners();
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp, { once: true });
    blockDragSelectionCleanupRef.current = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  };

  useEffect(
    () => () => {
      blockDragSelectionCleanupRef.current?.();
    },
    [],
  );

  const handleSelectBlock = (event: PointerEvent<HTMLElement>, block: ChannelCanvasBlock) => {
    const target = event.target;
    if (target instanceof Element && target.closest('.slack-canvas-block-operation-toolbar, .slack-canvas-block-controls')) {
      return;
    }

    if (event.metaKey || event.ctrlKey || event.shiftKey || isBlockMultiSelectModifierActiveRef.current) {
      event.preventDefault();
      shouldIgnoreNextBlockFocusSelectionRef.current = true;
      window.setTimeout(() => {
        shouldIgnoreNextBlockFocusSelectionRef.current = false;
      }, 0);
      setBlockLineSelectionSegments([]);
      setSelectedBlockIds((current) => {
        if (current.includes(block.id)) {
          const nextSelection = current.filter((blockId) => blockId !== block.id);
          return nextSelection.length > 0 ? nextSelection : [block.id];
        }

        return [...current, block.id];
      });
      return;
    }

    selectSingleBlock(block.id);
  };

  const getSelectedOperationBlocks = (targetBlock: ChannelCanvasBlock) => {
    const selectedBlockIdSet = new Set(selectedBlockIds);
    const selectedBlocks = activeCanvasBlocks.filter((block) => selectedBlockIdSet.has(block.id));

    return selectedBlockIdSet.has(targetBlock.id) && selectedBlocks.length > 0 ? selectedBlocks : [targetBlock];
  };

  const persistDocumentDiscussionState = ({
    managedAgentIds = documentDiscussionManagedAgentIds,
    memberIds = documentDiscussionMemberIds,
    messages = documentDiscussionMessages,
    roleKeys = documentDiscussionRoleKeys,
  }: {
    managedAgentIds?: string[];
    memberIds?: string[];
    messages?: ChannelCanvasDocumentDiscussionMessage[];
    roleKeys?: ChannelCanvasRoleAgentKey[];
  }) => {
    if (!activeCanvas) {
      return;
    }

    const participants: ChannelCanvasDocumentDiscussionParticipants = {
      managedAgentIds,
      memberIds,
      roleKeys,
    };

    onUpdateCanvas(activeCanvas.id, {
      sourceRefs: [
        ...activeCanvas.sourceRefs.filter(
          (ref) =>
            !ref.startsWith(channelCanvasDocumentDiscussionRefPrefix) &&
            !ref.startsWith(channelCanvasDocumentDiscussionParticipantsRefPrefix),
        ),
        serializeChannelCanvasDocumentDiscussionParticipantsRef(participants),
        ...messages.map(serializeChannelCanvasDocumentDiscussionMessageRef),
      ],
    });
  };

  const handleCreateDocument = () => {
    const canvasId = onCreateCanvas();
    if (canvasId) {
      setActiveCanvasId(canvasId);
      selectSingleBlock(undefined);
    }
    setIsDocumentMenuOpen(false);
  };

  const handleExportDocument = (format: ChannelCanvasExportFormat) => {
    if (!activeCanvas) {
      return;
    }

    downloadChannelCanvasDocument(activeCanvas, activeCanvasBlocks, format);
    setIsDocumentMenuOpen(false);
  };

  const handleSaveCurrentVersion = () => {
    if (!activeCanvas) {
      return;
    }

    const versionNumber = activeCanvasVersions.length + 1;
    const now = new Date().toISOString();
    const version: ChannelCanvasVersionSnapshot = {
      blocks: activeCanvasBlocks.map((block) => ({
        body: block.body,
        kind: block.kind,
        order: block.order,
        title: block.title,
      })),
      createdAt: now,
      id: `canvas-version-${activeCanvas.id}-${createUiTemporalIdPart()}`,
      label: `版本 ${versionNumber}`,
      title: activeCanvas.title,
    };

    onUpdateCanvas(activeCanvas.id, {
      sourceRefs: [...activeCanvas.sourceRefs, serializeChannelCanvasVersionRef(version)],
    });
    setSelectedVersionId(version.id);
    setCompareVersionId(undefined);
    setCheckedVersionIds([]);
    setIsDocumentMenuOpen(false);
  };

  const handleOpenVersionHistory = () => {
    setSelectedVersionId((current) => current ?? activeCanvasVersions.at(-1)?.id);
    setCompareVersionId(undefined);
    setCheckedVersionIds([]);
    setIsVersionHistoryOpen(true);
    setIsDocumentMenuOpen(false);
  };

  const handleToggleVersionComparison = (versionId: string) => {
    setSelectedVersionId(versionId);
    setCompareVersionId(undefined);
    setCheckedVersionIds((current) => {
      if (current.includes(versionId)) {
        return current.filter((checkedVersionId) => checkedVersionId !== versionId);
      }
      if (current.length >= 2) {
        return current;
      }
      return [...current, versionId];
    });
  };

  const handleRestoreVersion = (version: ChannelCanvasVersionSnapshot) => {
    if (!activeCanvas) {
      return;
    }

    onUpdateCanvas(activeCanvas.id, { title: version.title });
    let restoredFirstBlockId: string | undefined;
    version.blocks.forEach((versionBlock, index) => {
      const existingBlock = activeCanvasBlocks[index];
      if (existingBlock) {
        restoredFirstBlockId = restoredFirstBlockId ?? existingBlock.id;
        onUpdateBlock(existingBlock.id, {
          body: versionBlock.body,
          kind: versionBlock.kind,
          order: versionBlock.order,
          title: versionBlock.title,
        });
        return;
      }

      const createdBlockId = onCreateBlock(activeCanvas.id, versionBlock.kind);
      if (createdBlockId) {
        restoredFirstBlockId = restoredFirstBlockId ?? createdBlockId;
        onUpdateBlock(createdBlockId, {
          body: versionBlock.body,
          kind: versionBlock.kind,
          order: versionBlock.order,
          title: versionBlock.title,
        });
      }
    });
    activeCanvasBlocks.slice(version.blocks.length).forEach((block) => onDeleteBlock(block.id));
    selectSingleBlock(restoredFirstBlockId);
    setSelectedVersionId(version.id);
    setCompareVersionId(undefined);
    setIsVersionHistoryOpen(false);
  };

  const handleCopyDocument = () => {
    if (!activeCanvas) {
      return;
    }

    const copiedCanvasId = onCopyCanvas(activeCanvas.id);
    if (copiedCanvasId) {
      setActiveCanvasId(copiedCanvasId);
      selectSingleBlock(undefined);
    }
    setIsDocumentMenuOpen(false);
  };

  const handleConfirmDeleteDocument = (canvasId: string) => {
    const currentIndex = workspace.canvases.findIndex((canvas) => canvas.id === canvasId);
    const fallbackCanvas = workspace.canvases[currentIndex + 1] ?? workspace.canvases[currentIndex - 1];
    onDeleteCanvas(canvasId);
    setActiveCanvasId(fallbackCanvas?.id);
    selectSingleBlock(undefined);
    setDeleteCanvasCandidate(undefined);
    setIsDocumentMenuOpen(false);
    if (isDocumentMaximized) {
      setIsDocumentMaximized(false);
    }
  };

  const handleInviteAgentToDocumentDiscussion = (roleKey: ChannelCanvasRoleAgentKey) => {
    setAgentChat((current) => {
      const shouldKeepConversation = current?.roleKey === roleKey;
      return {
        isAgentPickerOpen: false,
        isUserPickerOpen: false,
        message: shouldKeepConversation ? current?.message : undefined,
        messages: shouldKeepConversation ? current?.messages ?? [] : [],
        participantMemberIds: [],
        participantRoleKeys: [roleKey],
        prompt: shouldKeepConversation ? current?.prompt ?? '' : '',
        roleKey,
        status: shouldKeepConversation && current?.status === 'generating' ? 'generating' : 'idle',
      };
    });
    setSlashCommandValue('');
    setIsSlashCommandMenuOpen(false);
    setIsSlashAgentRoleMenuOpen(false);
  };

  const handleAddDocumentDiscussionMember = (memberId: string) => {
    const nextMemberIds = documentDiscussionMemberIds.includes(memberId)
      ? documentDiscussionMemberIds
      : [...documentDiscussionMemberIds, memberId];
    persistDocumentDiscussionState({ memberIds: nextMemberIds });
    setIsDocumentDiscussionMemberPickerOpen(false);
  };

  const handleAddDocumentDiscussionAgent = (roleKey: ChannelCanvasRoleAgentKey) => {
    const nextRoleKeys = documentDiscussionRoleKeys.includes(roleKey)
      ? documentDiscussionRoleKeys
      : [...documentDiscussionRoleKeys, roleKey];
    persistDocumentDiscussionState({ roleKeys: nextRoleKeys });
    setIsDocumentDiscussionAgentPickerOpen(false);
  };

  const handleAddDocumentDiscussionManagedAgent = (agentId: string) => {
    const nextManagedAgentIds = documentDiscussionManagedAgentIds.includes(agentId)
      ? documentDiscussionManagedAgentIds
      : [...documentDiscussionManagedAgentIds, agentId];
    persistDocumentDiscussionState({ managedAgentIds: nextManagedAgentIds });
    setIsDocumentDiscussionAgentPickerOpen(false);
  };

  const handleSubmitDocumentDiscussionMessage = () => {
    const text = documentDiscussionDraft.trim();
    if (!text || !activeCanvas) {
      return;
    }

    const now = createUiTemporalIdPart();
    const contextSummary = activeCanvasBlocks
      .slice(0, 3)
      .map((block) => formatChannelDocumentTitle(block.title, '无标题块'))
      .join('、');
    const sharedContextText = `已读取当前文档 ${activeCanvasBlocks.length} 个内容块${contextSummary ? `：${contextSummary}` : ''}。`;
    const roleAgentReplies: ChannelCanvasDocumentDiscussionMessage[] = documentDiscussionRoleKeys.map((roleKey, index) => {
      const profile = channelCanvasRoleAgentProfiles[roleKey];
      const bodyToAppend = createChannelCanvasRoleAgentActionBody(roleKey, text, {
        blocks: activeCanvasBlocks,
        canvas: activeCanvas,
      });

      return {
        actionProposals: createChannelCanvasDocumentDiscussionActionProposals(profile.label),
        authorLabel: profile.label,
        authorType: 'agent',
        bodyToAppend,
        id: `document-discussion-${activeCanvas.id}-${now}-agent-${roleKey}-${index}`,
        text: `${sharedContextText}我会重点处理${profile.focus}。`,
        titleToAppend: `${profile.label} 讨论产出`,
      };
    });
    const managedAgentReplies: ChannelCanvasDocumentDiscussionMessage[] = documentDiscussionManagedAgents.map((agent, index) => ({
      actionProposals: createChannelCanvasDocumentDiscussionActionProposals(agent.name),
      authorLabel: agent.name,
      authorType: 'agent',
      bodyToAppend: createChannelCanvasManagedAgentActionBody(agent, text, {
        blocks: activeCanvasBlocks,
        canvas: activeCanvas,
      }),
      id: `document-discussion-${activeCanvas.id}-${now}-managed-${agent.id}-${index}`,
      text: `${sharedContextText}我会按“${agent.responsibility}”补充可执行内容。`,
      titleToAppend: `${agent.name} 讨论产出`,
    }));

    const nextMessages: ChannelCanvasDocumentDiscussionMessage[] = [
      ...documentDiscussionMessages,
      {
        authorLabel: '你',
        authorType: 'user',
        id: `document-discussion-${activeCanvas.id}-${now}-user`,
        text,
      },
      {
        authorLabel: '通用 AI',
        authorType: 'agent',
        id: `document-discussion-${activeCanvas.id}-${now}-general-ai`,
        text: `${sharedContextText}我会把讨论同步给已加入的成员和 Agent，并沉淀可写入文档的后续动作。`,
      },
      ...roleAgentReplies,
      ...managedAgentReplies,
    ];

    persistDocumentDiscussionState({ messages: nextMessages });
    setDocumentDiscussionDraft('');
  };

	  const handleAppendDocumentDiscussionAgentMessage = (messageId: string) => {
	    if (!activeCanvas) {
	      return;
	    }

    const message = documentDiscussionMessages.find((item) => item.id === messageId);
    if (!message?.bodyToAppend || message.isAppendedToDocument) {
      return;
    }

    const createdBlockId = onCreateBlock(activeCanvas.id, 'note');
    if (!createdBlockId) {
      return;
    }

    onUpdateBlock(createdBlockId, {
      body: message.bodyToAppend,
      title: message.titleToAppend ?? `${message.authorLabel} 讨论产出`,
    });
    selectSingleBlock(createdBlockId);
    const nextMessages = documentDiscussionMessages.map((item) =>
      item.id === messageId
        ? {
            ...item,
            actionProposals: item.actionProposals?.map((action) =>
              action.id === 'action-write-document'
                ? { ...action, resultLabel: '已写入文档', status: 'done' as const }
                : action,
            ),
            isAppendedToDocument: true,
          }
        : item,
    );
    persistDocumentDiscussionState({ messages: nextMessages });
  };

  const updateDocumentDiscussionAction = (
    messageId: string,
    actionId: string,
    patch: Partial<Pick<ChannelCanvasDocumentDiscussionActionProposal, 'resultLabel' | 'status'>>,
  ) => {
    const nextMessages = documentDiscussionMessages.map((message) =>
      message.id === messageId
        ? {
            ...message,
            actionProposals: message.actionProposals?.map((action) =>
              action.id === actionId ? { ...action, ...patch } : action,
            ),
          }
        : message,
    );
    persistDocumentDiscussionState({ messages: nextMessages });
  };

  const executeDocumentDiscussionAction = (
    message: ChannelCanvasDocumentDiscussionMessage,
    action: ChannelCanvasDocumentDiscussionActionProposal,
  ) => {
    if (action.kind === 'create_list_item') {
      const targetList = workspace.lists.find((list) => list.status === 'active') ?? workspace.lists[0];
      const createdItemId = targetList ? onCreateListItem(targetList.id) : undefined;
      if (createdItemId) {
        onUpdateListItem(createdItemId, {
          title: `${message.authorLabel} 后续动作`,
        });
        updateDocumentDiscussionAction(message.id, action.id, {
          resultLabel: '已创建 List item',
          status: 'done',
        });
      }
      return;
    }

    updateDocumentDiscussionAction(message.id, action.id, {
      resultLabel: `已确认：${action.label}`,
      status: 'confirmed',
    });
  };

  const handleDocumentDiscussionAction = (messageId: string, actionId: string) => {
    const message = documentDiscussionMessages.find((item) => item.id === messageId);
    const action = message?.actionProposals?.find((item) => item.id === actionId);
    if (!message || !action || action.status === 'confirmed' || action.status === 'done') {
      return;
    }

    if (action.confirmationRequired) {
      setDocumentDiscussionActionCandidate({ actionId, messageId });
      return;
    }

    executeDocumentDiscussionAction(message, action);
  };

  const handleConfirmDocumentDiscussionAction = () => {
    const message = documentDiscussionMessages.find((item) => item.id === documentDiscussionActionCandidate?.messageId);
    const action = message?.actionProposals?.find((item) => item.id === documentDiscussionActionCandidate?.actionId);
    if (message && action) {
      executeDocumentDiscussionAction(message, action);
    }
    setDocumentDiscussionActionCandidate(undefined);
  };

  const handleGenerateAgentDocumentContent = async () => {
    if (!activeCanvas || !agentChat) {
      return;
    }

    const profile = channelCanvasRoleAgentProfiles[agentChat.roleKey];
    const userPrompt = agentChat.prompt.trim();
    if (!userPrompt) {
      return;
    }
    const conversationMessages: NonNullable<CognitiveOsBackendDocumentAgentDraftRequest['conversationMessages']> = [
      ...agentChat.messages.map((message) => ({
        content: message.text,
        role: message.role === 'agent' ? ('assistant' as const) : ('user' as const),
      })),
      { content: userPrompt, role: 'user' as const },
    ];
    const request: CognitiveOsBackendDocumentAgentDraftRequest = {
      collaborators: agentDiscussionCollaborators,
      conversationMessages,
      contextBlocks: activeCanvasBlocks.map((block) => ({
        body: stripChannelCanvasHtmlToText(block.body).slice(0, 1200),
        title: formatChannelDocumentTitle(block.title, '无标题块'),
      })),
      documentTitle: activeCanvasTitle,
      roleFocus: profile.focus,
      roleLabel: profile.label,
      userPrompt,
    };
    let body = createChannelCanvasRoleAgentActionBody(agentChat.roleKey, userPrompt, {
      blocks: activeCanvasBlocks,
      canvas: activeCanvas,
    });
    let status: ChannelCanvasAgentChatState['status'] = 'generated';
    let message = '原型模式：已用本地规则生成内容，并追加到当前文档。';

    if (documentAgentApi) {
      setAgentChat((current) => (current ? { ...current, message: '正在让 ChatGPT 生成内容...', status: 'generating' } : current));
      try {
        const response = await documentAgentApi.generateDocumentAgentDraft(request);
        body = sanitizeChannelCanvasRichTextHtml(formatChannelCanvasRichTextBody(response.content));
        status = 'generated';
        message = '已由 ChatGPT 真实模型生成内容，并追加到当前文档。';
      } catch (error) {
        const errorMessage = error instanceof Error && error.message.trim() ? error.message.trim() : undefined;
        const failureMessage = errorMessage
          ? `ChatGPT 调用失败（${errorMessage}），未写入本地模拟内容。`
          : 'ChatGPT 调用失败，未写入本地模拟内容。';
        setAgentChat((current) =>
          current
            ? {
                ...current,
                message: failureMessage,
                status: 'error',
              }
            : current,
        );
        return;
      }
    }

    const createdBlockId = onCreateBlock(activeCanvas.id, 'note');
    if (!createdBlockId) {
      return;
    }

    onUpdateBlock(createdBlockId, {
      body,
      title: profile.title,
    });
    selectSingleBlock(createdBlockId);
    const resultSummary = stripChannelCanvasHtmlToText(body)
      .replace(/[：:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const resultText = `已写入文档：${resultSummary.slice(0, 120)}`;
    const messageIdPrefix = `agent-chat-${createdBlockId}-${agentChat.messages.length}`;
    setAgentChat((current) =>
      current
        ? {
            ...current,
            message,
            messages: [
              ...agentChat.messages,
              {
                id: `${messageIdPrefix}-user`,
                role: 'user',
                speakerLabel: '你',
                text: userPrompt,
              },
              {
                id: `${messageIdPrefix}-result`,
                role: 'agent',
                roleKey: agentChat.roleKey,
                speakerLabel: profile.label,
                text: resultText,
              },
            ],
            prompt: '',
            status,
          }
        : current,
    );
  };

  const handleCreateMediaBlockFromFile = async (
    file: File,
    kind: Extract<ChannelCanvasBlockKind, 'attachment' | 'image'>,
    anchorBlock?: ChannelCanvasBlock,
  ) => {
    if (!activeCanvas) {
      return;
    }

    const createdBlockId = onCreateBlock(activeCanvas.id, kind);
    if (!createdBlockId) {
      return;
    }

    const mediaPayload = await createChannelCanvasMediaPayloadFromFile(file);
    const patch: ChannelCanvasBlockPatch = {
      body: serializeChannelCanvasMediaPayload(mediaPayload),
      title: file.name || (kind === 'image' ? '图片' : '附件'),
    };
    if (anchorBlock) {
      patch.order = getBlockInsertionOrdersBelow(anchorBlock, 1)[0];
    }
    onUpdateBlock(createdBlockId, patch);
    selectSingleBlock(createdBlockId);
  };

  const handleDocumentPaste = (event: ReactClipboardEvent<HTMLElement>) => {
    const imageFiles = getChannelCanvasPastedImageFiles(event.clipboardData);
    if (imageFiles.length === 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    setSlashCommandValue('');
    setIsSlashCommandMenuOpen(false);
    setIsSlashAgentRoleMenuOpen(false);
    void Promise.all(imageFiles.map((file) => handleCreateMediaBlockFromFile(file, 'image')));
  };

  const openDirectMediaFilePicker = (
    kind: Extract<ChannelCanvasBlockKind, 'attachment' | 'image'>,
    anchorBlock?: ChannelCanvasBlock,
  ) => {
    const inputId = kind === 'image' ? directChannelCanvasImageInputId : directChannelCanvasAttachmentInputId;
    const input =
      typeof document === 'undefined' ? null : (document.getElementById(inputId) as HTMLInputElement | null);
    if (!input) {
      return;
    }

    setPendingDirectMediaInsertion({
      anchorBlockId: anchorBlock?.id,
      kind,
    });
    input.value = '';
    const fileInput = input as HTMLInputElement & { showPicker?: () => void };
    if (typeof fileInput.showPicker === 'function') {
      fileInput.showPicker();
    } else {
      fileInput.click();
    }
    clearBottomSlashCommand();
    if (anchorBlock) {
      closeInlineSlashCommand();
    }
  };

  const handleDirectMediaFileChange =
    (kind: Extract<ChannelCanvasBlockKind, 'attachment' | 'image'>) =>
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.currentTarget.files?.[0];
      const pendingInsertion = pendingDirectMediaInsertion;
      setPendingDirectMediaInsertion(undefined);
      const anchorBlock = pendingInsertion?.anchorBlockId
        ? activeCanvasBlocks.find((block) => block.id === pendingInsertion.anchorBlockId)
        : undefined;
      if (!file) {
        return;
      }

      void handleCreateMediaBlockFromFile(file, pendingInsertion?.kind ?? kind, anchorBlock);
    };

  const handleCreateBlockByOption = (option: ChannelCanvasSlashCommandOption, anchorBlock?: ChannelCanvasBlock) => {
    if (!activeCanvas) {
      return;
    }

    if (option.opensAgentPicker) {
      if (anchorBlock) {
        setIsInlineSlashAgentRoleMenuOpen(true);
      } else {
        setIsSlashAgentRoleMenuOpen(true);
      }
      return;
    }

    if (option.roleAgentKey) {
      handleInviteAgentToDocumentDiscussion(option.roleAgentKey);
      if (anchorBlock) {
        closeInlineSlashCommand();
      }
      return;
    }

    if (option.kind === 'image' || option.kind === 'attachment') {
      openDirectMediaFilePicker(option.kind, anchorBlock);
      return;
    }

    const createdBlockId = onCreateBlock(activeCanvas.id, option.kind);
    if (createdBlockId) {
      const patch: ChannelCanvasBlockPatch = {};
      if (anchorBlock) {
        patch.order = getBlockInsertionOrdersBelow(anchorBlock, 1)[0];
      }
      if (option.defaultTitle) {
        patch.title = option.defaultTitle;
      }
      if (option.kind === 'list_ref') {
        const defaultList = workspace.lists.find((list) => list.status === 'active') ?? workspace.lists[0];
        patch.body = defaultList ? serializeChannelCanvasListRef(defaultList.id) : '';
      }
      if (option.defaultBody !== undefined) {
        patch.body = option.defaultBody;
      }
      if (Object.keys(patch).length > 0) {
        onUpdateBlock(createdBlockId, patch);
      }
      selectSingleBlock(createdBlockId);
    }
    clearBottomSlashCommand();
    if (anchorBlock) {
      closeInlineSlashCommand();
    }
  };

  const handleCreateBlockFromInlineText = (value = slashCommandValue, anchorBlock?: ChannelCanvasBlock) => {
    if (!activeCanvas) {
      return;
    }

    const directText = value.trim();
    if (!directText) {
      return;
    }

    const createdBlockId = onCreateBlock(activeCanvas.id, 'note');
    if (createdBlockId) {
      const patch: ChannelCanvasBlockPatch = {
        body: directText,
        title: '',
      };
      if (anchorBlock) {
        patch.order = getBlockInsertionOrdersBelow(anchorBlock, 1)[0];
      }
      onUpdateBlock(createdBlockId, patch);
      selectSingleBlock(createdBlockId);
    }
    clearBottomSlashCommand();
    if (anchorBlock) {
      closeInlineSlashCommand();
    }
  };

  const handleSlashCommandChange = (value: string) => {
    setSlashCommandValue(value);
    setIsSlashCommandMenuOpen(value.trimStart().startsWith('/'));
    setIsSlashAgentRoleMenuOpen(false);
  };

  const handleSlashCommandKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setSlashCommandValue('');
      setIsSlashCommandMenuOpen(false);
      setIsSlashAgentRoleMenuOpen(false);
      return;
    }

    if (event.key === 'Enter' && isSlashCommandMenuOpen && isSlashAgentRoleMenuOpen) {
      event.preventDefault();
      handleInviteAgentToDocumentDiscussion(channelCanvasRoleAgentKeys[0]);
      return;
    }

    if (event.key === 'Enter' && isSlashCommandMenuOpen) {
      event.preventDefault();
      handleCreateBlockByOption(visibleSlashCommandOptions[0] ?? channelCanvasSlashCommandOptions[0]);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      handleCreateBlockFromInlineText();
    }
  };

  const handleInlineSlashCommandChange = (value: string) => {
    setInlineSlashCommandValue(value);
    setIsInlineSlashCommandMenuOpen(value.trimStart().startsWith('/'));
    setIsInlineSlashAgentRoleMenuOpen(false);
  };

  const handleInlineSlashCommandKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      closeInlineSlashCommand();
      return;
    }

    if (!inlineSlashAnchorBlock) {
      return;
    }

    if (event.key === 'Enter' && isInlineSlashCommandMenuOpen && isInlineSlashAgentRoleMenuOpen) {
      event.preventDefault();
      handleInviteAgentToDocumentDiscussion(channelCanvasRoleAgentKeys[0]);
      closeInlineSlashCommand();
      return;
    }

    if (event.key === 'Enter' && isInlineSlashCommandMenuOpen) {
      event.preventDefault();
      handleCreateBlockByOption(visibleInlineSlashCommandOptions[0] ?? channelCanvasSlashCommandOptions[0], inlineSlashAnchorBlock);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      handleCreateBlockFromInlineText(inlineSlashCommandValue, inlineSlashAnchorBlock);
    }
  };

  const getBlockInsertionOrdersBelow = (targetBlock: ChannelCanvasBlock, insertedBlockCount: number) => {
    const targetIndex = activeCanvasBlocks.findIndex((block) => block.id === targetBlock.id);
    const nextBlock = targetIndex >= 0 ? activeCanvasBlocks[targetIndex + 1] : undefined;

    if (nextBlock && nextBlock.order > targetBlock.order) {
      const orderStep = (nextBlock.order - targetBlock.order) / (insertedBlockCount + 1);
      return Array.from({ length: insertedBlockCount }, (_, index) => targetBlock.order + orderStep * (index + 1));
    }

    return Array.from({ length: insertedBlockCount }, (_, index) => targetBlock.order + index + 1);
  };

  const handleCopyBlocks = (operationBlocks: ChannelCanvasBlock[]) => {
    setBlockClipboard({ blocks: operationBlocks, operation: 'copy' });
    setSelectedBlockIds(operationBlocks.map((operationBlock) => operationBlock.id));
  };

  const handleCopyBlock = (block: ChannelCanvasBlock) => {
    handleCopyBlocks(getSelectedOperationBlocks(block));
  };

  const handleCutBlocks = (operationBlocks: ChannelCanvasBlock[]) => {
    const deletedBlockIds = new Set(operationBlocks.map((operationBlock) => operationBlock.id));
    const firstDeletedIndex = Math.min(
      ...operationBlocks.map((operationBlock) => activeCanvasBlocks.findIndex((candidate) => candidate.id === operationBlock.id)),
    );
    const fallbackBlock =
      activeCanvasBlocks.find((candidate, index) => index > firstDeletedIndex && !deletedBlockIds.has(candidate.id)) ??
      [...activeCanvasBlocks].reverse().find((candidate) => !deletedBlockIds.has(candidate.id));

    setBlockClipboard({ blocks: operationBlocks, operation: 'cut' });
    operationBlocks.forEach((operationBlock) => onDeleteBlock(operationBlock.id));
    selectSingleBlock(fallbackBlock?.id);
  };

  const handleCutBlock = (block: ChannelCanvasBlock) => {
    handleCutBlocks(getSelectedOperationBlocks(block));
  };

  const handlePasteBlockBelow = (targetBlock: ChannelCanvasBlock) => {
    if (!activeCanvas || !blockClipboard) {
      return;
    }

    const insertionOrders = getBlockInsertionOrdersBelow(targetBlock, blockClipboard.blocks.length);
    const pastedBlockIds: string[] = [];

    blockClipboard.blocks.forEach((clipboardBlock, index) => {
      const pastedBlockId = onCreateBlock(activeCanvas.id, clipboardBlock.kind);
      if (!pastedBlockId) {
        return;
      }

      onUpdateBlock(pastedBlockId, {
        body: clipboardBlock.body,
        kind: clipboardBlock.kind,
        order: insertionOrders[index],
        title: clipboardBlock.title,
      });
      pastedBlockIds.push(pastedBlockId);
    });

    if (pastedBlockIds.length > 0) {
      setBlockLineSelectionSegments([]);
      setSelectedBlockIds(pastedBlockIds);
    }
  };

  const handleBlockShortcutKeyDown = (event: KeyboardEvent<HTMLElement>, block: ChannelCanvasBlock) => {
    const target = event.target;
    if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]')) {
      return;
    }

    const shortcutKey = event.key.toLowerCase();
    const hasClipboardModifier = event.metaKey || event.ctrlKey;
    if (hasClipboardModifier && shortcutKey === 'c') {
      event.preventDefault();
      handleCopyBlock(block);
      return;
    }
    if (hasClipboardModifier && shortcutKey === 'x') {
      event.preventDefault();
      handleCutBlock(block);
      return;
    }
    if (hasClipboardModifier && shortcutKey === 'v') {
      event.preventDefault();
      handlePasteBlockBelow(block);
      return;
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      setDeleteBlockCandidate(getSelectedOperationBlocks(block));
    }
  };

  const getSlashCommandOptionIconLabel = (option: ChannelCanvasSlashCommandOption) =>
    option.iconLabel ??
    (option.label === '文本'
      ? 'T'
      : option.label === '标题 1'
        ? 'H1'
        : option.label === '待办事项'
          ? '☐'
          : option.label === '图片'
            ? '图'
            : option.label === '附件'
              ? '附'
              : option.label === 'List'
                ? 'L'
                : '表');

  const renderSlashCommandMenu = ({
    isAgentRoleMenuOpen,
    onBackToBlockTypes,
    onInviteAgent,
    onSelectOption,
    options,
  }: {
    isAgentRoleMenuOpen: boolean;
    onBackToBlockTypes: () => void;
    onInviteAgent: (roleKey: ChannelCanvasRoleAgentKey) => void;
    onSelectOption: (option: ChannelCanvasSlashCommandOption) => void;
    options: ChannelCanvasSlashCommandOption[];
  }) => (
    <div
      className="slack-canvas-slash-menu"
      role="menu"
      aria-label={isAgentRoleMenuOpen ? '选择文档 Agent' : '文档块类型菜单'}
    >
      {isAgentRoleMenuOpen ? (
        <>
          <button aria-label="返回块类型" onClick={onBackToBlockTypes} role="menuitem" type="button">
            <span className="slack-canvas-slash-menu-icon" aria-hidden="true">←</span>
            <span>返回块类型</span>
            <small aria-hidden="true">回到插入菜单</small>
          </button>
          {channelCanvasRoleAgentKeys.map((roleKey) => {
            const profile = channelCanvasRoleAgentProfiles[roleKey];
            return (
              <button
                aria-label={profile.label}
                key={roleKey}
                onClick={() => onInviteAgent(roleKey)}
                role="menuitem"
                type="button"
              >
                <span className="slack-canvas-slash-menu-icon" aria-hidden="true">AI</span>
                <span>{profile.label}</span>
                <small aria-hidden="true">{profile.focus}</small>
              </button>
            );
          })}
        </>
      ) : (
        options.map((option) => (
          <button
            aria-label={option.label}
            key={option.label}
            onClick={() => onSelectOption(option)}
            role="menuitem"
            type="button"
          >
            <span className="slack-canvas-slash-menu-icon" aria-hidden="true">
              {getSlashCommandOptionIconLabel(option)}
            </span>
            <span>{option.label}</span>
            <small aria-hidden="true">{option.hint}</small>
          </button>
        ))
      )}
    </div>
  );

  const renderBlockOperationToolbar = (block: ChannelCanvasBlock, blockTitle: string) => {
    if (block.id !== selectedBlockId) {
      return null;
    }

    const operationBlocks = getSelectedOperationBlocks(block);
    const operationBlockCount = operationBlocks.length;
    const operationTargetLabel = operationBlockCount > 1 ? `${operationBlockCount} 个块` : `${blockTitle} 块`;
    const pasteBlockCount = blockClipboard?.blocks.length ?? 0;
    const clipboardTitle =
      pasteBlockCount > 1
        ? `${pasteBlockCount} 个块`
        : blockClipboard?.blocks[0]?.title.trim() || '无标题块';

    return (
      <div className="slack-canvas-block-operation-toolbar" role="toolbar" aria-label={`${operationTargetLabel}操作`}>
        <button
          aria-label={operationBlockCount > 1 ? `剪切选中的 ${operationBlockCount} 个块` : `剪切块：${blockTitle}`}
          onClick={() => handleCutBlocks(operationBlocks)}
          title="剪切块"
          type="button"
        >
          <Scissors size={14} aria-hidden="true" />
        </button>
        <button
          aria-label={operationBlockCount > 1 ? `复制选中的 ${operationBlockCount} 个块` : `复制块：${blockTitle}`}
          onClick={() => handleCopyBlocks(operationBlocks)}
          title="复制块"
          type="button"
        >
          <Copy size={14} aria-hidden="true" />
        </button>
        <button
          aria-label={pasteBlockCount > 1 ? `粘贴 ${pasteBlockCount} 个块到下方：${blockTitle}` : `粘贴块到下方：${blockTitle}`}
          disabled={!blockClipboard}
          onClick={() => handlePasteBlockBelow(block)}
          title={blockClipboard ? `粘贴：${clipboardTitle}` : '剪贴板为空'}
          type="button"
        >
          <Clipboard size={14} aria-hidden="true" />
        </button>
        <button
          aria-label={operationBlockCount > 1 ? `删除选中的 ${operationBlockCount} 个块` : `删除块：${blockTitle}`}
          className="danger"
          onClick={() => setDeleteBlockCandidate(operationBlocks)}
          title="删除块"
          type="button"
        >
          <Trash2 size={14} aria-hidden="true" />
        </button>
      </div>
    );
  };

  const handleDeleteBlocks = (blockIds: string[]) => {
    const deletedBlockIds = new Set(blockIds);
    blockIds.forEach((blockId) => onDeleteBlock(blockId));
    setSelectedBlockIds((current) => current.filter((blockId) => !deletedBlockIds.has(blockId)));
    setBlockLineSelectionSegments((current) => current.filter((segment) => !deletedBlockIds.has(segment.blockId)));
    setDeleteBlockCandidate(undefined);
  };

  const getBlockLineSelectionSegment = (blockId: string) =>
    blockLineSelectionSegments.find((segment) => segment.blockId === blockId);

  const renderBlockLineSelectionSegment = (blockId: string) => {
    const segment = getBlockLineSelectionSegment(blockId);
    if (!segment) {
      return null;
    }

    return (
      <div
        aria-hidden="true"
        className="slack-canvas-block-line-selection"
        data-canvas-block-line-selection-id={blockId}
        style={{
          height: segment.height,
          left: segment.left,
          top: segment.top,
          width: segment.width,
        }}
      />
    );
  };

  const handleAddCanvasComment = (commentInput: Omit<ChannelCanvasComment, 'createdAt' | 'id'>) => {
    if (!activeCanvas) {
      return undefined;
    }

    const commentText = commentInput.text.trim();
    if (!commentText) {
      return undefined;
    }

    const comment: ChannelCanvasComment = {
      ...commentInput,
      anchorText: commentInput.anchorText?.trim() || undefined,
      createdAt: new Date().toISOString(),
      id: `comment-${activeCanvas.id}-${createUiTemporalIdPart()}`,
      text: commentText,
    };
    onUpdateCanvas(activeCanvas.id, {
      sourceRefs: [...activeCanvas.sourceRefs, serializeChannelCanvasCommentRef(comment)],
    });

    return comment;
  };

  const handleSubmitDocumentComment = () => {
    const comment = handleAddCanvasComment({
      scope: 'document',
      text: documentCommentDraft,
    });
    if (comment) {
      setDocumentCommentDraft('');
    }
  };

  return (
    <section className="channel-work-artifacts slack-canvas-surface" aria-label="频道文档">
      <input
        accept="image/*"
        aria-label="选择要插入的图片"
        className="slack-canvas-media-file-input"
        id={directChannelCanvasImageInputId}
        onChange={handleDirectMediaFileChange('image')}
        type="file"
      />
      <input
        aria-label="选择要插入的附件"
        className="slack-canvas-media-file-input"
        id={directChannelCanvasAttachmentInputId}
        onChange={handleDirectMediaFileChange('attachment')}
        type="file"
      />
      {workspace.canvases.length === 0 ? (
        <div className="slack-canvas-empty">
          <p className="empty-note">当前频道还没有文档。后续可从模板、讨论或决策创建。</p>
          <button className="secondary-action compact-action" onClick={handleCreateDocument} type="button">
            <Plus size={14} aria-hidden="true" />
            新建文档
          </button>
        </div>
      ) : (
        <div className="slack-canvas-page">
          <div className="slack-canvas-library-layout document-focused">
            <nav className="slack-canvas-directory" aria-label="频道文档目录">
              <div className="slack-canvas-directory-heading">
                <FileText size={15} aria-hidden="true" />
                <strong>本频道目录</strong>
              </div>
              <div className="slack-canvas-directory-group">
                <span>讨论群文档</span>
                <button
                  className={activeCanvas?.id === workspace.canvases[0]?.id ? 'active' : undefined}
                  onClick={() => setActiveCanvasId(workspace.canvases[0]?.id)}
                  type="button"
                >
                  预算审批叙事
                </button>
              </div>
              <div className="slack-canvas-directory-group">
                <span>频道文档</span>
                {workspace.canvases.map((canvas) => {
                  const documentTitle = formatChannelDocumentTitle(canvas.title);

                  return (
                    <button
                      className={canvas.id === activeCanvas?.id ? 'active' : undefined}
                      key={canvas.id}
                      onClick={() => setActiveCanvasId(canvas.id)}
                      type="button"
                    >
                      {documentTitle}
                    </button>
                  );
                })}
              </div>
            </nav>
            <div className="slack-canvas-editor-panel document-focused">
              <div className="slack-canvas-topbar">
                <div className="slack-canvas-tabs" role="tablist" aria-label="频道文档">
                  {workspace.canvases.map((canvas) => {
                    const blocks = blocksByCanvasId.get(canvas.id) ?? [];
                    const documentTitle = formatChannelDocumentTitle(canvas.title);

                    return (
                      <button
                        aria-label={documentTitle}
                        aria-selected={canvas.id === activeCanvas?.id}
                        className={canvas.id === activeCanvas?.id ? 'active' : undefined}
                        key={canvas.id}
                        onClick={() => setActiveCanvasId(canvas.id)}
                        role="tab"
                        type="button"
                      >
                        <FileText size={14} aria-hidden="true" />
                        <span>{documentTitle}</span>
                        <strong>{blocks.length}</strong>
                      </button>
                    );
                  })}
                </div>
                <div className="slack-canvas-toolbar">
                  <button className="secondary-action compact-action" onClick={handleCreateDocument} type="button">
                    <Plus size={14} aria-hidden="true" />
                    新建文档
                  </button>
                  <button className="ghost-action compact-action" type="button">
                    打开目录
                  </button>
                  <button
                    className="secondary-action compact-action"
                    onClick={() => setIsDocumentMaximized(true)}
                    type="button"
                  >
                    最大化文档
                  </button>
                  <div className="slack-canvas-document-menu-shell">
                    <button
                      aria-expanded={isDocumentMenuOpen}
                      aria-label="文档更多操作"
                      className="slack-list-icon-button"
                      onClick={() => setIsDocumentMenuOpen((current) => !current)}
                      type="button"
                    >
                      <MoreVertical size={15} aria-hidden="true" />
                    </button>
                    {isDocumentMenuOpen && (
                      <div
                        aria-label="文档更多操作菜单"
                        className="slack-list-column-menu slack-canvas-document-menu"
                        role="menu"
                      >
                        <button onClick={() => handleExportDocument('word')} role="menuitem" type="button">
                          <FileText size={14} aria-hidden="true" />
                          导出为 Word
                        </button>
                        <button onClick={() => handleExportDocument('pdf')} role="menuitem" type="button">
                          <FileText size={14} aria-hidden="true" />
                          导出为 PDF
                        </button>
                        <button onClick={() => handleExportDocument('image')} role="menuitem" type="button">
                          <PanelTop size={14} aria-hidden="true" />
                          导出为图片
                        </button>
                        <span className="slack-canvas-document-menu-separator" aria-hidden="true" />
                        <button onClick={handleSaveCurrentVersion} role="menuitem" type="button">
                          <History size={14} aria-hidden="true" />
                          保存当前版本
                        </button>
                        <button onClick={handleOpenVersionHistory} role="menuitem" type="button">
                          <RotateCcw size={14} aria-hidden="true" />
                          版本历史
                        </button>
                        <span className="slack-canvas-document-menu-separator" aria-hidden="true" />
                        <button onClick={handleCopyDocument} role="menuitem" type="button">
                          <Copy size={14} aria-hidden="true" />
                          复制文档
                        </button>
                        <button
                          className="danger"
                          onClick={() => {
                            if (activeCanvas) {
                              setDeleteCanvasCandidate(activeCanvas);
                            }
                            setIsDocumentMenuOpen(false);
                          }}
                          role="menuitem"
                          type="button"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          删除文档
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {activeCanvas && (
                <article className="slack-canvas-document wide" aria-label={`${activeCanvasTitle} 文档`} onPaste={handleDocumentPaste}>
              <header className="slack-canvas-document-header">
                <span className="slack-canvas-document-icon" aria-hidden="true">文</span>
                <span>{channelCanvasPurposeLabel[activeCanvas.purpose]}</span>
                <h3 aria-label={activeCanvasTitle}>
                  <input
                    aria-label="文档标题"
                    className="slack-canvas-title-input"
                    onChange={(event) => onUpdateCanvas(activeCanvas.id, { title: event.target.value })}
                    value={normalizeChannelDocumentTitle(activeCanvas.title)}
                  />
                </h3>
                <div className="slack-canvas-meta">
                  <Badge tone={activeCanvas.status === 'active' ? 'positive' : 'neutral'}>自动保存</Badge>
                  <span>{activeCanvasBlocks.length} 个内容块</span>
                  <span>更新于 {activeCanvas.updatedAt.slice(0, 10)}</span>
                </div>
              </header>

              <div className="artifact-ref-row" aria-label={`${activeCanvasTitle} 来源`}>
                {activeCanvasVisibleSourceRefs.slice(0, 5).map((ref) => (
                  <span key={ref}>{ref}</span>
                ))}
              </div>

              <div
                className={`slack-canvas-block-list${blockDragSelection?.scope === 'document' ? ' drag-selecting' : ''}`}
                onPointerDown={(event) => handleBlockListDragSelectPointerDown(event, 'document')}
              >
                {activeCanvasBlocks.map((block) => {
                  const blockTitle = block.title.trim() || '无标题块';
                  const hasLineSelection = Boolean(getBlockLineSelectionSegment(block.id));
                  const hasTableLineSelection = hasLineSelection && isChannelCanvasTableBlock(block);

                  return (
                    <Fragment key={block.id}>
                    <section
                      aria-label={`文档块：${blockTitle}`}
                      className={`slack-canvas-block-shell${selectedBlockIds.includes(block.id) ? ' selected' : ''}${
                        hasLineSelection ? ' line-selected' : ''
                      }${hasTableLineSelection ? ' table-line-selected' : ''}`}
                      data-canvas-block-id={block.id}
                      onKeyDown={(event) => handleBlockShortcutKeyDown(event, block)}
                      onPointerDown={(event) => handleSelectBlock(event, block)}
                      role="group"
                      tabIndex={0}
                    >
                      {renderBlockLineSelectionSegment(block.id)}
                      <div className="slack-canvas-block-controls">
                        <button
                          aria-label={`添加块：${blockTitle}`}
                          onClick={() => {
                            const createdBlockId = onCreateBlock(activeCanvas.id, 'note');
                            if (createdBlockId) {
                              selectSingleBlock(createdBlockId);
                            }
                          }}
                          type="button"
                        >
                          <Plus size={14} aria-hidden="true" />
                        </button>
                        <button aria-label={`拖拽块：${blockTitle}`} type="button">
                          <GripVertical size={14} aria-hidden="true" />
                        </button>
                      </div>
                      {renderBlockOperationToolbar(block, blockTitle)}
                      <div className="slack-canvas-block-content">
                        {shouldShowChannelCanvasBlockTitleField(block) ? (
                          <label className="slack-canvas-block-title-field">
                            <span aria-hidden="true" />
                            <input
                              aria-label={`块标题：${blockTitle}`}
                              onChange={(event) => onUpdateBlock(block.id, { title: event.target.value })}
                              onFocus={() => selectBlockFromEditorFocus(block.id)}
                              value={block.title}
                            />
                          </label>
                        ) : null}
                        {isChannelCanvasMediaBlock(block) ? (
                          <ChannelCanvasMediaBlockEditor
                            block={block}
                            blockTitle={blockTitle}
                            isEditing={block.id === selectedBlockId}
                            onSelect={() => selectBlockFromEditorFocus(block.id)}
                            onUpdateBlock={onUpdateBlock}
                          />
                        ) : isChannelCanvasTodoBlock(block) ? (
                          <ChannelCanvasTodoBlockEditor
                            autoFocusFirstItem={block.id === selectedBlockId}
                            block={block}
                            blockTitle={blockTitle}
                            onSelect={() => selectBlockFromEditorFocus(block.id)}
                            onUpdateBlock={onUpdateBlock}
                          />
                        ) : isChannelCanvasTableBlock(block) ? (
                          <ChannelCanvasTableBlockEditor
                            block={block}
                            blockTitle={blockTitle}
                            onDeleteBlock={onDeleteBlock}
                            onSelect={() => selectBlockFromEditorFocus(block.id)}
                            onUpdateBlock={onUpdateBlock}
                          />
                        ) : isChannelCanvasListBlock(block) ? (
                          <ChannelCanvasListBlockEditor
                            block={block}
                            listItems={workspace.listItems}
                            lists={workspace.lists}
                            onCreateList={() => onCreateList({ preserveActiveTab: true })}
                            onCreateItem={onCreateListItem}
                            onUpdateBlock={onUpdateBlock}
                            onUpdateList={onUpdateList}
                            onUpdateItem={onUpdateListItem}
                          />
                        ) : (
                          <ChannelCanvasRichTextBlockEditor
                            block={block}
                            blockTitle={blockTitle}
                            isNativeSelectionMode={isBlockNativeSelectionMode}
                            onAddComment={handleAddCanvasComment}
                            onExitToInsertLine={() => openInlineSlashCommandAfterBlock(block)}
                            onSelect={() => selectBlockFromEditorFocus(block.id)}
                            onUpdateBlock={onUpdateBlock}
                          />
                        )}
                        {(() => {
                          const visibleBlockSourceRefs = getVisibleChannelCanvasSourceRefs(block.sourceRefs);

                          return visibleBlockSourceRefs.length > 0 ? (
                            <div className="artifact-ref-row" role="region" aria-label={`文档块来源：${blockTitle}`}>
                              {visibleBlockSourceRefs.slice(0, 6).map((ref) => (
                                <span key={ref}>{ref}</span>
                              ))}
                            </div>
                          ) : null;
                        })()}
                        {(block.linkedIdeaIds.length > 0 || block.linkedSignalIds.length > 0) && (
                          <div className="artifact-ref-row">
                            {[...block.linkedIdeaIds, ...block.linkedSignalIds].map((ref) => (
                              <span key={ref}>{ref}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    </section>
                    {inlineSlashAnchorBlockId === block.id ? (
                      <div className="slack-canvas-slash-command slack-canvas-inline-slash-command">
                        <div
                          className={
                            inlineSlashCommandValue ? 'slack-canvas-quick-insert active' : 'slack-canvas-quick-insert'
                          }
                        >
                          <GripVertical size={15} aria-hidden="true" />
                          <input
                            aria-label={`当前行输入 / 添加块：${blockTitle}`}
                            onChange={(event) => handleInlineSlashCommandChange(event.target.value)}
                            onFocus={() => {
                              if (inlineSlashCommandValue.trimStart().startsWith('/')) {
                                setIsInlineSlashCommandMenuOpen(true);
                              }
                            }}
                            onKeyDown={handleInlineSlashCommandKeyDown}
                            onPaste={handleDocumentPaste}
                            placeholder="键入 / 以插入..."
                            ref={inlineSlashCommandInputRef}
                            value={inlineSlashCommandValue}
                          />
                        </div>
                        {isInlineSlashCommandMenuOpen
                          ? renderSlashCommandMenu({
                              isAgentRoleMenuOpen: isInlineSlashAgentRoleMenuOpen,
                              onBackToBlockTypes: () => setIsInlineSlashAgentRoleMenuOpen(false),
                              onInviteAgent: (roleKey) => {
                                handleInviteAgentToDocumentDiscussion(roleKey);
                                closeInlineSlashCommand();
                              },
                              onSelectOption: (option) => handleCreateBlockByOption(option, block),
                              options: visibleInlineSlashCommandOptions,
                            })
                          : null}
                      </div>
                    ) : null}
                    </Fragment>
                  );
                })}
              </div>

              <div className="slack-canvas-slash-command">
                <div className={slashCommandValue ? 'slack-canvas-quick-insert active' : 'slack-canvas-quick-insert'}>
                  <GripVertical size={15} aria-hidden="true" />
                  <input
                    aria-label="输入 / 添加块"
                    onChange={(event) => handleSlashCommandChange(event.target.value)}
                    onFocus={() => {
                      if (slashCommandValue.trimStart().startsWith('/')) {
                        setIsSlashCommandMenuOpen(true);
                      }
                    }}
                    onKeyDown={handleSlashCommandKeyDown}
                    onPaste={handleDocumentPaste}
                    placeholder="键入 / 以插入..."
                    ref={slashCommandInputRef}
                    value={slashCommandValue}
                  />
                </div>
                {isSlashCommandMenuOpen
                  ? renderSlashCommandMenu({
                      isAgentRoleMenuOpen: isSlashAgentRoleMenuOpen,
                      onBackToBlockTypes: () => setIsSlashAgentRoleMenuOpen(false),
                      onInviteAgent: handleInviteAgentToDocumentDiscussion,
                      onSelectOption: handleCreateBlockByOption,
                      options: visibleSlashCommandOptions,
                    })
                  : null}
              </div>

              {agentChat && activeAgentProfile ? (
                <section
                  aria-label={`${activeAgentProfile.label} 对话`}
                  className="slack-canvas-agent-chat"
                  role="region"
                >
                  <div className="slack-canvas-agent-chat-header">
                    <span className="slack-canvas-agent-avatar" aria-hidden="true">AI</span>
                    <div>
                      <strong>{activeAgentProfile.label}</strong>
                      <p>我可以先和你确认要补充什么，再把结果写入文档。</p>
                    </div>
                    <button
                      aria-label={`关闭${activeAgentProfile.label} 对话`}
                      className="slack-list-icon-button"
                      onClick={() => setAgentChat(undefined)}
                      type="button"
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="slack-canvas-agent-chat-messages">
                    <p>
                      <strong>{activeAgentProfile.label}</strong>
                      <span>{activeAgentProfile.prompt}</span>
                    </p>
                    {agentChat.messages.map((message) => (
                      <p className={`slack-canvas-agent-chat-message ${message.role}`} key={message.id}>
                        <strong>{message.speakerLabel ?? (message.role === 'agent' ? activeAgentProfile.label : '你')}</strong>
                        <span>{message.text}</span>
                      </p>
                    ))}
                    {agentChat.status !== 'idle' ? (
                      <p className={`slack-canvas-agent-chat-result ${agentChat.status}`} role="status">
                        {agentChat.message}
                      </p>
                    ) : null}
                  </div>
                  <div className="slack-canvas-agent-chat-composer">
                    <textarea
                      aria-label={`对${activeAgentProfile.label} 说`}
                      disabled={agentChat.status === 'generating'}
                      onChange={(event) =>
                        setAgentChat((current) =>
                          current ? { ...current, message: undefined, prompt: event.target.value, status: 'idle' } : current,
                        )
                      }
                      onKeyDown={(event) => {
                        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                          event.preventDefault();
                          void handleGenerateAgentDocumentContent();
                        }
                      }}
                      placeholder="比如：帮我补充预算委员会复述材料和成功指标"
                      rows={2}
                      value={agentChat.prompt}
                    />
                    <button
                      className="primary-action compact-action"
                      disabled={agentChat.prompt.trim().length === 0 || agentChat.status === 'generating'}
                      onClick={() => void handleGenerateAgentDocumentContent()}
                      type="button"
                    >
                      {agentChat.status === 'generating' ? '生成中' : '生成文档内容'}
                      <Send size={14} aria-hidden="true" />
                    </button>
                  </div>
                </section>
              ) : null}

              <section className="slack-canvas-document-comments" aria-label={`${activeCanvasTitle} 文档评论`}>
                <div className="slack-canvas-document-comments-header">
                  <strong>评论</strong>
                  <span>{activeCanvasComments.length} 条</span>
                </div>
                {activeCanvasComments.length > 0 ? (
                  <div className="slack-canvas-document-comment-list">
                    {activeCanvasComments.map((comment) => (
                      <article className="slack-canvas-document-comment" key={comment.id}>
                        <div>
                          <strong>{comment.scope === 'annotation' ? '批注' : '评论'}</strong>
                          <time>{comment.createdAt.slice(0, 10)}</time>
                        </div>
                        {comment.anchorText ? <small>引用：{comment.anchorText}</small> : null}
                        <p>{comment.text}</p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="slack-canvas-document-comment-empty">暂无评论。</p>
                )}
                <div className="slack-canvas-document-comment-composer">
                  <input
                    aria-label="文档评论输入"
                    onChange={(event) => setDocumentCommentDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        handleSubmitDocumentComment();
                      }
                    }}
                    placeholder="添加文档评论"
                    type="text"
                    value={documentCommentDraft}
                  />
                  <button
                    className="secondary-action compact-action"
                    disabled={documentCommentDraft.trim().length === 0}
                    onClick={handleSubmitDocumentComment}
                    type="button"
                  >
                    发表评论
                  </button>
                </div>
              </section>
                </article>
              )}
            </div>
            {activeCanvas ? (
              <aside
                aria-label={`${activeCanvasTitle} 文档讨论区`}
                className="slack-canvas-document-discussion"
                role="region"
              >
                <div className="slack-canvas-document-discussion-header">
                  <span className="slack-canvas-agent-avatar" aria-hidden="true">AI</span>
                  <div>
                    <strong>文档讨论区</strong>
                    <p>围绕当前文档讨论、分工和协作。</p>
                  </div>
                </div>

                <div className="slack-canvas-document-discussion-context">
                  <span>当前文档</span>
                  <strong>{activeCanvasTitle}</strong>
                </div>

                <div className="slack-canvas-document-discussion-participants" aria-label="文档讨论参与者">
                  <span className="slack-canvas-agent-participant user">你</span>
                  <span className="slack-canvas-agent-participant ai">
                    <Bot size={13} aria-hidden="true" />
                    通用 AI
                  </span>
                  {documentDiscussionMembers.map((member) => (
                    <span className="slack-canvas-agent-participant user" key={member.id}>
                      {member.name}
                    </span>
                  ))}
                  {documentDiscussionRoleKeys.map((roleKey) => {
                    const profile = channelCanvasRoleAgentProfiles[roleKey];
                    return (
                      <span className="slack-canvas-agent-participant ai" key={roleKey}>
                        <Bot size={13} aria-hidden="true" />
                        {profile.label}
                      </span>
                    );
                  })}
                  {documentDiscussionManagedAgents.map((agent) => (
                    <span className="slack-canvas-agent-participant ai" key={agent.id}>
                      <Bot size={13} aria-hidden="true" />
                      {agent.name}
                    </span>
                  ))}
                </div>

                <div className="slack-canvas-document-discussion-actions">
                  <button
                    aria-expanded={isDocumentDiscussionMemberPickerOpen}
                    className="secondary-action compact-action"
                    onClick={() => {
                      setIsDocumentDiscussionMemberPickerOpen((current) => !current);
                      setIsDocumentDiscussionAgentPickerOpen(false);
                    }}
                    type="button"
                  >
                    <UserPlus size={14} aria-hidden="true" />
                    拉入成员
                  </button>
                  <button
                    aria-expanded={isDocumentDiscussionAgentPickerOpen}
                    className="secondary-action compact-action"
                    onClick={() => {
                      setIsDocumentDiscussionAgentPickerOpen((current) => !current);
                      setIsDocumentDiscussionMemberPickerOpen(false);
                    }}
                    type="button"
                  >
                    <Bot size={14} aria-hidden="true" />
                    拉入 AI Agent
                  </button>
                </div>

                {isDocumentDiscussionMemberPickerOpen ? (
                  <div className="slack-canvas-agent-inline-menu document-discussion-menu" role="menu" aria-label="可加入文档讨论的成员">
                    {documentDiscussionAvailableMembers.length > 0 ? (
                      documentDiscussionAvailableMembers.slice(0, 8).map((member) => (
                        <button
                          aria-label={member.name}
                          key={member.id}
                          onClick={() => handleAddDocumentDiscussionMember(member.id)}
                          role="menuitem"
                          type="button"
                        >
                          <span>{member.name.slice(0, 1)}</span>
                          <strong>{member.name}</strong>
                          <small>{member.role}</small>
                        </button>
                      ))
                    ) : (
                      <p className="empty-note">可加入的成员都已在讨论区。</p>
                    )}
                  </div>
                ) : null}

                {isDocumentDiscussionAgentPickerOpen ? (
                  <div className="slack-canvas-agent-inline-menu document-discussion-menu" role="menu" aria-label="可加入文档讨论的 AI">
                    {hasAvailableDocumentDiscussionAgents ? (
                      <>
                        {documentDiscussionAvailableAgentKeys.map((roleKey) => {
                          const profile = channelCanvasRoleAgentProfiles[roleKey];
                          return (
                            <button
                              aria-label={profile.label}
                              key={roleKey}
                              onClick={() => handleAddDocumentDiscussionAgent(roleKey)}
                              role="menuitem"
                              type="button"
                            >
                              <span>AI</span>
                              <strong>{profile.label}</strong>
                              <small>{profile.focus}</small>
                            </button>
                          );
                        })}
                        {documentDiscussionAvailableManagedAgents.map((agent) => (
                          <button
                            aria-label={agent.name}
                            key={agent.id}
                            onClick={() => handleAddDocumentDiscussionManagedAgent(agent.id)}
                            role="menuitem"
                            type="button"
                          >
                            <span>{agent.source === 'external' ? 'EXT' : 'AI'}</span>
                            <strong>{agent.name}</strong>
                            <small>{agent.source === 'external' ? agent.endpoint ?? agent.scope : `${agent.templateName} · ${agent.scope}`}</small>
                          </button>
                        ))}
                      </>
                    ) : (
                      <p className="empty-note">可加入的 AI 都已在讨论区。</p>
                    )}
                  </div>
                ) : null}

                <div className="slack-canvas-document-discussion-messages" aria-label="文档讨论消息">
                  <p className="slack-canvas-agent-chat-message agent">
                    <strong>通用 AI</strong>
                    <span>我会结合当前文档上下文协助梳理问题、分派角色和沉淀后续动作。</span>
                  </p>
	                  {documentDiscussionMessages.map((message) => (
	                    <p className={`slack-canvas-agent-chat-message ${message.authorType}`} key={message.id}>
	                      <strong>{message.authorLabel}</strong>
	                      <span>{message.text}</span>
	                      {message.bodyToAppend ? (
                        message.isAppendedToDocument ? (
                          <small className="slack-canvas-discussion-action-status">已写入文档</small>
                        ) : (
                          <button
                            className="secondary-action compact-action slack-canvas-discussion-write-action"
                            onClick={() => handleAppendDocumentDiscussionAgentMessage(message.id)}
                            type="button"
                          >
                            写入文档：{message.authorLabel}
	                          </button>
	                        )
	                      ) : null}
                        {message.actionProposals?.length ? (
                          <span className="slack-canvas-discussion-action-cards" role="group" aria-label={`动作提案：${message.authorLabel}`}>
                            {message.actionProposals.map((action) =>
                              action.status === 'confirmed' || action.status === 'done' ? (
                                <small className="slack-canvas-discussion-action-status" key={action.id}>
                                  {action.resultLabel ?? `已确认：${action.label}`}
                                </small>
                              ) : (
                                <button
                                  className="secondary-action compact-action slack-canvas-discussion-proposal-action"
                                  key={action.id}
                                  onClick={() => handleDocumentDiscussionAction(message.id, action.id)}
                                  type="button"
                                >
                                  确认动作：{action.label}
                                </button>
                              ),
                            )}
                          </span>
                        ) : null}
	                    </p>
	                  ))}
	                </div>

                <div className="slack-canvas-document-discussion-composer">
                  <textarea
                    aria-label="在文档讨论区发言"
                    onChange={(event) => setDocumentDiscussionDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                        event.preventDefault();
                        handleSubmitDocumentDiscussionMessage();
                      }
                    }}
                    placeholder="讨论问题、安排分工，或 @成员 / AI 跟进"
                    rows={3}
                    value={documentDiscussionDraft}
                  />
                  <button
                    className="primary-action compact-action"
                    disabled={documentDiscussionDraft.trim().length === 0}
                    onClick={handleSubmitDocumentDiscussionMessage}
                    type="button"
                  >
                    发送讨论消息
                    <Send size={14} aria-hidden="true" />
                  </button>
	                </div>
	              </aside>
	            ) : null}
              {activeDocumentDiscussionActionCandidate ? (
                <div className="slack-list-confirmation-layer">
                  <div
                    aria-label={`确认跨系统动作：${activeDocumentDiscussionActionCandidate.label}`}
                    aria-modal="true"
                    className="slack-list-confirmation-dialog channel-canvas-action-confirmation"
                    role="dialog"
                  >
                    <h4>确认跨系统动作：{activeDocumentDiscussionActionCandidate.label}</h4>
                    <p>
                      该动作只在 SignalHub 中记录请求意图，不会直接修改 {activeDocumentDiscussionActionCandidate.targetSystem} 的核心数据。
                    </p>
                    <p>{activeDocumentDiscussionActionCandidate.description}</p>
                    <div className="slack-list-confirmation-actions">
                      <button
                        className="ghost-action compact-action"
                        onClick={() => setDocumentDiscussionActionCandidate(undefined)}
                        type="button"
                      >
                        取消
                      </button>
                      <button className="danger-action compact-action" onClick={handleConfirmDocumentDiscussionAction} type="button">
                        确认执行
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
	          </div>
	        </div>
	      )}
      {isDocumentMaximized && activeCanvas && (
        <div className="slack-canvas-maximized-layer" role="region" aria-label="文档最大化">
          <div className="slack-canvas-maximized-topbar">
            <button
              className="ghost-action compact-action"
              onClick={() => setIsDocumentMaximized(false)}
              type="button"
            >
              退出最大化
            </button>
            <div>
              <strong>{activeCanvasTitle}</strong>
              <span>频道文档 · 自动保存</span>
            </div>
          </div>
          <article className="slack-canvas-document maximized" aria-label={`${activeCanvasTitle} 最大化编辑`} onPaste={handleDocumentPaste}>
            <header className="slack-canvas-document-header">
              <span className="slack-canvas-document-icon" aria-hidden="true">文</span>
              <h3 aria-label={activeCanvasTitle}>
                <input
                  aria-label="文档标题"
                  className="slack-canvas-title-input"
                  onChange={(event) => onUpdateCanvas(activeCanvas.id, { title: event.target.value })}
                  value={normalizeChannelDocumentTitle(activeCanvas.title)}
                />
              </h3>
              <div className="slack-canvas-meta">
                <Badge tone="positive">自动保存</Badge>
                <span>{activeCanvasBlocks.length} 个内容块</span>
              </div>
            </header>
            <div
              className={`slack-canvas-block-list${blockDragSelection?.scope === 'maximized' ? ' drag-selecting' : ''}`}
              onPointerDown={(event) => handleBlockListDragSelectPointerDown(event, 'maximized')}
            >
              {activeCanvasBlocks.map((block) => {
                const blockTitle = block.title.trim() || '无标题块';
                const hasLineSelection = Boolean(getBlockLineSelectionSegment(block.id));
                const hasTableLineSelection = hasLineSelection && isChannelCanvasTableBlock(block);

                return (
                  <Fragment key={block.id}>
                  <section
                    aria-label={`文档块：${blockTitle}`}
                    className={`slack-canvas-maximized-block${selectedBlockIds.includes(block.id) ? ' selected' : ''}${
                      hasLineSelection ? ' line-selected' : ''
                    }${hasTableLineSelection ? ' table-line-selected' : ''}`}
                    data-canvas-block-id={block.id}
                    onKeyDown={(event) => handleBlockShortcutKeyDown(event, block)}
                    onPointerDown={(event) => handleSelectBlock(event, block)}
                    role="group"
                    tabIndex={0}
                  >
                    {renderBlockLineSelectionSegment(block.id)}
                    {renderBlockOperationToolbar(block, blockTitle)}
                    <div className="slack-canvas-block-content">
                      {shouldShowChannelCanvasBlockTitleField(block) ? (
                        <label className="slack-canvas-block-title-field">
                          <span aria-hidden="true" />
                          <input
                            aria-label={`块标题：${blockTitle}`}
                            onChange={(event) => onUpdateBlock(block.id, { title: event.target.value })}
                            value={block.title}
                          />
                        </label>
                      ) : null}
                      {isChannelCanvasMediaBlock(block) ? (
                        <ChannelCanvasMediaBlockEditor
                          block={block}
                          blockTitle={blockTitle}
                          isEditing={block.id === selectedBlockId}
                          onSelect={() => selectBlockFromEditorFocus(block.id)}
                          onUpdateBlock={onUpdateBlock}
                        />
                      ) : isChannelCanvasTodoBlock(block) ? (
                        <ChannelCanvasTodoBlockEditor block={block} blockTitle={blockTitle} onUpdateBlock={onUpdateBlock} />
                      ) : isChannelCanvasTableBlock(block) ? (
                        <ChannelCanvasTableBlockEditor
                          block={block}
                          blockTitle={blockTitle}
                          onDeleteBlock={onDeleteBlock}
                          onUpdateBlock={onUpdateBlock}
                        />
                      ) : isChannelCanvasListBlock(block) ? (
                        <ChannelCanvasListBlockEditor
                          block={block}
                          listItems={workspace.listItems}
                          lists={workspace.lists}
                          onCreateList={() => onCreateList({ preserveActiveTab: true })}
                          onCreateItem={onCreateListItem}
                          onUpdateBlock={onUpdateBlock}
                          onUpdateList={onUpdateList}
                          onUpdateItem={onUpdateListItem}
                        />
                      ) : (
                        <ChannelCanvasRichTextBlockEditor
                          block={block}
                          blockTitle={blockTitle}
                          isNativeSelectionMode={isBlockNativeSelectionMode}
                          onAddComment={handleAddCanvasComment}
                          onExitToInsertLine={() => openInlineSlashCommandAfterBlock(block)}
                          onSelect={() => selectBlockFromEditorFocus(block.id)}
                          onUpdateBlock={onUpdateBlock}
                        />
                      )}
                    </div>
                  </section>
                  {inlineSlashAnchorBlockId === block.id ? (
                    <div className="slack-canvas-slash-command slack-canvas-inline-slash-command maximized">
                      <div
                        className={
                          inlineSlashCommandValue ? 'slack-canvas-quick-insert active' : 'slack-canvas-quick-insert'
                        }
                      >
                        <GripVertical size={15} aria-hidden="true" />
                        <input
                          aria-label={`当前行输入 / 添加块：${blockTitle}`}
                          onChange={(event) => handleInlineSlashCommandChange(event.target.value)}
                          onFocus={() => {
                            if (inlineSlashCommandValue.trimStart().startsWith('/')) {
                              setIsInlineSlashCommandMenuOpen(true);
                            }
                          }}
                          onKeyDown={handleInlineSlashCommandKeyDown}
                          onPaste={handleDocumentPaste}
                          placeholder="键入 / 以插入..."
                          ref={inlineSlashCommandInputRef}
                          value={inlineSlashCommandValue}
                        />
                      </div>
                      {isInlineSlashCommandMenuOpen
                        ? renderSlashCommandMenu({
                            isAgentRoleMenuOpen: isInlineSlashAgentRoleMenuOpen,
                            onBackToBlockTypes: () => setIsInlineSlashAgentRoleMenuOpen(false),
                            onInviteAgent: (roleKey) => {
                              handleInviteAgentToDocumentDiscussion(roleKey);
                              closeInlineSlashCommand();
                            },
                            onSelectOption: (option) => handleCreateBlockByOption(option, block),
                            options: visibleInlineSlashCommandOptions,
                          })
                        : null}
                    </div>
                  ) : null}
                  </Fragment>
                );
              })}
            </div>
          </article>
        </div>
      )}
      {isVersionHistoryOpen && activeCanvas && (
        <div className="slack-list-confirmation-layer">
          <div
            aria-label={`${activeCanvasTitle} 版本历史`}
            aria-modal="true"
            className="slack-canvas-version-dialog"
            role="dialog"
          >
            <header className="slack-canvas-version-header">
              <div>
                <span className="slack-canvas-version-eyebrow">版本管理</span>
                <h4>{activeCanvasTitle} 版本历史</h4>
                <p>保存当前文档快照后，可查看历史内容、与当前版本对比，并恢复到某个历史版本。</p>
              </div>
              <button
                aria-label="关闭版本历史"
                className="slack-list-icon-button"
                onClick={() => setIsVersionHistoryOpen(false)}
                type="button"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-canvas-version-actions">
              <button className="secondary-action compact-action" onClick={handleSaveCurrentVersion} type="button">
                <History size={14} aria-hidden="true" />
                保存当前版本
              </button>
              <span>{activeCanvasVersions.length} 个历史版本</span>
            </div>
            {activeCanvasVersions.length === 0 ? (
              <p className="empty-note">暂无历史版本。先保存当前版本，后续修改后即可对比和恢复。</p>
            ) : (
              <div className="slack-canvas-version-layout">
                <nav className="slack-canvas-version-list" aria-label={`${activeCanvasTitle} 历史版本列表`}>
                  {[...activeCanvasVersions].reverse().map((version) => {
                    const isCheckedForComparison = checkedVersionIds.includes(version.id);
                    const isComparisonDisabled = !isCheckedForComparison && checkedVersionIds.length >= 2;
                    return (
                      <div
                        className={version.id === selectedCanvasVersion?.id ? 'slack-canvas-version-list-item active' : 'slack-canvas-version-list-item'}
                        key={version.id}
                      >
                        <label className="slack-canvas-version-check">
                          <input
                            aria-label={`选择对比版本：${version.label}`}
                            checked={isCheckedForComparison}
                            disabled={isComparisonDisabled}
                            onChange={() => handleToggleVersionComparison(version.id)}
                            type="checkbox"
                          />
                          <span>对比</span>
                        </label>
                        <button
                          aria-label={`查看版本：${version.label}`}
                          onClick={() => {
                            setSelectedVersionId(version.id);
                            setCompareVersionId(undefined);
                          }}
                          type="button"
                        >
                          <strong>{version.label}</strong>
                          <span>{formatChannelCanvasVersionTime(version.createdAt)}</span>
                          <small>{version.blocks.length} 个块</small>
                        </button>
                      </div>
                    );
                  })}
                </nav>
                <div className="slack-canvas-version-detail">
                  {selectedCanvasVersion ? (
                    <>
                      <section className="slack-canvas-version-preview" aria-label={`${selectedCanvasVersion.label} 历史版本内容`}>
                        <div className="slack-canvas-version-detail-heading">
                          <div>
                            <span>历史版本</span>
                            <h5>{selectedCanvasVersion.label}</h5>
                          </div>
                          <div className="slack-canvas-version-detail-actions">
                            <button
                              className="ghost-action compact-action"
                              onClick={() => {
                                setCheckedVersionIds([]);
                                setCompareVersionId(selectedCanvasVersion.id);
                              }}
                              type="button"
                            >
                              对比版本：{selectedCanvasVersion.label}
                            </button>
                            <button
                              className="secondary-action compact-action"
                              onClick={() => handleRestoreVersion(selectedCanvasVersion)}
                              type="button"
                            >
                              恢复此版本：{selectedCanvasVersion.label}
                            </button>
                          </div>
                        </div>
                        <p className="slack-canvas-version-title">标题：{formatChannelDocumentTitle(selectedCanvasVersion.title)}</p>
                        <div className="slack-canvas-version-blocks">
                          {selectedCanvasVersion.blocks.map((block, index) => (
                            <article key={`${selectedCanvasVersion.id}-${index}`}>
                              <strong>{block.title.trim() || '无标题块'}</strong>
                              <p>{stripChannelCanvasHtmlToText(block.body) || '空内容'}</p>
                            </article>
                          ))}
                        </div>
                      </section>
                      {checkedCanvasVersions.length === 2 ? (
                        <section
                          aria-label={`${checkedCanvasVersions[0].label} 与${checkedCanvasVersions[1].label} 对比`}
                          className="slack-canvas-version-compare"
                        >
                          {checkedCanvasVersions.map((version) => (
                            <div className="slack-canvas-version-compare-column" key={`${version.id}-checked-compare`}>
                              <h5>{version.label}</h5>
                              <div className="slack-canvas-version-compare-blocks">
                                {getChannelCanvasVersionCompareBlocks(
                                  version,
                                  version.id === checkedCanvasVersions[0].id ? checkedCanvasVersions[1] : checkedCanvasVersions[0],
                                  getHigherChannelCanvasVersionId(checkedCanvasVersions[0], checkedCanvasVersions[1]),
                                ).map((block) => (
                                  <article key={block.key}>
                                    <strong>{block.title}</strong>
                                    <p>{renderChannelCanvasVersionDiffParts(block.bodyParts)}</p>
                                  </article>
                                ))}
                              </div>
                            </div>
                          ))}
                        </section>
                      ) : compareCanvasVersion && activeCanvasCurrentVersion ? (
                        <section
                          aria-label={`${compareCanvasVersion.label} 与当前版本对比`}
                          className="slack-canvas-version-compare"
                        >
                          <div className="slack-canvas-version-compare-column">
                            <h5>历史版本</h5>
                            <div className="slack-canvas-version-compare-blocks">
                              {getChannelCanvasVersionCompareBlocks(
                                compareCanvasVersion,
                                activeCanvasCurrentVersion,
                                activeCanvasCurrentVersion.id,
                              ).map((block) => (
                                <article key={block.key}>
                                  <strong>{block.title}</strong>
                                  <p>{renderChannelCanvasVersionDiffParts(block.bodyParts)}</p>
                                </article>
                              ))}
                            </div>
                          </div>
                          <div className="slack-canvas-version-compare-column">
                            <h5>当前版本</h5>
                            <div className="slack-canvas-version-compare-blocks">
                              {getChannelCanvasVersionCompareBlocks(
                                activeCanvasCurrentVersion,
                                compareCanvasVersion,
                                activeCanvasCurrentVersion.id,
                              ).map((block) => (
                                <article key={block.key}>
                                  <strong>{block.title}</strong>
                                  <p>{renderChannelCanvasVersionDiffParts(block.bodyParts)}</p>
                                </article>
                              ))}
                            </div>
                          </div>
                        </section>
                      ) : null}
                    </>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {deleteCanvasCandidate && (
        <div className="slack-list-confirmation-layer">
          <div
            aria-label={`确认删除文档：${formatChannelDocumentTitle(deleteCanvasCandidate.title)}`}
            aria-modal="true"
            className="slack-list-confirmation-dialog"
            role="dialog"
          >
            <h4>删除“{formatChannelDocumentTitle(deleteCanvasCandidate.title)}”？</h4>
            <p>删除后，这个文档和文档内的内容块会从当前频道移除。相关讨论、来源消息和审计记录仍会保留。</p>
            <div className="slack-list-confirmation-actions">
              <button
                className="ghost-action compact-action"
                onClick={() => setDeleteCanvasCandidate(undefined)}
                type="button"
              >
                取消
              </button>
              <button
                className="slack-list-danger-button"
                onClick={() => handleConfirmDeleteDocument(deleteCanvasCandidate.id)}
                type="button"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
      {deleteBlockCandidate && (
        <div className="slack-list-confirmation-layer">
          <div
            aria-label={
              deleteBlockCandidate.length > 1
                ? `确认删除 ${deleteBlockCandidate.length} 个块`
                : `确认删除块：${deleteBlockCandidate[0]?.title.trim() || '无标题块'}`
            }
            aria-modal="true"
            className="slack-list-confirmation-dialog"
            role="dialog"
          >
            <h4>
              {deleteBlockCandidate.length > 1
                ? `删除选中的 ${deleteBlockCandidate.length} 个块？`
                : `删除“${deleteBlockCandidate[0]?.title.trim() || '无标题块'}”块？`}
            </h4>
            <p>删除后，选中的文档块会从当前文档移除。来源消息、讨论和审计记录仍会保留。</p>
            <div className="slack-list-confirmation-actions">
              <button
                className="ghost-action compact-action"
                onClick={() => setDeleteBlockCandidate(undefined)}
                type="button"
              >
                取消
              </button>
              <button
                className="slack-list-danger-button"
                onClick={() => handleDeleteBlocks(deleteBlockCandidate.map((block) => block.id))}
                type="button"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function formatChannelListEditableValue(value: ChannelListItem['fieldValues'][string] | undefined) {
  if (value === undefined || value === null) {
    return '';
  }

  return String(value);
}

function getChannelListSortValue(item: ChannelListItem, fieldId: string) {
  if (fieldId === 'name') {
    return item.title;
  }
  if (fieldId === 'completion') {
    return item.status;
  }

  return item.fieldValues[fieldId];
}

function compareChannelListSortValues(
  left: ChannelListItem['fieldValues'][string] | string | undefined,
  right: ChannelListItem['fieldValues'][string] | string | undefined,
) {
  const leftValue = left ?? '';
  const rightValue = right ?? '';
  const leftNumber = typeof leftValue === 'number' ? leftValue : Number.NaN;
  const rightNumber = typeof rightValue === 'number' ? rightValue : Number.NaN;

  if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
    return leftNumber - rightNumber;
  }

  return String(leftValue).localeCompare(String(rightValue), 'zh-Hans-CN', {
    numeric: true,
    sensitivity: 'base',
  });
}

function getChannelListItemLabel(item: ChannelListItem) {
  return item.title.trim() || '无标题项目';
}

function getChannelListPrimaryField(list: ChannelList) {
  return (
    list.fields.find((field) => field.id === channelListPrimaryFieldIdByKind[list.kind]) ??
    list.fields.find((field) => field.required) ??
    list.fields[0]
  );
}

function createChannelListFieldId(label: string, fields: ChannelList['fields']) {
  const normalized = label
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const baseId = normalized || `field_${fields.length + 1}`;
  const existingIds = new Set(fields.map((field) => field.id));
  let id = baseId;
  let suffix = 2;

  while (existingIds.has(id)) {
    id = `${baseId}_${suffix}`;
    suffix += 1;
  }

  return id;
}

function createChannelListField(label: string, type: ChannelListFieldType, fields: ChannelList['fields']) {
  const options = channelListDefaultFieldOptions[type];

  return {
    id: createChannelListFieldId(label, fields),
    label,
    type,
    ...(options ? { options } : {}),
  } satisfies ChannelList['fields'][number];
}

function getChannelListFieldPlaceholder(field: ChannelList['fields'][number]) {
  if (field.type === 'user') {
    return '添加负责人';
  }
  if (field.type === 'date') {
    return '添加日期';
  }
  if (field.type === 'number') {
    return '0';
  }

  return `添加${field.label}`;
}

export function ChannelListsSurface({
  focusItemId,
  workspace,
  onCreateList,
  onCreateItem,
  onDeleteItem,
  onFocusItemSettled,
  onUpdateList,
  onUpdateItem,
}: {
  focusItemId?: string;
  workspace: ChannelWorkspace;
  onCreateList: () => string | undefined;
  onCreateItem: (listId: string) => string | undefined;
  onDeleteItem: (itemId: string) => void;
  onFocusItemSettled?: (itemId: string) => void;
  onUpdateList: (listId: string, patch: ChannelListPatch) => void;
  onUpdateItem: (itemId: string, patch: ChannelListItemPatch) => void;
}) {
  const initialFocusedListId = focusItemId
    ? workspace.listItems.find((item) => item.id === focusItemId)?.listId
    : undefined;
  const [activeListId, setActiveListId] = useState<string | null>(initialFocusedListId ?? workspace.lists[0]?.id ?? null);
  const [isColumnFormOpen, setIsColumnFormOpen] = useState(false);
  const [activeColumnMenuFieldId, setActiveColumnMenuFieldId] = useState<string | null>(null);
  const [deleteColumnCandidate, setDeleteColumnCandidate] = useState<ChannelList['fields'][number] | undefined>();
  const [editColumnCandidate, setEditColumnCandidate] = useState<ChannelList['fields'][number] | undefined>();
  const [activeRowMenuItemId, setActiveRowMenuItemId] = useState<string | null>(null);
  const [deleteItemCandidate, setDeleteItemCandidate] = useState<ChannelListItem | undefined>();
  const [editColumnLabel, setEditColumnLabel] = useState('');
  const [editColumnType, setEditColumnType] = useState<ChannelListFieldType>('text');
  const [editColumnOptions, setEditColumnOptions] = useState('');
  const [editColumnError, setEditColumnError] = useState<string | undefined>();
  const [newColumnLabel, setNewColumnLabel] = useState('');
  const [newColumnType, setNewColumnType] = useState<ChannelListFieldType>('text');
  const [columnFormError, setColumnFormError] = useState<string | undefined>();
  const [isListViewMenuOpen, setIsListViewMenuOpen] = useState(false);
  const [listViewFilter, setListViewFilter] = useState<ChannelListViewFilter>('all');
  const [isListSearchOpen, setIsListSearchOpen] = useState(false);
  const [listSearchQuery, setListSearchQuery] = useState('');
  const [isListFilterOpen, setIsListFilterOpen] = useState(false);
  const [listFieldFilters, setListFieldFilters] = useState<Record<string, string>>({});
  const [isListSortOpen, setIsListSortOpen] = useState(false);
  const [listSort, setListSort] = useState<ChannelListSortState | undefined>();
  const [pendingFocusItemId, setPendingFocusItemId] = useState<string | undefined>();
  const pendingFocusInputRef = useRef<HTMLInputElement | null>(null);
  const lastFocusedItemIdRef = useRef<string | undefined>(undefined);
  const activeList = workspace.lists.find((list) => list.id === activeListId) ?? workspace.lists[0];
  const itemsByListId = new Map<string, ChannelListItem[]>();
  for (const item of workspace.listItems) {
    const items = itemsByListId.get(item.listId) ?? [];
    items.push(item);
    itemsByListId.set(item.listId, items);
  }
  const activeListItems = activeList ? [...(itemsByListId.get(activeList.id) ?? [])].sort((left, right) => left.order - right.order) : [];
  const activeListRows = activeListItems.map((item) => ({
    item,
    list: activeList,
  }));
  const primaryField = activeList ? getChannelListPrimaryField(activeList) : undefined;
  const editableFields = activeList ? activeList.fields.filter((field) => field.id !== primaryField?.id) : [];
  const filterableFields = editableFields.filter((field) => channelListFieldTypeHasOptions(field.type));
  const activeListFilterCount = filterableFields.filter((field) => Boolean(listFieldFilters[field.id])).length;
  const activeListViewLabel =
    channelListViewOptions.find((option) => option.id === listViewFilter)?.label ?? channelListViewOptions[0].label;
  const sortableFields = [
    { id: 'completion', label: '完成' },
    { id: 'name', label: '名称' },
    ...editableFields.map((field) => ({ id: field.id, label: field.label })),
    { id: 'dueDate', label: '截止日期' },
  ];
  const activeListSortFieldLabel = sortableFields.find((field) => field.id === listSort?.fieldId)?.label;
  const activeListSortLabel =
    listSort && activeListSortFieldLabel
      ? `按${activeListSortFieldLabel}${listSort.direction === 'asc' ? '升序' : '降序'}`
      : undefined;
  const normalizedListSearchQuery = listSearchQuery.trim().toLowerCase();
  const filteredListRows = activeListRows.filter(({ item }) => {
    if (listViewFilter === 'done' && item.status !== 'done') {
      return false;
    }
    if (listViewFilter === 'open' && item.status === 'done') {
      return false;
    }

    const matchesFilters = filterableFields.every((field) => {
      const filterValue = listFieldFilters[field.id];
      if (!filterValue) {
        return true;
      }

      return formatChannelListEditableValue(item.fieldValues[field.id]) === filterValue;
    });
    if (!matchesFilters) {
      return false;
    }
    if (normalizedListSearchQuery) {
      const searchableText = [
        item.title,
        item.status,
        ...Object.values(item.fieldValues).map((value) => formatChannelListEditableValue(value)),
        ...item.sourceRefs,
        ...item.linkedIdeaIds,
        ...item.linkedSignalIds,
      ]
        .join(' ')
        .toLowerCase();

      return searchableText.includes(normalizedListSearchQuery);
    }

    return true;
  });
  const visibleListRows = listSort
    ? [...filteredListRows].sort((left, right) => {
        const compareResult = compareChannelListSortValues(
          getChannelListSortValue(left.item, listSort.fieldId),
          getChannelListSortValue(right.item, listSort.fieldId),
        );
        if (compareResult === 0) {
          return left.item.order - right.item.order;
        }

        return listSort.direction === 'asc' ? compareResult : -compareResult;
    })
    : filteredListRows;
  const tableColumnCount = editableFields.length + 3;
  const renderedTableColumnCount = tableColumnCount + 1;
  const activeListSourceCount = activeList?.sourceRefs.length ?? 0;
  const activeListTitle = activeList?.title.trim() || '未命名表格';
  const targetFocusItemId = pendingFocusItemId ?? focusItemId;
  const closeOpenListMenus = useCallback(() => {
    setActiveColumnMenuFieldId(null);
    setActiveRowMenuItemId(null);
  }, []);

  useEffect(() => {
    if (
      !targetFocusItemId ||
      !pendingFocusInputRef.current ||
      lastFocusedItemIdRef.current === targetFocusItemId
    ) {
      return;
    }

    pendingFocusInputRef.current.focus();
    pendingFocusInputRef.current.select();
    lastFocusedItemIdRef.current = targetFocusItemId;
    onFocusItemSettled?.(targetFocusItemId);
  }, [onFocusItemSettled, targetFocusItemId, visibleListRows.length]);

  useEffect(() => {
    if (!activeColumnMenuFieldId && !activeRowMenuItemId) {
      return;
    }

    const handleDocumentPointerDown = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) {
        return;
      }
      if (target.closest('.slack-list-column-header, .slack-list-column-menu, .slack-list-row-action')) {
        return;
      }

      closeOpenListMenus();
    };

    document.addEventListener('pointerdown', handleDocumentPointerDown, true);

    return () => {
      document.removeEventListener('pointerdown', handleDocumentPointerDown, true);
    };
  }, [activeColumnMenuFieldId, activeRowMenuItemId, closeOpenListMenus]);

  const resetEditColumnState = () => {
    setEditColumnCandidate(undefined);
    setEditColumnLabel('');
    setEditColumnType('text');
    setEditColumnOptions('');
    setEditColumnError(undefined);
  };

  const openEditColumnDialog = (field: ChannelList['fields'][number]) => {
    setEditColumnCandidate(field);
    setEditColumnLabel(field.label);
    setEditColumnType(field.type);
    setEditColumnOptions(getChannelListFieldOptionsText(field));
    setEditColumnError(undefined);
    setActiveColumnMenuFieldId(null);
    setActiveRowMenuItemId(null);
    setDeleteColumnCandidate(undefined);
    setDeleteItemCandidate(undefined);
    setIsColumnFormOpen(false);
  };

  const handleTitleChange = (item: ChannelListItem, value: string) => {
    onUpdateItem(item.id, {
      fieldValues: primaryField ? { [primaryField.id]: value } : undefined,
      title: value,
    });
  };

  const handleAddItem = () => {
    if (!activeList) {
      return;
    }

    setActiveRowMenuItemId(null);
    setDeleteItemCandidate(undefined);
    const createdItemId = onCreateItem(activeList.id);
    if (createdItemId) {
      setPendingFocusItemId(createdItemId);
    }
  };

  const handleListSurfacePointerDown = (event: PointerEvent<HTMLElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    if (target.closest('.slack-list-column-header, .slack-list-column-menu, .slack-list-row-action')) {
      return;
    }

    closeOpenListMenus();
  };

  const handleCreateList = () => {
    const createdListId = onCreateList();
    if (!createdListId) {
      return;
    }

    setActiveListId(createdListId);
    setListSearchQuery('');
    setListFieldFilters({});
    setListSort(undefined);
    setListViewFilter('all');
    setIsColumnFormOpen(false);
    closeOpenListMenus();
    resetEditColumnState();
  };

  const handleNameInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') {
      return;
    }

    event.preventDefault();
    handleAddItem();
  };

  const handleAddColumn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeList) {
      return;
    }

    const label = newColumnLabel.trim();
    if (!label) {
      setColumnFormError('请输入列名称');
      return;
    }
    if (activeList.fields.some((field) => field.label.trim().toLowerCase() === label.toLowerCase())) {
      setColumnFormError('列名称已存在');
      return;
    }

    const field = createChannelListField(label, newColumnType, activeList.fields);
    onUpdateList(activeList.id, { fields: [...activeList.fields, field] });
    setNewColumnLabel('');
    setNewColumnType('text');
    setColumnFormError(undefined);
    setIsColumnFormOpen(false);
  };

  const handleDeleteColumn = (fieldId: string) => {
    if (!activeList || fieldId === primaryField?.id) {
      return;
    }

    onUpdateList(activeList.id, { fields: activeList.fields.filter((field) => field.id !== fieldId) });
    setActiveColumnMenuFieldId(null);
    setDeleteColumnCandidate(undefined);
  };

  const handleDeleteItem = (itemId: string) => {
    onDeleteItem(itemId);
    setActiveRowMenuItemId(null);
    setDeleteItemCandidate(undefined);
  };

  const handleEditColumnTypeChange = (type: ChannelListFieldType) => {
    setEditColumnType(type);
    setEditColumnError(undefined);

    if (channelListFieldTypeHasOptions(type) && !editColumnOptions.trim()) {
      setEditColumnOptions((channelListDefaultFieldOptions[type] ?? []).join('\n'));
    }
  };

  const handleSaveEditedColumn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeList || !editColumnCandidate) {
      return;
    }

    const label = editColumnLabel.trim();
    if (!label) {
      setEditColumnError('请输入列名称');
      return;
    }
    if (
      activeList.fields.some(
        (field) => field.id !== editColumnCandidate.id && field.label.trim().toLowerCase() === label.toLowerCase(),
      )
    ) {
      setEditColumnError('列名称已存在');
      return;
    }

    const options = channelListFieldTypeHasOptions(editColumnType)
      ? parseChannelListFieldOptions(editColumnOptions)
      : undefined;
    if (channelListFieldTypeHasOptions(editColumnType) && options?.length === 0) {
      setEditColumnError('请至少保留一个选项');
      return;
    }

    const nextFields = activeList.fields.map((field) => {
      if (field.id !== editColumnCandidate.id) {
        return field;
      }

      const nextField: ChannelList['fields'][number] = {
        ...field,
        label,
        type: editColumnType,
      };
      if (options) {
        nextField.options = options;
      } else {
        delete nextField.options;
      }

      return nextField;
    });

    onUpdateList(activeList.id, { fields: nextFields });
    resetEditColumnState();
  };

  return (
    <section className="channel-work-artifacts" aria-label="频道 Lists" onPointerDown={handleListSurfacePointerDown}>
      {workspace.lists.length === 0 ? (
        <div className="slack-list-empty-state">
          <p className="empty-note">当前频道还没有 List。</p>
          <button className="primary-action compact" onClick={handleCreateList} type="button">
            新建 List
            <Plus aria-hidden="true" size={15} />
          </button>
        </div>
      ) : (
        <div className="slack-list-page">
          {activeList && (
            <>
              <div className="slack-list-title-header">
                <div>
                  <span>{channelListKindLabel[activeList.kind]}</span>
                  <h3 aria-label={activeListTitle}>
                    <input
                      aria-label="List 名称"
                      className="slack-list-title-input"
                      onChange={(event) => onUpdateList(activeList.id, { title: event.target.value })}
                      value={activeList.title}
                    />
                  </h3>
                  <p>描述你的团队会如何使用这个列表</p>
                </div>
                <Badge tone="accent">
                  {activeListItems.length} 项 · {activeListSourceCount} 来源
                </Badge>
              </div>

              <div className="slack-list-tabs-row">
                <div className="slack-list-tabs" role="tablist" aria-label="频道工作表">
                  {workspace.lists.map((list) => {
                    const listTitle = list.title.trim() || '未命名表格';

                    return (
                      <button
                        aria-label={listTitle}
                        aria-selected={list.id === activeList.id}
                        className={list.id === activeList.id ? 'active' : undefined}
                        key={list.id}
                        onClick={() => {
                          setActiveListId(list.id);
                          setActiveColumnMenuFieldId(null);
                          setDeleteColumnCandidate(undefined);
                          setActiveRowMenuItemId(null);
                          setDeleteItemCandidate(undefined);
                          resetEditColumnState();
                          setIsColumnFormOpen(false);
                          setColumnFormError(undefined);
                          setListSearchQuery('');
                          setListFieldFilters({});
                          setIsListFilterOpen(false);
                          setListSort(undefined);
                          setIsListSortOpen(false);
                          setIsListViewMenuOpen(false);
                          setListViewFilter('all');
                        }}
                        role="tab"
                        type="button"
                      >
                        {listTitle}
                        <span>{itemsByListId.get(list.id)?.length ?? 0}</span>
                      </button>
                    );
                  })}
                </div>
                <button className="slack-list-create-button" onClick={handleCreateList} type="button">
                  <Plus aria-hidden="true" size={14} />
                  新建 List
                </button>
              </div>

              <div className="slack-list-toolbar" role="toolbar" aria-label="List 操作">
                <span className="slack-list-view-control">
                  <button
                    aria-expanded={isListViewMenuOpen}
                    aria-haspopup="menu"
                    className="slack-list-view-select"
                    onClick={() => {
                      closeOpenListMenus();
                      setIsListViewMenuOpen((isOpen) => !isOpen);
                    }}
                    type="button"
                  >
                    {activeListViewLabel}
                    <ChevronDown aria-hidden="true" size={14} />
                  </button>
                  {isListViewMenuOpen && (
                    <div className="slack-list-view-menu" role="menu" aria-label="List 视图">
                      {channelListViewOptions.map((option) => (
                        <button
                          aria-checked={option.id === listViewFilter}
                          className={option.id === listViewFilter ? 'active' : undefined}
                          key={option.id}
                          onClick={() => {
                            setListViewFilter(option.id);
                            setIsListViewMenuOpen(false);
                          }}
                          role="menuitem"
                          type="button"
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}
                </span>
                <div className={`slack-list-search-control${isListSearchOpen ? ' open' : ''}`}>
                  <button
                    aria-expanded={isListSearchOpen}
                    className="slack-list-icon-button"
                    onClick={() => {
                      closeOpenListMenus();
                      setIsListSearchOpen((isOpen) => !isOpen);
                    }}
                    type="button"
                    aria-label="搜索列表"
                  >
                    <Search aria-hidden="true" size={16} />
                  </button>
                  {isListSearchOpen && (
                    <>
                      <input
                        aria-label="搜索列表内容"
                        autoFocus
                        onChange={(event) => setListSearchQuery(event.target.value)}
                        placeholder="搜索当前列表"
                        role="searchbox"
                        type="text"
                        value={listSearchQuery}
                      />
                      {listSearchQuery.trim() && (
                        <button
                          aria-label="清除搜索"
                          className="slack-list-search-clear"
                          onClick={() => setListSearchQuery('')}
                          type="button"
                        >
                          <X aria-hidden="true" size={14} />
                        </button>
                      )}
                    </>
                  )}
                </div>
                <button
                  aria-expanded={isListFilterOpen}
                  className={`slack-list-icon-button${activeListFilterCount > 0 ? ' active' : ''}`}
                  onClick={() => {
                    closeOpenListMenus();
                    setIsListFilterOpen((isOpen) => !isOpen);
                  }}
                  type="button"
                  aria-label="筛选列表"
                >
                  <Gauge aria-hidden="true" size={16} />
                </button>
                <button
                  aria-expanded={isListSortOpen}
                  className={`slack-list-icon-button${listSort ? ' active' : ''}`}
                  onClick={() => {
                    closeOpenListMenus();
                    setIsListSortOpen((isOpen) => !isOpen);
                  }}
                  type="button"
                  aria-label="排序列表"
                >
                  <ArrowUpDown aria-hidden="true" size={16} />
                </button>
                {activeListFilterCount > 0 && (
                  <span className="slack-list-filter-count" aria-live="polite">
                    {activeListFilterCount} 个筛选
                  </span>
                )}
                {activeListSortLabel && (
                  <span className="slack-list-sort-summary" aria-live="polite">
                    {activeListSortLabel}
                  </span>
                )}
                {normalizedListSearchQuery && (
                  <span className="slack-list-search-count" aria-live="polite">
                    {visibleListRows.length} 项匹配
                  </span>
                )}
              </div>

              {isListFilterOpen && (
                <div className="slack-list-filter-panel" role="region" aria-label="筛选列表">
                  {filterableFields.length === 0 ? (
                    <p>当前列表还没有可筛选的选择字段。</p>
                  ) : (
                    filterableFields.map((field) => (
                      <label key={field.id}>
                        <span>{field.label}</span>
                        <select
                          aria-label={`${field.label}筛选`}
                          onChange={(event) =>
                            setListFieldFilters((current) => ({
                              ...current,
                              [field.id]: event.target.value,
                            }))
                          }
                          value={listFieldFilters[field.id] ?? ''}
                        >
                          <option value="">全部</option>
                          {(field.options ?? []).map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))
                  )}
                  <button
                    className="ghost-action compact-action"
                    onClick={() => setListFieldFilters({})}
                    type="button"
                  >
                    清除筛选
                  </button>
                </div>
              )}

              {isListSortOpen && (
                <div className="slack-list-sort-panel" role="region" aria-label="排序列表">
                  <label>
                    <span>排序字段</span>
                    <select
                      aria-label="排序字段"
                      onChange={(event) => {
                        const fieldId = event.target.value;
                        setListSort(fieldId ? { direction: listSort?.direction ?? 'asc', fieldId } : undefined);
                      }}
                      value={listSort?.fieldId ?? ''}
                    >
                      <option value="">选择字段</option>
                      {sortableFields.map((field) => (
                        <option key={field.id} value={field.id}>
                          {field.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>排序方向</span>
                    <select
                      aria-label="排序方向"
                      disabled={!listSort}
                      onChange={(event) => {
                        if (!listSort) {
                          return;
                        }

                        setListSort({
                          ...listSort,
                          direction: event.target.value as ChannelListSortDirection,
                        });
                      }}
                      value={listSort?.direction ?? 'asc'}
                    >
                      {channelListSortDirectionOptions.map((option) => (
                        <option key={option.direction} value={option.direction}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="ghost-action compact-action"
                    onClick={() => setListSort(undefined)}
                    type="button"
                  >
                    清除排序
                  </button>
                </div>
              )}

              <div className="slack-list-editing-area" role="region" aria-label="List 编辑区">
                <div className="channel-list-table-layout">
                  <div className="channel-list-table-wrap slack-list-grid-table">
                    {isColumnFormOpen && (
                      <form className="slack-list-column-form" onSubmit={handleAddColumn}>
                        <label>
                          <span>列名称</span>
                          <input
                            aria-label="列名称"
                            autoFocus
                            onChange={(event) => {
                              setNewColumnLabel(event.target.value);
                              setColumnFormError(undefined);
                            }}
                            placeholder="例如：预算状态"
                            value={newColumnLabel}
                          />
                        </label>
                        <label>
                          <span>列类型</span>
                          <select
                            aria-label="列类型"
                            onChange={(event) => setNewColumnType(event.target.value as ChannelListFieldType)}
                            value={newColumnType}
                          >
                            {channelListFieldTypeOptions.map((option) => (
                              <option key={option.type} value={option.type}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button className="primary-action compact" type="submit">
                          保存列
                        </button>
                        <button
                          className="ghost-action compact-action"
                          onClick={() => {
                            setIsColumnFormOpen(false);
                            setNewColumnLabel('');
                            setNewColumnType('text');
                            setColumnFormError(undefined);
                          }}
                          type="button"
                        >
                          取消
                        </button>
                        {columnFormError && <p className="inline-error">{columnFormError}</p>}
                      </form>
                    )}
                    <table className="channel-list-table slack-list-table" aria-label="Lists 记录表">
                      <thead>
                        <tr>
                          <th scope="col">完成</th>
                          <th scope="col">名称</th>
                          {editableFields.map((field) => (
                            <th aria-label={field.label} key={field.id} scope="col">
                              <span className="slack-list-column-header">
                                <button
                                  aria-expanded={activeColumnMenuFieldId === field.id}
                                  aria-haspopup="menu"
                                  className="slack-list-column-trigger"
                                  onClick={() => {
                                    setIsColumnFormOpen(false);
                                    resetEditColumnState();
                                    setActiveRowMenuItemId(null);
                                    setDeleteItemCandidate(undefined);
                                    setActiveColumnMenuFieldId((current) => (current === field.id ? null : field.id));
                                  }}
                                  type="button"
                                >
                                  <span>{field.label}</span>
                                  <ChevronDown aria-hidden="true" size={12} />
                                </button>
                                {activeColumnMenuFieldId === field.id && (
                                  <div className="slack-list-column-menu" role="menu" aria-label={`${field.label} 列设置`}>
                                    <button
                                      className="slack-list-column-menu-item"
                                      onClick={() => {
                                        setListSort({ direction: 'asc', fieldId: field.id });
                                        setActiveColumnMenuFieldId(null);
                                        setIsListSortOpen(false);
                                      }}
                                      role="menuitem"
                                      type="button"
                                    >
                                      <ArrowUpDown aria-hidden="true" size={13} />
                                      按此列升序
                                    </button>
                                    <button
                                      className="slack-list-column-menu-item"
                                      onClick={() => {
                                        setListSort({ direction: 'desc', fieldId: field.id });
                                        setActiveColumnMenuFieldId(null);
                                        setIsListSortOpen(false);
                                      }}
                                      role="menuitem"
                                      type="button"
                                    >
                                      <ArrowUpDown aria-hidden="true" size={13} />
                                      按此列降序
                                    </button>
                                    <button
                                      className="slack-list-column-menu-item"
                                      onClick={() => openEditColumnDialog(field)}
                                      role="menuitem"
                                      type="button"
                                    >
                                      <Cog aria-hidden="true" size={13} />
                                      编辑列
                                    </button>
                                    <button
                                      className="slack-list-column-menu-item danger"
                                      onClick={() => {
                                        setDeleteColumnCandidate(field);
                                        setActiveColumnMenuFieldId(null);
                                        resetEditColumnState();
                                      }}
                                      role="menuitem"
                                      type="button"
                                    >
                                      <X aria-hidden="true" size={13} />
                                      删除列
                                    </button>
                                  </div>
                                )}
                              </span>
                            </th>
                          ))}
                          <th className="slack-list-due-date-heading" scope="col">截止日期</th>
                          <th className="slack-list-add-column-heading" scope="col">
                            <button
                              aria-expanded={isColumnFormOpen}
                              className="slack-list-add-column-button"
                              onClick={() => {
                                setActiveColumnMenuFieldId(null);
                                setActiveRowMenuItemId(null);
                                setDeleteItemCandidate(undefined);
                                resetEditColumnState();
                                setColumnFormError(undefined);
                                setIsColumnFormOpen((isOpen) => !isOpen);
                              }}
                              type="button"
                            >
                              <Plus aria-hidden="true" size={15} />
                              添加列
                            </button>
                          </th>
                        </tr>
                      </thead>
                    <tbody>
                      {visibleListRows.length === 0 ? (
                        <tr>
                          <td colSpan={renderedTableColumnCount}>
                            <p className="empty-note">
                              {normalizedListSearchQuery ? '没有匹配的条目。' : '暂无条目。在下方点击添加项目，直接开始录入。'}
                            </p>
                          </td>
                        </tr>
                      ) : (
                        visibleListRows.map(({ item }) => {
                          const itemLabel = getChannelListItemLabel(item);

                          return (
                            <tr key={item.id}>
                              <td className="slack-list-check-cell">
                                <input
                                  aria-label={`完成：${itemLabel}`}
                                  checked={item.status === 'done'}
                                  onChange={(event) => {
                                    onUpdateItem(item.id, { status: event.target.checked ? 'done' : 'open' });
                                  }}
                                  type="checkbox"
                                />
                              </td>
                              <td className="slack-list-name-cell">
                                <input
                                  aria-label={`编辑名称：${itemLabel}`}
                                  className="slack-list-cell-input slack-list-name-input"
                                  onKeyDown={handleNameInputKeyDown}
                                  onChange={(event) => handleTitleChange(item, event.target.value)}
                                  placeholder="无标题项目"
                                  ref={item.id === targetFocusItemId ? pendingFocusInputRef : undefined}
                                  value={item.title}
                                />
                              </td>
                              {editableFields.map((field) => {
                                const value = formatChannelListEditableValue(item.fieldValues[field.id]);
                                if (field.type === 'select' || field.type === 'status') {
                                  return (
                                    <td key={field.id}>
                                      <select
                                        aria-label={`编辑${field.label}：${itemLabel}`}
                                        className="slack-list-cell-input"
                                        onChange={(event) => {
                                          onUpdateItem(item.id, { fieldValues: { [field.id]: event.target.value } });
                                        }}
                                        value={value}
                                      >
                                        <option value="">选择</option>
                                        {(field.options ?? []).map((option) => (
                                          <option key={option} value={option}>
                                            {option}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                  );
                                }

                                return (
                                  <td key={field.id}>
                                    <input
                                      aria-label={`编辑${field.label}：${itemLabel}`}
                                      className="slack-list-cell-input"
                                      onChange={(event) => {
                                        onUpdateItem(item.id, { fieldValues: { [field.id]: event.target.value } });
                                      }}
                                      placeholder={getChannelListFieldPlaceholder(field)}
                                      type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                                      value={value}
                                    />
                                  </td>
                                );
                              })}
                              <td className="slack-list-due-date-cell">
                                <input
                                  aria-label={`编辑截止日期：${itemLabel}`}
                                  className="slack-list-cell-input"
                                  onChange={(event) => {
                                    onUpdateItem(item.id, { fieldValues: { dueDate: event.target.value } });
                                  }}
                                  placeholder="添加日期"
                                  type="date"
                                  value={formatChannelListEditableValue(item.fieldValues.dueDate)}
                                />
                              </td>
                              <td className="slack-list-add-column-cell slack-list-row-action-cell">
                                <span className="slack-list-row-action">
                                  <button
                                    aria-expanded={activeRowMenuItemId === item.id}
                                    aria-haspopup="menu"
                                    aria-label={`更多操作：${itemLabel}`}
                                    className="slack-list-row-menu-button"
                                    onClick={() => {
                                      setActiveColumnMenuFieldId(null);
                                      setDeleteColumnCandidate(undefined);
                                      resetEditColumnState();
                                      setIsColumnFormOpen(false);
                                      setColumnFormError(undefined);
                                      setDeleteItemCandidate(undefined);
                                      setActiveRowMenuItemId((current) => (current === item.id ? null : item.id));
                                    }}
                                    type="button"
                                  >
                                    <MoreVertical aria-hidden="true" size={14} />
                                  </button>
                                  {activeRowMenuItemId === item.id && (
                                    <div
                                      aria-label={`${itemLabel} 行操作`}
                                      className="slack-list-column-menu slack-list-row-menu"
                                      role="menu"
                                    >
                                      <button
                                        className="slack-list-column-menu-item danger"
                                        onClick={() => {
                                          setDeleteItemCandidate(item);
                                          setActiveRowMenuItemId(null);
                                        }}
                                        role="menuitem"
                                        type="button"
                                      >
                                        <X aria-hidden="true" size={13} />
                                        删除项目
                                      </button>
                                    </div>
                                  )}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={renderedTableColumnCount}>
                          <button className="slack-list-add-row" onClick={handleAddItem} type="button">
                            <Plus aria-hidden="true" size={15} />
                            添加项目
                          </button>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
                {editColumnCandidate && (
                  <div className="slack-list-confirmation-layer">
                    <form
                      aria-label={`编辑列：${editColumnCandidate.label}`}
                      aria-modal="true"
                      className="slack-list-field-dialog"
                      onSubmit={handleSaveEditedColumn}
                      role="dialog"
                    >
                      <h4>编辑列</h4>
                      <label>
                        <span>列名称</span>
                        <input
                          aria-label="列名称"
                          autoFocus
                          onChange={(event) => {
                            setEditColumnLabel(event.target.value);
                            setEditColumnError(undefined);
                          }}
                          value={editColumnLabel}
                        />
                      </label>
                      <label>
                        <span>列类型</span>
                        <select
                          aria-label="列类型"
                          onChange={(event) => handleEditColumnTypeChange(event.target.value as ChannelListFieldType)}
                          value={editColumnType}
                        >
                          {channelListFieldTypeOptions.map((option) => (
                            <option key={option.type} value={option.type}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      {channelListFieldTypeHasOptions(editColumnType) && (
                        <label className="slack-list-field-dialog-wide">
                          <span>选项</span>
                          <textarea
                            aria-label="选项"
                            onChange={(event) => {
                              setEditColumnOptions(event.target.value);
                              setEditColumnError(undefined);
                            }}
                            rows={4}
                            value={editColumnOptions}
                          />
                        </label>
                      )}
                      {editColumnError && <p className="inline-error">{editColumnError}</p>}
                      <div className="slack-list-confirmation-actions">
                        <button className="ghost-action compact-action" onClick={resetEditColumnState} type="button">
                          取消
                        </button>
                        <button className="primary-action compact" type="submit">
                          保存列
                        </button>
                      </div>
                    </form>
                  </div>
                )}
                {deleteColumnCandidate && (
                  <div className="slack-list-confirmation-layer">
                    <div
                      aria-label={`确认删除列：${deleteColumnCandidate.label}`}
                      aria-modal="true"
                      className="slack-list-confirmation-dialog"
                      role="dialog"
                    >
                      <h4>删除“{deleteColumnCandidate.label}”列？</h4>
                      <p>删除后，这一列会从当前工作表移除，并清理所有条目里的对应字段值。</p>
                      <div className="slack-list-confirmation-actions">
                        <button
                          className="ghost-action compact-action"
                          onClick={() => setDeleteColumnCandidate(undefined)}
                          type="button"
                        >
                          取消
                        </button>
                        <button
                          className="slack-list-danger-button"
                          onClick={() => handleDeleteColumn(deleteColumnCandidate.id)}
                          type="button"
                        >
                          确认删除
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {deleteItemCandidate && (
                  <div className="slack-list-confirmation-layer">
                    <div
                      aria-label={`确认删除项目：${getChannelListItemLabel(deleteItemCandidate)}`}
                      aria-modal="true"
                      className="slack-list-confirmation-dialog"
                      role="dialog"
                    >
                      <h4>删除“{getChannelListItemLabel(deleteItemCandidate)}”项目？</h4>
                      <p>删除后，这条记录会从当前工作表移除。关联讨论和证据引用仍会保留在频道原始记录里。</p>
                      <div className="slack-list-confirmation-actions">
                        <button
                          className="ghost-action compact-action"
                          onClick={() => setDeleteItemCandidate(undefined)}
                          type="button"
                        >
                          取消
                        </button>
                        <button
                          className="slack-list-danger-button"
                          onClick={() => handleDeleteItem(deleteItemCandidate.id)}
                          type="button"
                        >
                          确认删除
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
