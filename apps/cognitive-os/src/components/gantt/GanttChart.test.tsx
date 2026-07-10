/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { GanttChart, type GanttRow } from './GanttChart';

const TONE_COLORS = { base: '#2f9e44', q1: '#5e6ad2', q2: '#7c86e0' };

const ROWS: GanttRow[] = [
  { id: 'a', label: '地基战役', sublabel: '对齐 100', startWeek: 0, endWeek: 4, tone: 'base' },
  { id: 'b', label: '依赖战役', sublabel: '依赖 A', startWeek: 4, endWeek: 8, tone: 'q1', dependsOn: ['a'] },
  { id: 'c', label: '更晚战役', startWeek: 8, endWeek: 12, tone: 'q2', dependsOn: ['a'] },
];

describe('GanttChart', () => {
  it('renders a labelled row per item with month and week headers', () => {
    render(
      <GanttChart
        ariaLabel="路线图甘特"
        months={[
          { label: '7 月', span: 4 },
          { label: '8 月', span: 4 },
          { label: '9 月', span: 4 },
        ]}
        rows={ROWS}
        toneColors={TONE_COLORS}
        weekCount={12}
        weekLabel={(index) => `W${27 + index}`}
      />,
    );

    const chart = screen.getByRole('group', { name: '路线图甘特' });
    expect(within(chart).getByText('地基战役')).toBeTruthy();
    expect(within(chart).getByText('依赖战役')).toBeTruthy();
    expect(within(chart).getByText('7 月')).toBeTruthy();
    expect(within(chart).getByText('W27')).toBeTruthy();
    expect(within(chart).getByText('W38')).toBeTruthy();
  });

  it('positions bars by week fraction of the timeline', () => {
    const { container } = render(<GanttChart rows={ROWS} toneColors={TONE_COLORS} weekCount={12} />);

    // 依赖战役：起始周 4 / 共 12 → left 33.33%。
    const bars = container.querySelectorAll('.gantt-chart-bar');
    expect(bars.length).toBe(3);
    expect((bars[1] as HTMLElement).style.left).toMatch(/33\.3/);
  });

  it('renders selectable bars that call onSelect', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <GanttChart
        rows={[{ ...ROWS[0], onSelect, selectAriaLabel: '选择战役：地基战役' }]}
        toneColors={TONE_COLORS}
        weekCount={12}
      />,
    );

    await user.click(screen.getByRole('button', { name: '选择战役：地基战役' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('renders a today marker and legend', () => {
    render(
      <GanttChart
        legend={[
          { label: '地基', tone: 'base' },
          { label: '依赖连线', kind: 'dependency' },
        ]}
        rows={ROWS}
        toneColors={TONE_COLORS}
        todayWeek={3.5}
        weekCount={12}
      />,
    );

    expect(screen.getByText('今天')).toBeTruthy();
    expect(screen.getByText('地基')).toBeTruthy();
    expect(screen.getByText('依赖连线')).toBeTruthy();
  });

  it('shows an empty hint when there are no rows', () => {
    render(<GanttChart emptyHint="暂无排期" rows={[]} toneColors={TONE_COLORS} weekCount={12} />);
    expect(screen.getByText('暂无排期')).toBeTruthy();
  });
});
