/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDemoProjectPriorityItems, rankProjectPriorityItems } from '../../domain/projectPriority';
import { buildProjectQuadrantChartModel } from '../../domain/projectQuadrantChartModel';
import { ProjectQuadrantChart } from './ProjectQuadrantChart';

afterEach(() => {
  cleanup();
});

const createRankedEntries = () => rankProjectPriorityItems(createDemoProjectPriorityItems('channel-sales'), 'rice');

const createChartModel = () => buildProjectQuadrantChartModel(createRankedEntries(), 'rice');

describe('ProjectQuadrantChart', () => {
  it('renders an accessible SVG scatter with quadrant labels, thresholds and axes', () => {
    render(<ProjectQuadrantChart model={createChartModel()} />);

    const chart = screen.getByRole('img', { name: /四象限判断图/ });
    expect(chart.tagName.toLowerCase()).toBe('svg');
    expect(chart.getAttribute('viewBox')).toBeTruthy();
    expect(chart.classList.contains('project-quadrant-chart')).toBe(true);

    expect(screen.getByText('立即做 · 高价值低成本')).toBeTruthy();
    expect(screen.getByText('排期做 · 高价值高成本')).toBeTruthy();
    expect(screen.getByText('顺手做 · 低价值低成本')).toBeTruthy();
    expect(screen.getByText('不做 · 低价值高成本')).toBeTruthy();

    expect(screen.getByText(/价值阈值 5（可调）/)).toBeTruthy();
    expect(screen.getByText(/成本阈值 .*（可调）/)).toBeTruthy();
    expect(screen.getByText('综合评估值（0-10）')).toBeTruthy();
    expect(screen.getByText('成本（Effort）')).toBeTruthy();
  });

  it('labels every project point directly and spotlights the S-grade project', () => {
    const chartModel = createChartModel();

    render(<ProjectQuadrantChart model={chartModel} />);

    for (const point of chartModel.points) {
      expect(screen.getByRole('button', { name: `矩阵选择项目：${point.label}` })).toBeTruthy();
    }

    const spotlightPoint = chartModel.points.find((point) => point.isSpotlight);
    expect(spotlightPoint).toBeTruthy();
    const spotlightButton = screen.getByRole('button', { name: `矩阵选择项目：${spotlightPoint?.label}` });
    expect(spotlightButton.classList.contains('spotlight')).toBe(true);
    expect(spotlightButton.querySelector('title')?.textContent).toContain('综合评估值');
    expect(spotlightButton.querySelector('title')?.textContent).toContain('成本');
    expect(spotlightButton.querySelector('title')?.textContent).toContain('状态');
  });

  it('selects a project by pointer click and by keyboard', async () => {
    const user = userEvent.setup();
    const handleSelectProject = vi.fn();
    const chartModel = createChartModel();
    const firstPoint = chartModel.points[0];

    render(<ProjectQuadrantChart model={chartModel} onSelectProject={handleSelectProject} />);

    const pointButton = screen.getByRole('button', { name: `矩阵选择项目：${firstPoint.label}` });
    await user.click(pointButton);
    expect(handleSelectProject).toHaveBeenLastCalledWith(firstPoint.id);

    fireEvent.keyDown(pointButton, { key: 'Enter' });
    expect(handleSelectProject).toHaveBeenCalledTimes(2);
  });

  it('marks the selected project point', () => {
    const chartModel = createChartModel();
    const secondPoint = chartModel.points[1];

    render(<ProjectQuadrantChart model={chartModel} selectedProjectId={secondPoint.id} />);

    const selectedButton = screen.getByRole('button', { name: `矩阵选择项目：${secondPoint.label}` });
    expect(selectedButton.classList.contains('selected')).toBe(true);
  });
});
