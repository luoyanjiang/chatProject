/**
 * 项目管理体验深色主题偏好（opt-in）。
 *
 * 一个偏好键统管两处 scoped 深色：项目管理频道工作台（ProjectPriorityWorkbench）
 * 与真实项目频道内容区（ChannelsView 里带日历 tab 的频道）。用户开一次即全项目
 * 管理面深色，观感一致。深色仅作用于对应容器的 data-theme="dark"，不改全站主题。
 *
 * SSR / 隐私模式下 localStorage 不可用时安全降级为浅色；写入失败静默忽略
 * （深色只是视觉偏好，不影响功能）。
 */

export const PROJECT_MANAGEMENT_DARK_STORAGE_KEY = 'signalhub.projectWorkbench.dark';

export function readProjectManagementDarkPreference(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    return window.localStorage.getItem(PROJECT_MANAGEMENT_DARK_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function persistProjectManagementDarkPreference(next: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(PROJECT_MANAGEMENT_DARK_STORAGE_KEY, next ? '1' : '0');
  } catch {
    // 忽略写入失败。
  }
}
