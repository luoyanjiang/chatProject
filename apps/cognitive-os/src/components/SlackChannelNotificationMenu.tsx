import { AtSign, Bell, BellOff, Clock3, X, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { ChannelNotificationLevel } from '../domain/workspaceNavigation';

type ChannelNotificationPreference = {
  description: string;
  icon: LucideIcon;
  id: ChannelNotificationLevel;
  label: string;
  status: string;
};

const channelNotificationPreferences: ChannelNotificationPreference[] = [
  {
    description: '所有新消息、新信号、审批和 AI 介入都会进入提醒队列。',
    icon: Bell,
    id: 'all',
    label: '所有新消息',
    status: '已将频道通知设置为所有新消息。',
  },
  {
    description: '只提醒 @提及、关键词命中、审批和直接分配给你的事项。',
    icon: AtSign,
    id: 'mentions',
    label: '仅提及和关键词',
    status: '已将频道通知设置为仅提及和关键词。',
  },
  {
    description: '把低优先级变化合并进每日摘要，减少实时打扰。',
    icon: Clock3,
    id: 'digest',
    label: '每日摘要',
    status: '已将频道通知设置为每日摘要。',
  },
  {
    description: '静音常规消息，只保留收件箱中的重要事项入口。',
    icon: BellOff,
    id: 'mute',
    label: '静音此频道',
    status: '已静音此频道；你仍可在收件箱查看重要事项。',
  },
];

export function SlackChannelNotificationMenu({
  activePreferenceId: activePreferenceIdFromProps = 'all',
  channelDisplayName,
  onClose,
  onPreferenceChange,
}: {
  activePreferenceId?: ChannelNotificationLevel;
  channelDisplayName: string;
  onClose: () => void;
  onPreferenceChange?: (notificationLevel: ChannelNotificationLevel) => Promise<string | undefined> | string | undefined;
}) {
  const [activePreferenceId, setActivePreferenceId] = useState<ChannelNotificationLevel>(activePreferenceIdFromProps);
  const [status, setStatus] = useState('频道通知菜单已打开。');

  const handlePreferenceSelect = async (preference: ChannelNotificationPreference) => {
    setActivePreferenceId(preference.id);

    if (!onPreferenceChange) {
      setStatus(preference.status);
      return;
    }

    setStatus('正在保存频道通知偏好...');
    const error = await onPreferenceChange(preference.id);
    setStatus(error ?? `已保存频道通知偏好：${preference.label}。`);
  };

  return (
    <section className="channel-notification-menu" aria-label="Slack 式频道通知菜单">
      <div className="channel-notification-menu-heading">
        <span className="channel-notification-menu-icon">
          <Bell size={16} aria-hidden="true" />
        </span>
        <div>
          <strong>频道通知</strong>
          <small>{`# ${channelDisplayName}`}</small>
        </div>
        <button aria-label="关闭频道通知菜单" onClick={onClose} type="button">
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="channel-notification-menu-copy">
        为此频道开启通知后，SignalHub 会优先提醒新信号、审批和 AI 介入。
      </div>

      <div className="channel-notification-preference-list">
        {channelNotificationPreferences.map((preference) => {
          const Icon = preference.icon;

          return (
            <button
              aria-label={preference.label}
              aria-pressed={activePreferenceId === preference.id}
              key={preference.id}
              onClick={() => handlePreferenceSelect(preference)}
              type="button"
            >
              <span>
                <Icon size={16} aria-hidden="true" />
              </span>
              <strong>{preference.label}</strong>
              <small>{preference.description}</small>
            </button>
          );
        })}
      </div>

      <p className="channel-notification-menu-status" role="status">
        {status}
      </p>
    </section>
  );
}
