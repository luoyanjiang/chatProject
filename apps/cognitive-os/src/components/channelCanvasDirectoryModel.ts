import type { ChannelCanvas } from '../domain/types';

export type ChannelCanvasDirectoryNode = {
  children: Map<string, ChannelCanvasDirectoryNode>;
  documents: ChannelCanvas[];
  key: string;
  label: string;
  path: string[];
};

export type ChannelCanvasDirectoryEntry = {
  depth: number;
  key: string;
  label: string;
  path: string[];
};

const createDirectoryNode = (label: string, path: string[]): ChannelCanvasDirectoryNode => ({
  children: new Map(),
  documents: [],
  key: path.join('/'),
  label,
  path,
});

export const getChannelCanvasDirectoryPath = (canvas: ChannelCanvas) =>
  canvas.directoryPath?.length ? canvas.directoryPath : ['频道文档'];

export const buildChannelCanvasDirectoryTree = (canvases: ChannelCanvas[]) => {
  const root = createDirectoryNode('root', []);

  for (const canvas of canvases) {
    let currentNode = root;

    for (const segment of getChannelCanvasDirectoryPath(canvas)) {
      const nextPath = [...currentNode.path, segment];
      let nextNode = currentNode.children.get(segment);
      if (!nextNode) {
        nextNode = createDirectoryNode(segment, nextPath);
        currentNode.children.set(segment, nextNode);
      }
      currentNode = nextNode;
    }

    currentNode.documents.push(canvas);
  }

  return root;
};

const sortDirectoryNodes = (nodes: Iterable<ChannelCanvasDirectoryNode>) =>
  [...nodes].sort((left, right) => left.label.localeCompare(right.label, 'zh-Hans-CN'));

export const getChannelCanvasDirectoryEntries = (canvases: ChannelCanvas[]): ChannelCanvasDirectoryEntry[] => {
  const root = buildChannelCanvasDirectoryTree(canvases);
  const entries: ChannelCanvasDirectoryEntry[] = [];

  const walk = (node: ChannelCanvasDirectoryNode, depth: number) => {
    for (const child of sortDirectoryNodes(node.children.values())) {
      entries.push({
        depth,
        key: child.key,
        label: child.label,
        path: child.path,
      });
      walk(child, depth + 1);
    }
  };

  walk(root, 0);
  return entries;
};

export const formatChannelCanvasDirectoryPathLabel = (path: string[]) => path.join(' / ');
