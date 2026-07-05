/**
 * @vitest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useChannelCanvasTableMetadata } from './useChannelCanvasTableMetadata';

const tableRows = [
  ['名称', '说明'],
  ['机会', '预算 ROI'],
];

describe('useChannelCanvasTableMetadata', () => {
  it('hydrates its editing state from the structured tableMetadata field', () => {
    const { result } = renderHook(() =>
      useChannelCanvasTableMetadata({
        initialMetadata: {
          hasLeftHeaderColumn: true,
          highlightedCells: { '1:0': 'yellow' },
          tableWidth: 820,
          verticalAlign: 'middle',
        },
        onCommit: vi.fn(),
        tableRows,
      }),
    );

    expect(result.current.hasLeftHeaderColumn).toBe(true);
    expect(result.current.highlightedTableCells).toEqual({ '1:0': 'yellow' });
    expect(result.current.tableWidth).toBe(820);
    expect(result.current.verticalAlign).toBe('middle');
  });

  it('commits a clean markdown body plus the structured metadata, never a body meta comment', () => {
    const onCommit = vi.fn();
    const { result } = renderHook(() =>
      useChannelCanvasTableMetadata({
        initialMetadata: {},
        onCommit,
        tableRows,
      }),
    );

    act(() => {
      result.current.persistTableMetadata({ verticalAlign: 'middle' });
    });

    expect(onCommit).toHaveBeenCalledTimes(1);
    const [committedBody, committedMetadata] = onCommit.mock.calls[0];
    expect(committedBody).toBe('| 名称 | 说明 |\n| --- | --- |\n| 机会 | 预算 ROI |');
    expect(committedBody).not.toContain('cognitive-os-table-meta');
    expect(committedMetadata).toEqual({ verticalAlign: 'middle' });
  });
});
