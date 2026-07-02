import { describe, expect, it } from 'vitest';
import { validateProjectManagementExternalMapping } from './projectManagementExternalMapping';

describe('projectManagementExternalMapping', () => {
  it('blocks Jira handoff when required mapping fields are missing', () => {
    const validation = validateProjectManagementExternalMapping({
      mapping: {
        epicLink: 'customfield_10014',
        owner: 'assignee',
        sourceId: 'customfield_12001',
      },
      targetSystem: 'jira',
    });

    expect(validation.status).toBe('blocked');
    expect(validation.missingFields).toEqual(['projectKey', 'issueType', 'status']);
    expect(validation.repairGuidance).toEqual(
      expect.arrayContaining([
        '补充 Jira 项目 Key，避免动作包进入错误项目。',
        '配置 Jira issueType 映射，区分 Epic、需求和子任务。',
        '补充状态字段映射，才能回收真实进度。',
      ]),
    );
  });

  it('marks mappings ready only when the selected system has all required fields', () => {
    const validation = validateProjectManagementExternalMapping({
      mapping: {
        documentUrl: 'url',
        key: 'key',
        owner: 'owner',
        status: 'status',
        title: 'title',
      },
      targetSystem: 'generic',
    });

    expect(validation.status).toBe('ready');
    expect(validation.missingFields).toEqual([]);
    expect(validation.repairGuidance).toEqual(['映射完整，可先进行试运行再提交到外部系统。']);
  });
});
