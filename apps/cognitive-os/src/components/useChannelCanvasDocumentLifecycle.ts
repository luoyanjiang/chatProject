import { useEffect, useState } from 'react';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import { createUiTemporalIdPart } from './channelWorkArtifactModel';
import {
  getChannelCanvasVersions,
  type ChannelCanvasVersionSnapshot,
} from './channelCanvasVersionModel';
import type { ChannelCanvasSemanticExportOptions, ChannelCanvasExportFormat } from './channelCanvasExportModel';
import type { ChannelCanvasBlockPatch, ChannelCanvasExportedPayload, ChannelCanvasPatch } from './channelWorkArtifactTypes';

type UseChannelCanvasDocumentLifecycleOptions = {
  activeCanvas?: ChannelCanvas;
  activeCanvasBlocks: ChannelCanvasBlock[];
  canvases: ChannelCanvas[];
  exportOptions?: ChannelCanvasSemanticExportOptions;
  onCreateBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onCreateCanvas: () => string | undefined;
  onCopyCanvas: (canvasId: string) => string | undefined;
  onDeleteBlock: (blockId: string) => void;
  onDeleteCanvas: (canvasId: string) => void;
  /** 导出动作审计：每次导出（PDF/Word/Markdown/长图）都带 format metadata 记录。 */
  onRecordExported?: (payload: ChannelCanvasExportedPayload) => void;
  onSelectCanvas: (canvasId?: string) => void;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateCanvas: (canvasId: string, patch: ChannelCanvasPatch) => void;
  selectSingleBlock: (blockId?: string) => void;
};

export function useChannelCanvasDocumentLifecycle({
  activeCanvas,
  activeCanvasBlocks,
  canvases,
  exportOptions,
  onCreateBlock,
  onCreateCanvas,
  onCopyCanvas,
  onDeleteBlock,
  onDeleteCanvas,
  onRecordExported,
  onSelectCanvas,
  onUpdateBlock,
  onUpdateCanvas,
  selectSingleBlock,
}: UseChannelCanvasDocumentLifecycleOptions) {
  const [deleteCanvasCandidate, setDeleteCanvasCandidate] = useState<ChannelCanvas | undefined>();
  const [isDocumentMenuOpen, setIsDocumentMenuOpen] = useState(false);
  const [isDocumentMaximized, setIsDocumentMaximized] = useState(false);
  const [isVersionHistoryOpen, setIsVersionHistoryOpen] = useState(false);
  const [selectedVersionId, setSelectedVersionId] = useState<string | undefined>();
  const [compareVersionId, setCompareVersionId] = useState<string | undefined>();
  const [checkedVersionIds, setCheckedVersionIds] = useState<string[]>([]);

  const activeCanvasVersions = getChannelCanvasVersions(activeCanvas);
  const selectedCanvasVersion =
    activeCanvasVersions.find((version) => version.id === selectedVersionId) ?? activeCanvasVersions.at(-1);
  const compareCanvasVersion =
    activeCanvasVersions.find((version) => version.id === compareVersionId) ??
    (compareVersionId ? selectedCanvasVersion : undefined);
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

  const handleCreateDocument = () => {
    const canvasId = onCreateCanvas();
    if (canvasId) {
      onSelectCanvas(canvasId);
      selectSingleBlock(undefined);
    }
    setIsDocumentMenuOpen(false);
  };

  const handleExportDocument = (format: ChannelCanvasExportFormat) => {
    if (!activeCanvas) {
      return;
    }

    setIsDocumentMenuOpen(false);
    void import('./channelCanvasExportModel')
      .then(async ({ downloadChannelCanvasDocument }) => {
        await downloadChannelCanvasDocument(activeCanvas, activeCanvasBlocks, format, exportOptions);
        onRecordExported?.({
          blockCount: activeCanvasBlocks.length,
          canvasId: activeCanvas.id,
          format,
          title: activeCanvas.title,
        });
      })
      .catch(() => undefined);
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
        noteFormat: block.noteFormat,
        order: block.order,
        title: block.title,
      })),
      createdAt: now,
      id: `canvas-version-${activeCanvas.id}-${createUiTemporalIdPart()}`,
      label: `版本 ${versionNumber}`,
      title: activeCanvas.title,
    };

    onUpdateCanvas(activeCanvas.id, {
      versionSnapshots: [...(activeCanvas.versionSnapshots ?? []), version],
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

  const handleCompareWithVersion = (versionId: string) => {
    setCheckedVersionIds([]);
    setCompareVersionId(versionId);
  };

  const handleSelectVersion = (versionId: string) => {
    setSelectedVersionId(versionId);
    setCompareVersionId(undefined);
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
          noteFormat: versionBlock.noteFormat,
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
          noteFormat: versionBlock.noteFormat,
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
      onSelectCanvas(copiedCanvasId);
      selectSingleBlock(undefined);
    }
    setIsDocumentMenuOpen(false);
  };

  const handleRequestDeleteDocument = () => {
    if (activeCanvas) {
      setDeleteCanvasCandidate(activeCanvas);
    }
    setIsDocumentMenuOpen(false);
  };

  const handleCancelDeleteDocument = () => {
    setDeleteCanvasCandidate(undefined);
  };

  const handleConfirmDeleteDocument = (canvasId: string) => {
    const currentIndex = canvases.findIndex((canvas) => canvas.id === canvasId);
    const fallbackCanvas = canvases[currentIndex + 1] ?? canvases[currentIndex - 1];
    onDeleteCanvas(canvasId);
    onSelectCanvas(fallbackCanvas?.id);
    selectSingleBlock(undefined);
    setDeleteCanvasCandidate(undefined);
    setIsDocumentMenuOpen(false);
    if (isDocumentMaximized) {
      setIsDocumentMaximized(false);
    }
  };

  return {
    activeCanvasCurrentVersion,
    activeCanvasVersions,
    checkedVersionIds,
    compareCanvasVersion,
    deleteCanvasCandidate,
    handleCancelDeleteDocument,
    handleCompareWithVersion,
    handleConfirmDeleteDocument,
    handleCopyDocument,
    handleCreateDocument,
    handleExportDocument,
    handleCloseMaximizedDocument: () => setIsDocumentMaximized(false),
    handleCloseVersionHistory: () => setIsVersionHistoryOpen(false),
    handleMaximizeDocument: () => setIsDocumentMaximized(true),
    handleOpenVersionHistory,
    handleRequestDeleteDocument,
    handleRestoreVersion,
    handleSaveCurrentVersion,
    handleSelectVersion,
    handleToggleDocumentMenu: () => setIsDocumentMenuOpen((current) => !current),
    handleToggleVersionComparison,
    isDocumentMaximized,
    isDocumentMenuOpen,
    isVersionHistoryOpen,
    selectedCanvasVersion,
  };
}
