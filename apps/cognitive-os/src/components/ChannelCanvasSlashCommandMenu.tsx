import {
  channelCanvasRoleAgentKeys,
  channelCanvasRoleAgentProfiles,
  type ChannelCanvasRoleAgentKey,
} from './channelWorkArtifactModel';
import type { ChannelCanvasSlashCommandOption } from './channelCanvasBlockModel';

const getSlashCommandOptionIconLabel = (option: ChannelCanvasSlashCommandOption) =>
  option.iconLabel ??
  (option.label === '文本'
    ? 'T'
    : option.label === '标题 1'
      ? 'H1'
      : option.label === '待办事项'
        ? '☐'
        : option.label === '图片'
          ? '图'
          : option.label === '附件'
            ? '附'
            : option.label === 'List'
              ? 'L'
              : '表');

const getMenuItemHighlightProps = (highlightedIndex: number | undefined, itemIndex: number) =>
  highlightedIndex === itemIndex ? ({ className: 'highlighted', 'data-highlighted': 'true' } as const) : {};

export function ChannelCanvasSlashCommandMenu({
  ariaLabel,
  highlightedIndex,
  isAgentRoleMenuOpen,
  onBackToBlockTypes,
  onInviteAgent,
  onSelectOption,
  options,
}: {
  ariaLabel?: string;
  highlightedIndex?: number;
  isAgentRoleMenuOpen: boolean;
  onBackToBlockTypes: () => void;
  onInviteAgent: (roleKey: ChannelCanvasRoleAgentKey) => void;
  onSelectOption: (option: ChannelCanvasSlashCommandOption) => void;
  options: ChannelCanvasSlashCommandOption[];
}) {
  return (
    <div
      className="slack-canvas-slash-menu"
      role="menu"
      aria-label={ariaLabel ?? (isAgentRoleMenuOpen ? '选择文档 Agent' : '文档块类型菜单')}
    >
      {isAgentRoleMenuOpen ? (
        <>
          <button
            aria-label="返回块类型"
            onClick={onBackToBlockTypes}
            role="menuitem"
            type="button"
            {...getMenuItemHighlightProps(highlightedIndex, 0)}
          >
            <span className="slack-canvas-slash-menu-icon" aria-hidden="true">←</span>
            <span>返回块类型</span>
            <small aria-hidden="true">回到插入菜单</small>
          </button>
          {channelCanvasRoleAgentKeys.map((roleKey, roleIndex) => {
            const profile = channelCanvasRoleAgentProfiles[roleKey];
            return (
              <button
                aria-label={profile.label}
                key={roleKey}
                onClick={() => onInviteAgent(roleKey)}
                role="menuitem"
                type="button"
                {...getMenuItemHighlightProps(highlightedIndex, roleIndex + 1)}
              >
                <span className="slack-canvas-slash-menu-icon" aria-hidden="true">AI</span>
                <span>{profile.label}</span>
                <small aria-hidden="true">{profile.focus}</small>
              </button>
            );
          })}
        </>
      ) : options.length === 0 ? (
        <p className="slack-canvas-slash-menu-empty">无匹配</p>
      ) : (
        options.map((option, optionIndex) => (
          <button
            aria-label={option.label}
            key={option.label}
            onClick={() => onSelectOption(option)}
            role="menuitem"
            type="button"
            {...getMenuItemHighlightProps(highlightedIndex, optionIndex)}
          >
            <span className="slack-canvas-slash-menu-icon" aria-hidden="true">
              {getSlashCommandOptionIconLabel(option)}
            </span>
            <span>{option.label}</span>
            <small aria-hidden="true">{option.hint}</small>
          </button>
        ))
      )}
    </div>
  );
}
