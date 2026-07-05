import { describe, expect, it } from 'vitest';
import { primaryWorkspaceItems } from '../domain/workspaceNavigation';
import {
  appRailDocumentsNavItem,
  appRailMoreNavItems,
  appRailPrimaryNavItems,
  appRailPrimaryNavLabelByKey,
} from './appNavigationModel';

describe('appNavigationModel rail 分组', () => {
  it('rail 直达区按设计定稿映射 主页/私信/活动 三个一级入口', () => {
    expect(appRailPrimaryNavItems.map((item) => item.key)).toEqual(['channels', 'dms', 'inbox']);
    expect(appRailPrimaryNavLabelByKey.channels).toBe('主页');
    expect(appRailPrimaryNavLabelByKey.dms).toBe('私信');
    expect(appRailPrimaryNavLabelByKey.inbox).toBe('活动');
  });

  it('文档入口跳频道文档工作区', () => {
    expect(appRailDocumentsNavItem.label).toBe('文档');
    expect(appRailDocumentsNavItem.workspace).toBe('channels');
    expect(appRailDocumentsNavItem.channelTab).toBe('canvas');
  });

  it('更多▾ 菜单收纳其余一级入口，9 个入口一个不丢且不重复', () => {
    const moreKeys = appRailMoreNavItems.map((item) => item.key);

    expect(moreKeys).toContain('search');
    expect(moreKeys).toContain('opportunities');
    expect(moreKeys).toContain('directory');
    expect(moreKeys).toContain('huddles');
    expect(moreKeys).toContain('agents');
    expect(moreKeys).toContain('settings');

    const combined = [...appRailPrimaryNavItems.map((item) => item.key), ...moreKeys];
    expect(new Set(combined).size).toBe(combined.length);
    expect([...combined].sort()).toEqual(primaryWorkspaceItems.map((item) => item.key).sort());
  });

  it('更多菜单项沿用现有一级入口文案与说明', () => {
    for (const item of appRailMoreNavItems) {
      const source = primaryWorkspaceItems.find((workspace) => workspace.key === item.key);
      expect(source).toBeTruthy();
      expect(item.label).toBe(source?.label);
      expect(item.description).toBe(source?.description);
    }
  });
});
