import { BookOpen, CircleHelp, Keyboard, LifeBuoy, X, type LucideIcon } from 'lucide-react';
import { useState } from 'react';

type SlackHelpResource = {
  description: string;
  icon: LucideIcon;
  id: 'guide' | 'contact' | 'shortcuts';
  label: string;
};

const slackHelpResources: SlackHelpResource[] = [
  {
    description: '查看频道、搜索、画布、Lists 和 AI 事件的工作区指南。',
    icon: BookOpen,
    id: 'guide',
    label: '查看 SignalHub 指南',
  },
  {
    description: '准备联系工作区管理员，请求权限、频道或连接器帮助。',
    icon: LifeBuoy,
    id: 'contact',
    label: '联系工作区管理员',
  },
  {
    description: '查看 Slack 式搜索、关闭弹层和最近位置快捷操作。',
    icon: Keyboard,
    id: 'shortcuts',
    label: '查看键盘快捷键',
  },
];

export function SlackHelpMenu({
  selectedChannelLabel,
  onClose,
}: {
  selectedChannelLabel: string;
  onClose: () => void;
}) {
  const [activeResource, setActiveResource] = useState<SlackHelpResource['id']>('guide');
  const [status, setStatus] = useState('帮助菜单已连接当前工作区上下文。');
  const handleResource = (resource: SlackHelpResource) => {
    setActiveResource(resource.id);

    if (resource.id === 'contact') {
      setStatus('已准备联系工作区管理员的请求。');
      return;
    }

    if (resource.id === 'shortcuts') {
      setStatus('已展开键盘快捷键。');
      return;
    }

    setStatus('已展开 SignalHub 指南。');
  };

  return (
    <section className="slack-help-menu" aria-label="Slack 式帮助菜单">
      <div className="slack-help-heading">
        <span className="slack-help-avatar">
          <CircleHelp size={16} aria-hidden="true" />
        </span>
        <div>
          <strong>帮助</strong>
          <small>{selectedChannelLabel}</small>
        </div>
        <button aria-label="关闭帮助菜单" onClick={onClose} type="button">
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="slack-help-status" role="status">
        <CircleHelp size={14} aria-hidden="true" />
        <span>{status}</span>
      </div>

      <div className="slack-help-resource-list">
        {slackHelpResources.map((resource) => {
          const Icon = resource.icon;

          return (
            <button
              aria-label={resource.label}
              aria-pressed={activeResource === resource.id}
              key={resource.id}
              onClick={() => handleResource(resource)}
              type="button"
            >
              <span>
                <Icon size={16} aria-hidden="true" />
              </span>
              <strong>{resource.label}</strong>
              <small>{resource.description}</small>
            </button>
          );
        })}
      </div>

      {activeResource === 'shortcuts' ? (
        <section className="slack-help-shortcuts" aria-label="键盘快捷键">
          <HelpShortcut label="打开搜索" value="/" />
          <HelpShortcut label="关闭弹层" value="Esc" />
          <HelpShortcut label="查看最近位置" value="Clock" />
        </section>
      ) : (
        <section className="slack-help-guide" aria-label="SignalHub 指南">
          <strong>{activeResource === 'contact' ? '管理员可协助处理' : '快速开始'}</strong>
          <ul>
            <li>频道内沉淀讨论、文档、Lists 和每日洞察。</li>
            <li>AI 事件负责可追溯的专家协作与审计来源。</li>
            <li>权限、连接器和外部扫描治理在设置中统一维护。</li>
          </ul>
        </section>
      )}
    </section>
  );
}

function HelpShortcut({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span>{label}</span>
      <kbd>{value}</kbd>
    </div>
  );
}
