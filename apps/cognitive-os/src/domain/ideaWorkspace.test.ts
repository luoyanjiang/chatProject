import { describe, expect, it } from 'vitest';
import { ideaLifecycleStages, ideaWorkspaceTabs, resolveIdeaLifecycleStage } from './ideaWorkspace';

describe('idea workspace model', () => {
  it('defines the detail workspace tabs in opportunity-to-review order', () => {
    expect(ideaWorkspaceTabs.map((tab) => tab.label)).toEqual([
      '概览',
      '讨论',
      '证据',
      'AI 调研',
      '立项包',
      '项目交接',
      '效果评估',
      '复盘',
    ]);
  });

  it('maps existing idea statuses into the new lifecycle stages', () => {
    expect(ideaLifecycleStages).toEqual(['候选', '已确认', '调研中', '可立项', '已立项', '已上线', '复盘完成']);
    expect(resolveIdeaLifecycleStage('Raw Idea')).toBe('候选');
    expect(resolveIdeaLifecycleStage('Enriched Idea')).toBe('已确认');
    expect(resolveIdeaLifecycleStage('Researching')).toBe('调研中');
    expect(resolveIdeaLifecycleStage('Researched')).toBe('可立项');
    expect(resolveIdeaLifecycleStage('Project Candidate')).toBe('可立项');
    expect(resolveIdeaLifecycleStage('Project Draft Created')).toBe('已立项');
    expect(resolveIdeaLifecycleStage('Approved Project')).toBe('已立项');
    expect(resolveIdeaLifecycleStage('In Production')).toBe('已上线');
    expect(resolveIdeaLifecycleStage('Completed')).toBe('复盘完成');
  });
});
