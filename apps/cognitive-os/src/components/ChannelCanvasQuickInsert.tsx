import {
  type ClipboardEvent,
  type KeyboardEvent,
  type Ref,
} from 'react';
import { GripVertical } from 'lucide-react';
import type { ChannelCanvasRoleAgentKey } from './channelWorkArtifactModel';
import type { ChannelCanvasSlashCommandOption } from './channelCanvasBlockModel';
import { ChannelCanvasSlashCommandMenu } from './ChannelCanvasSlashCommandMenu';

export function ChannelCanvasQuickInsert({
  ariaLabel,
  className,
  inputRef,
  isAgentRoleMenuOpen,
  isMenuOpen,
  onBackToBlockTypes,
  onChangeValue,
  onFocus,
  onInviteAgent,
  onKeyDown,
  onPaste,
  onSelectOption,
  options,
  value,
}: {
  ariaLabel: string;
  className?: string;
  inputRef?: Ref<HTMLInputElement>;
  isAgentRoleMenuOpen: boolean;
  isMenuOpen: boolean;
  onBackToBlockTypes: () => void;
  onChangeValue: (value: string) => void;
  onFocus: () => void;
  onInviteAgent: (roleKey: ChannelCanvasRoleAgentKey) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLInputElement>) => void;
  onSelectOption: (option: ChannelCanvasSlashCommandOption) => void;
  options: ChannelCanvasSlashCommandOption[];
  value: string;
}) {
  const rootClassName = className ? `slack-canvas-slash-command ${className}` : 'slack-canvas-slash-command';

  return (
    <div className={rootClassName}>
      <div className={value ? 'slack-canvas-quick-insert active' : 'slack-canvas-quick-insert'}>
        <GripVertical size={15} aria-hidden="true" />
        <input
          aria-label={ariaLabel}
          onChange={(event) => onChangeValue(event.target.value)}
          onFocus={onFocus}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          placeholder="键入 / 以插入..."
          ref={inputRef}
          value={value}
        />
      </div>
      {isMenuOpen ? (
        <ChannelCanvasSlashCommandMenu
          isAgentRoleMenuOpen={isAgentRoleMenuOpen}
          onBackToBlockTypes={onBackToBlockTypes}
          onInviteAgent={onInviteAgent}
          onSelectOption={onSelectOption}
          options={options}
        />
      ) : null}
    </div>
  );
}
