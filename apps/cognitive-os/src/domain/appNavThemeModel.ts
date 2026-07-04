/**
 * 导航壳层双配色定稿（2026-07-03 Accepted Design Decision #1）：
 * SignalHub 深蓝为默认，Slack 经典茄紫可选；选中行 #1164A3、提及角标 #CD2553 两主题共用。
 * 导航配色独立于页面明暗主题，只作用于顶栏 / rail / 频道树侧栏。
 */
export type AppNavigationThemeKey = 'deep_blue' | 'aubergine';

export interface AppNavigationThemeDefinition {
  key: AppNavigationThemeKey;
  label: string;
  /** 68px 深色 rail 与 40px 全局顶栏共用的底色。 */
  rail: string;
  /** 264px 频道树侧栏底色。 */
  side: string;
  /** 主题强调色（头像在线点、活动徽标等）。 */
  me: string;
}

export const appNavigationThemes: AppNavigationThemeDefinition[] = [
  {
    key: 'deep_blue',
    label: 'SignalHub 深蓝',
    rail: '#0D2036',
    side: '#14304F',
    me: '#3B6BA5',
  },
  {
    key: 'aubergine',
    label: 'Slack 经典茄紫',
    rail: '#1A0D1E',
    side: '#3F0F3F',
    me: '#A73DAA',
  },
];

export const defaultAppNavigationThemeKey: AppNavigationThemeKey = 'deep_blue';

/** 两主题共用的选中行底色。 */
export const appNavigationSelectedRowColor = '#1164A3';
/** 两主题共用的提及 / 未读角标色。 */
export const appNavigationMentionBadgeColor = '#CD2553';

export function isAppNavigationThemeKey(value: unknown): value is AppNavigationThemeKey {
  return appNavigationThemes.some((theme) => theme.key === value);
}

export function resolveAppNavigationThemeKey(value: unknown): AppNavigationThemeKey {
  return isAppNavigationThemeKey(value) ? value : defaultAppNavigationThemeKey;
}

export function getAppNavigationTheme(key: AppNavigationThemeKey): AppNavigationThemeDefinition {
  return appNavigationThemes.find((theme) => theme.key === key) ?? appNavigationThemes[0];
}

export function getNextAppNavigationThemeKey(current: AppNavigationThemeKey): AppNavigationThemeKey {
  const currentIndex = appNavigationThemes.findIndex((theme) => theme.key === current);
  const nextIndex = (currentIndex + 1) % appNavigationThemes.length;
  return appNavigationThemes[nextIndex].key;
}

export type AppNavigationThemeCssVars = Record<'--nav-rail' | '--nav-side' | '--nav-me', string>;

export function getAppNavigationThemeCssVars(key: AppNavigationThemeKey): AppNavigationThemeCssVars {
  const theme = getAppNavigationTheme(key);

  return {
    '--nav-rail': theme.rail,
    '--nav-side': theme.side,
    '--nav-me': theme.me,
  };
}
