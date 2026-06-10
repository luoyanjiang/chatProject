import { describe, expect, it } from 'vitest';

const readAppCss = async () => {
  const fsSpecifier = 'node:fs';
  const { readFileSync } = (await import(fsSpecifier)) as {
    readFileSync: (path: URL, encoding: string) => string;
  };

  return readFileSync(new URL('./App.css', import.meta.url), 'utf8');
};

const extractCssRule = (css: string, selector: string) => {
  const selectorIndex = css.indexOf(selector);
  if (selectorIndex < 0) {
    return '';
  }

  const ruleStart = css.indexOf('{', selectorIndex);
  const ruleEnd = css.indexOf('}', ruleStart);
  if (ruleStart < 0 || ruleEnd < 0) {
    return '';
  }

  return css.slice(ruleStart + 1, ruleEnd);
};

describe('App Slack workflow visual contract', () => {
  it('keeps the Workflow Builder navigation on the light workspace surface', async () => {
    const appCss = await readAppCss();
    const sidebarRule = extractCssRule(appCss, '.slack-workflow-builder-sidebar');
    const sidebarButtonRule = extractCssRule(appCss, '.slack-workflow-builder-sidebar button');
    const activeButtonRule = extractCssRule(
      appCss,
      '.slack-workflow-builder-sidebar button.active',
    );

    expect(sidebarRule).toContain('background: #f8fafc');
    expect(sidebarRule).not.toContain('background: #1d1c1d');
    expect(sidebarButtonRule).toContain('color: var(--text)');
    expect(activeButtonRule).not.toContain('color: #1d1c1d');
  });
});
