import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent as ReactClipboardEvent,
  type KeyboardEvent,
} from 'react';
import type {
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelCanvasBlockKind,
  ChannelList,
} from '../domain/types';
import {
  createChannelCanvasMediaPayloadFromFile,
  getChannelCanvasPastedImageFiles,
  serializeChannelCanvasMediaPayload,
} from './channelCanvasMediaModel';
import {
  channelCanvasSlashCommandOptions,
  getChannelCanvasBlockInsertionOrdersBelow,
  serializeChannelCanvasListRef,
  type ChannelCanvasSlashCommandOption,
} from './channelCanvasBlockModel';
import { shouldConvertChannelCanvasBlockInPlaceFromSlashMenu } from './channelCanvasInlineSlashModel';
import {
  directChannelCanvasAttachmentInputId,
  directChannelCanvasImageInputId,
} from './ChannelCanvasDirectMediaFileInputs';
import { channelCanvasRoleAgentKeys, type ChannelCanvasRoleAgentKey } from './channelWorkArtifactModel';
import type { ChannelCanvasBlockPatch } from './channelWorkArtifactTypes';

type PendingDirectMediaInsertion = {
  anchorBlockId?: string;
  kind: Extract<ChannelCanvasBlockKind, 'attachment' | 'image'>;
};

type UseChannelCanvasBlockCreationOptions = {
  activeCanvas?: ChannelCanvas;
  activeCanvasBlocks: ChannelCanvasBlock[];
  lists: ChannelList[];
  onCreateBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onInviteAgentToDocumentDiscussion: (roleKey: ChannelCanvasRoleAgentKey) => void;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  selectSingleBlock: (blockId?: string) => void;
};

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

export function useChannelCanvasBlockCreation({
  activeCanvas,
  activeCanvasBlocks,
  lists,
  onCreateBlock,
  onInviteAgentToDocumentDiscussion,
  onUpdateBlock,
  selectSingleBlock,
}: UseChannelCanvasBlockCreationOptions) {
  const [slashCommandValue, setSlashCommandValue] = useState('');
  const [isSlashCommandMenuOpen, setIsSlashCommandMenuOpen] = useState(false);
  const [isSlashAgentRoleMenuOpen, setIsSlashAgentRoleMenuOpen] = useState(false);
  const [inlineSlashAnchorBlockId, setInlineSlashAnchorBlockId] = useState<string | undefined>();
  const [inlineSlashCommandValue, setInlineSlashCommandValue] = useState('');
  const [isInlineSlashCommandMenuOpen, setIsInlineSlashCommandMenuOpen] = useState(false);
  const [isInlineSlashAgentRoleMenuOpen, setIsInlineSlashAgentRoleMenuOpen] = useState(false);
  const [pendingDirectMediaInsertion, setPendingDirectMediaInsertion] = useState<
    PendingDirectMediaInsertion | undefined
  >(undefined);
  const slashCommandInputRef = useRef<HTMLInputElement | null>(null);
  const inlineSlashCommandInputRef = useRef<HTMLInputElement | null>(null);

  const visibleSlashCommandOptions = getVisibleSlashCommandOptions(slashCommandValue);
  const visibleInlineSlashCommandOptions = getVisibleSlashCommandOptions(inlineSlashCommandValue);
  const inlineSlashAnchorBlock = activeCanvasBlocks.find((block) => block.id === inlineSlashAnchorBlockId);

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

  const handleInviteAgentFromSlashCommand = (roleKey: ChannelCanvasRoleAgentKey) => {
    onInviteAgentToDocumentDiscussion(roleKey);
    clearBottomSlashCommand();
    closeInlineSlashCommand();
  };

  const getBlockInsertionOrdersBelow = (targetBlock: ChannelCanvasBlock, insertedBlockCount: number) =>
    getChannelCanvasBlockInsertionOrdersBelow(activeCanvasBlocks, targetBlock, insertedBlockCount);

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
    clearBottomSlashCommand();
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
      handleInviteAgentFromSlashCommand(option.roleAgentKey);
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
      if (option.noteFormat) {
        patch.noteFormat = option.noteFormat;
      }
      if (option.kind === 'list_ref') {
        const defaultList = lists.find((list) => list.status === 'active') ?? lists[0];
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

  const handleApplyCaretSlashCommandOption = (
    block: ChannelCanvasBlock,
    option: ChannelCanvasSlashCommandOption,
    context: { remainingBodyHtml: string },
  ) => {
    if (!shouldConvertChannelCanvasBlockInPlaceFromSlashMenu(block, option, context.remainingBodyHtml)) {
      handleCreateBlockByOption(option, block);
      return;
    }

    const patch: ChannelCanvasBlockPatch = {
      body: option.defaultBody ?? '',
      kind: option.kind,
      noteFormat: option.noteFormat,
      title: option.defaultTitle ?? '',
    };
    if (option.kind === 'list_ref' && option.defaultBody === undefined) {
      const defaultList = lists.find((list) => list.status === 'active') ?? lists[0];
      patch.body = defaultList ? serializeChannelCanvasListRef(defaultList.id) : '';
    }
    onUpdateBlock(block.id, patch);
    selectSingleBlock(block.id);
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

  const handleSlashCommandBackToBlockTypes = () => {
    setIsSlashAgentRoleMenuOpen(false);
  };

  const handleSlashCommandFocus = () => {
    if (slashCommandValue.trimStart().startsWith('/')) {
      setIsSlashCommandMenuOpen(true);
    }
  };

  const handleSlashCommandKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      clearBottomSlashCommand();
      return;
    }

    if (event.key === 'Enter' && isSlashCommandMenuOpen && isSlashAgentRoleMenuOpen) {
      event.preventDefault();
      handleInviteAgentFromSlashCommand(channelCanvasRoleAgentKeys[0]);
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

  const handleInlineSlashCommandBackToBlockTypes = () => {
    setIsInlineSlashAgentRoleMenuOpen(false);
  };

  const handleInlineSlashCommandFocus = () => {
    if (inlineSlashCommandValue.trimStart().startsWith('/')) {
      setIsInlineSlashCommandMenuOpen(true);
    }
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
      handleInviteAgentFromSlashCommand(channelCanvasRoleAgentKeys[0]);
      return;
    }

    if (event.key === 'Enter' && isInlineSlashCommandMenuOpen) {
      event.preventDefault();
      handleCreateBlockByOption(
        visibleInlineSlashCommandOptions[0] ?? channelCanvasSlashCommandOptions[0],
        inlineSlashAnchorBlock,
      );
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      handleCreateBlockFromInlineText(inlineSlashCommandValue, inlineSlashAnchorBlock);
    }
  };

  return {
    closeInlineSlashCommand,
    handleApplyCaretSlashCommandOption,
    handleCreateBlockByOption,
    handleDirectMediaFileChange,
    handleDocumentPaste,
    handleInlineSlashCommandBackToBlockTypes,
    handleInlineSlashCommandChange,
    handleInlineSlashCommandFocus,
    handleInlineSlashCommandKeyDown,
    handleInviteAgentFromSlashCommand,
    handleSlashCommandBackToBlockTypes,
    handleSlashCommandChange,
    handleSlashCommandFocus,
    handleSlashCommandKeyDown,
    inlineSlashAnchorBlockId,
    inlineSlashCommandInputRef,
    inlineSlashCommandValue,
    isInlineSlashAgentRoleMenuOpen,
    isInlineSlashCommandMenuOpen,
    isSlashAgentRoleMenuOpen,
    isSlashCommandMenuOpen,
    openInlineSlashCommandAfterBlock,
    slashCommandInputRef,
    slashCommandValue,
    visibleInlineSlashCommandOptions,
    visibleSlashCommandOptions,
  };
}
