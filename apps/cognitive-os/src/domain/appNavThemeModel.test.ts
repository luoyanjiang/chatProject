import { describe, expect, it } from 'vitest';
import {
  appNavigationThemes,
  defaultAppNavigationThemeKey,
  getAppNavigationTheme,
  getAppNavigationThemeCssVars,
  getNextAppNavigationThemeKey,
  isAppNavigationThemeKey,
  resolveAppNavigationThemeKey,
} from './appNavThemeModel';

describe('appNavThemeModel', () => {
  it('提供深蓝与茄紫两套导航配色，且色值符合设计定稿', () => {
    expect(appNavigationThemes.map((theme) => theme.key)).toEqual(['deep_blue', 'aubergine']);

    const deepBlue = getAppNavigationTheme('deep_blue');
    expect(deepBlue.label).toBe('SignalHub 深蓝');
    expect(deepBlue.rail).toBe('#0D2036');
    expect(deepBlue.side).toBe('#14304F');
    expect(deepBlue.me).toBe('#3B6BA5');

    const aubergine = getAppNavigationTheme('aubergine');
    expect(aubergine.label).toBe('Slack 经典茄紫');
    expect(aubergine.rail).toBe('#1A0D1E');
    expect(aubergine.side).toBe('#3F0F3F');
    expect(aubergine.me).toBe('#A73DAA');
  });

  it('默认使用深蓝主题，未知取值回退默认值', () => {
    expect(defaultAppNavigationThemeKey).toBe('deep_blue');
    expect(isAppNavigationThemeKey('deep_blue')).toBe(true);
    expect(isAppNavigationThemeKey('aubergine')).toBe(true);
    expect(isAppNavigationThemeKey('midnight')).toBe(false);
    expect(resolveAppNavigationThemeKey('aubergine')).toBe('aubergine');
    expect(resolveAppNavigationThemeKey('legacy-purple')).toBe('deep_blue');
    expect(resolveAppNavigationThemeKey(undefined)).toBe('deep_blue');
    expect(resolveAppNavigationThemeKey(42)).toBe('deep_blue');
  });

  it('配色切换在两套主题之间循环', () => {
    expect(getNextAppNavigationThemeKey('deep_blue')).toBe('aubergine');
    expect(getNextAppNavigationThemeKey('aubergine')).toBe('deep_blue');
  });

  it('输出 --nav-rail / --nav-side / --nav-me CSS 变量映射', () => {
    expect(getAppNavigationThemeCssVars('deep_blue')).toEqual({
      '--nav-rail': '#0D2036',
      '--nav-side': '#14304F',
      '--nav-me': '#3B6BA5',
    });
    expect(getAppNavigationThemeCssVars('aubergine')).toEqual({
      '--nav-rail': '#1A0D1E',
      '--nav-side': '#3F0F3F',
      '--nav-me': '#A73DAA',
    });
  });
});
