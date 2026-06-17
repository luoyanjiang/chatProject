import type { ChannelList } from '../domain/types';

export type ChannelListDirectoryNode = {
  children: Map<string, ChannelListDirectoryNode>;
  key: string;
  label: string;
  lists: ChannelList[];
  path: string[];
};

export type ChannelListDirectoryEntry = {
  depth: number;
  key: string;
  label: string;
  path: string[];
};

const createDirectoryNode = (label: string, path: string[]): ChannelListDirectoryNode => ({
  children: new Map(),
  key: path.join('/'),
  label,
  lists: [],
  path,
});

export const getChannelListDirectoryPath = (list: ChannelList) =>
  list.directoryPath?.length ? list.directoryPath : ['频道清单'];

export const buildChannelListDirectoryTree = (lists: ChannelList[]) => {
  const root = createDirectoryNode('root', []);

  for (const list of lists) {
    let currentNode = root;

    for (const segment of getChannelListDirectoryPath(list)) {
      const nextPath = [...currentNode.path, segment];
      let nextNode = currentNode.children.get(segment);
      if (!nextNode) {
        nextNode = createDirectoryNode(segment, nextPath);
        currentNode.children.set(segment, nextNode);
      }
      currentNode = nextNode;
    }

    currentNode.lists.push(list);
  }

  return root;
};

const sortDirectoryNodes = (nodes: Iterable<ChannelListDirectoryNode>) =>
  [...nodes].sort((left, right) => left.label.localeCompare(right.label, 'zh-Hans-CN'));

export const getChannelListDirectoryEntries = (lists: ChannelList[]): ChannelListDirectoryEntry[] => {
  const root = buildChannelListDirectoryTree(lists);
  const entries: ChannelListDirectoryEntry[] = [];

  const walk = (node: ChannelListDirectoryNode, depth: number) => {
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

export const formatChannelListDirectoryPathLabel = (path: string[]) => path.join(' / ');
