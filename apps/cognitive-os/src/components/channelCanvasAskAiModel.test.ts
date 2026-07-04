/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  isChannelCanvasAskAiEmptyBody,
  shouldOpenChannelCanvasAskAiOnSpace,
} from './channelCanvasAskAiModel';

const createEditor = (html: string) => {
  const editor = document.createElement('div');
  editor.innerHTML = html;
  document.body.appendChild(editor);
  return editor;
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('isChannelCanvasAskAiEmptyBody', () => {
  it('treats an empty editor as blank', () => {
    expect(isChannelCanvasAskAiEmptyBody(createEditor(''))).toBe(true);
  });

  it('treats whitespace-only text as blank', () => {
    expect(isChannelCanvasAskAiEmptyBody(createEditor('  \n '))).toBe(true);
  });

  it('ignores stray line breaks left behind by editing', () => {
    expect(isChannelCanvasAskAiEmptyBody(createEditor('<br>'))).toBe(true);
    expect(isChannelCanvasAskAiEmptyBody(createEditor('<br><br>'))).toBe(true);
  });

  it('is not blank once any text exists', () => {
    expect(isChannelCanvasAskAiEmptyBody(createEditor('先写结论'))).toBe(false);
    expect(isChannelCanvasAskAiEmptyBody(createEditor('<strong>加粗</strong>'))).toBe(false);
  });

  it('is not blank when non-br elements exist even without text', () => {
    expect(isChannelCanvasAskAiEmptyBody(createEditor('<ul><li></li></ul>'))).toBe(false);
    expect(isChannelCanvasAskAiEmptyBody(createEditor('<img alt="" src="about:blank">'))).toBe(false);
  });
});

describe('shouldOpenChannelCanvasAskAiOnSpace', () => {
  const baseInput = () => ({
    block: { kind: 'note' as const },
    editor: createEditor(''),
    isComposing: false,
    isSlashMenuOpen: false,
  });

  it('opens on an empty note body', () => {
    expect(shouldOpenChannelCanvasAskAiOnSpace(baseInput())).toBe(true);
  });

  it('does not open for non-note blocks', () => {
    expect(
      shouldOpenChannelCanvasAskAiOnSpace({ ...baseInput(), block: { kind: 'evidence' as const } }),
    ).toBe(false);
  });

  it('does not open once the body has content', () => {
    expect(shouldOpenChannelCanvasAskAiOnSpace({ ...baseInput(), editor: createEditor('/') })).toBe(false);
  });

  it('does not open while IME composition is active', () => {
    expect(shouldOpenChannelCanvasAskAiOnSpace({ ...baseInput(), isComposing: true })).toBe(false);
  });

  it('does not open while the slash menu owns the keyboard', () => {
    expect(shouldOpenChannelCanvasAskAiOnSpace({ ...baseInput(), isSlashMenuOpen: true })).toBe(false);
  });
});
