import { describe, expect, it } from 'vitest';
import {
  createChannelCanvasVersionBodyDiffParts,
  formatChannelCanvasVersionTime,
  getChannelCanvasVersionCompareBlocks,
  getChannelCanvasVersions,
  getHigherChannelCanvasVersionId,
  type ChannelCanvasVersionSnapshot,
} from './channelCanvasVersionModel';

const createVersion = (
  id: string,
  createdAt: string,
  blocks: ChannelCanvasVersionSnapshot['blocks'],
): ChannelCanvasVersionSnapshot => ({
  blocks,
  createdAt,
  id,
  label: `版本 ${id}`,
  title: `文档 ${id}`,
});

describe('channel canvas version model', () => {
  it('reads version snapshots from the dedicated canvas field sorted by creation time', () => {
    const laterVersion = createVersion('v2', '2026-05-23T10:00:00.000Z', [
      { body: '<p>新版</p>', kind: 'note', order: 1, title: '段落' },
    ]);
    const earlierVersion = createVersion('v1', '2026-05-23T09:00:00.000Z', [
      { body: '<p>旧版</p>', kind: 'note', order: 1, title: '段落' },
    ]);

    expect(
      getChannelCanvasVersions({ versionSnapshots: [laterVersion, earlierVersion] }).map((version) => version.id),
    ).toEqual(['v1', 'v2']);
    expect(getChannelCanvasVersions({ versionSnapshots: undefined })).toEqual([]);
    expect(getChannelCanvasVersions(undefined)).toEqual([]);
  });

  it('marks added, deleted, and modified text for higher and lower versions', () => {
    const modifiedDiff = createChannelCanvasVersionBodyDiffParts('客户 A 价值', '客户 B 价值');
    const addedDiff = createChannelCanvasVersionBodyDiffParts('客户 价值', '客户 价值 提升');
    const deletedDiff = createChannelCanvasVersionBodyDiffParts('客户 价值 下降', '客户 价值');

    expect(modifiedDiff.lowParts.map((part) => part.tone)).toContain('modified');
    expect(modifiedDiff.highParts.map((part) => part.tone)).toContain('modified');
    expect(addedDiff.highParts.map((part) => part.tone)).toContain('added');
    expect(deletedDiff.lowParts.map((part) => part.tone)).toContain('deleted');
    expect(modifiedDiff.lowParts.map((part) => part.text).join('')).toBe('客户 A 价值');
    expect(modifiedDiff.highParts.map((part) => part.text).join('')).toBe('客户 B 价值');
  });

  it('builds compare blocks from the requested version perspective', () => {
    const lowerVersion = createVersion('v1', '2026-05-23T09:00:00.000Z', [
      { body: '<p>客户 A</p>', kind: 'note', order: 1, title: '目标用户' },
    ]);
    const higherVersion = createVersion('v2', '2026-05-23T10:00:00.000Z', [
      { body: '<p>客户 B 新增</p>', kind: 'note', order: 1, title: '目标用户' },
      { body: '<p>新增结论</p>', kind: 'note', order: 2, title: '结论' },
    ]);
    const highVersionId = getHigherChannelCanvasVersionId(lowerVersion, higherVersion);

    expect(highVersionId).toBe('v2');
    expect(getChannelCanvasVersionCompareBlocks(higherVersion, lowerVersion, highVersionId)).toEqual([
      expect.objectContaining({
        key: 'v2-compare-block-0',
        title: '目标用户',
      }),
      expect.objectContaining({
        key: 'v2-compare-block-1',
        title: '结论',
      }),
    ]);
  });

  it('returns raw labels for invalid version timestamps', () => {
    expect(formatChannelCanvasVersionTime('bad-date')).toBe('bad-date');
  });
});
