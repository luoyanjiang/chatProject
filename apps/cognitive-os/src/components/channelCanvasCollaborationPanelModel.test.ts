// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';

import {
  buildChannelCanvasCollaborationPanelBadges,
  channelCanvasCollaborationTabLabels,
  initialChannelCanvasCollaborationPanelState,
  reduceChannelCanvasCollaborationPanel,
  shouldCloseChannelCanvasCollaborationPanelOnEscape,
  type ChannelCanvasCollaborationPanelState,
} from './channelCanvasCollaborationPanelModel';

describe('channelCanvasCollaborationPanelModel', () => {
  it('starts closed so the document canvas keeps the full width by default', () => {
    expect(initialChannelCanvasCollaborationPanelState.activeTab).toBeNull();
  });

  it('opens a tab, switches between tabs, and keeps state identity for repeats', () => {
    const opened = reduceChannelCanvasCollaborationPanel(initialChannelCanvasCollaborationPanelState, {
      tab: 'comments',
      type: 'openTab',
    });
    expect(opened.activeTab).toBe('comments');

    const reopened = reduceChannelCanvasCollaborationPanel(opened, { tab: 'comments', type: 'openTab' });
    expect(reopened).toBe(opened);

    const switched = reduceChannelCanvasCollaborationPanel(opened, { tab: 'versions', type: 'openTab' });
    expect(switched.activeTab).toBe('versions');
  });

  it('toggles the same tab closed and toggles a different tab into exclusive focus', () => {
    const opened = reduceChannelCanvasCollaborationPanel(initialChannelCanvasCollaborationPanelState, {
      tab: 'evidence',
      type: 'toggleTab',
    });
    expect(opened.activeTab).toBe('evidence');

    const switched = reduceChannelCanvasCollaborationPanel(opened, { tab: 'agent', type: 'toggleTab' });
    expect(switched.activeTab).toBe('agent');

    const closed = reduceChannelCanvasCollaborationPanel(switched, { tab: 'agent', type: 'toggleTab' });
    expect(closed.activeTab).toBeNull();
  });

  it('closes from any tab and keeps identity when already closed', () => {
    const opened: ChannelCanvasCollaborationPanelState = { activeTab: 'versions' };
    const closed = reduceChannelCanvasCollaborationPanel(opened, { type: 'close' });
    expect(closed.activeTab).toBeNull();
    expect(reduceChannelCanvasCollaborationPanel(closed, { type: 'close' })).toBe(closed);
  });

  it('labels the four collaboration tabs in Chinese-first copy', () => {
    expect(channelCanvasCollaborationTabLabels).toEqual({
      agent: 'Agent',
      comments: '评论',
      evidence: '证据',
      versions: '版本',
    });
  });

  it('derives the open-comment, unique-source and version counts for entry badges', () => {
    const badges = buildChannelCanvasCollaborationPanelBadges({
      comments: [{ status: 'open' }, { status: 'resolved' }, { status: 'open' }],
      sourceRefs: ['channel:channel-sales', 'message:msg-1', ' message:msg-1 ', '', 'idea:idea-9'],
      versionCount: 2,
    });

    expect(badges).toEqual({ comments: 2, evidence: 3, versions: 2 });
  });

  it('reports zero badges for an empty document', () => {
    expect(
      buildChannelCanvasCollaborationPanelBadges({ comments: [], sourceRefs: [], versionCount: 0 }),
    ).toEqual({ comments: 0, evidence: 0, versions: 0 });
  });

  it('only allows Escape to close when focus is outside editable surfaces', () => {
    expect(shouldCloseChannelCanvasCollaborationPanelOnEscape(null)).toBe(true);

    const button = document.createElement('button');
    expect(shouldCloseChannelCanvasCollaborationPanelOnEscape(button)).toBe(true);

    const input = document.createElement('input');
    expect(shouldCloseChannelCanvasCollaborationPanelOnEscape(input)).toBe(false);

    const textarea = document.createElement('textarea');
    expect(shouldCloseChannelCanvasCollaborationPanelOnEscape(textarea)).toBe(false);

    const select = document.createElement('select');
    expect(shouldCloseChannelCanvasCollaborationPanelOnEscape(select)).toBe(false);

    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    document.body.appendChild(editable);
    expect(shouldCloseChannelCanvasCollaborationPanelOnEscape(editable)).toBe(false);
    editable.remove();
  });
});
