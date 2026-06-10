import { Code2, FileText, FileUp, PenLine, Workflow, X, type LucideIcon } from 'lucide-react';
import { useState } from 'react';

export type SlackComposerAddMenuAction = 'canvas' | 'workflow' | 'snippet' | 'shared-post';

const addMenuOptions: Array<{
  action?: SlackComposerAddMenuAction;
  description: string;
  icon: LucideIcon;
  label: string;
}> = [
  {
    description: '沿用 SignalHub 的附件草稿和文件目录能力',
    icon: FileUp,
    label: '上传文件',
  },
  {
    action: 'shared-post',
    description: '附加标题和链接，发送为频道共享帖子',
    icon: FileText,
    label: '分享帖子',
  },
  {
    action: 'canvas',
    description: '在当前频道草稿里创建一个画板入口',
    icon: PenLine,
    label: '创建画板',
  },
  {
    action: 'workflow',
    description: '插入现有工作流程命令，继续走治理与模板能力',
    icon: Workflow,
    label: '开始工作流程',
  },
  {
    action: 'snippet',
    description: '插入可编辑代码块，保留在消息草稿中',
    icon: Code2,
    label: '添加代码片段',
  },
];

export function SlackComposerAddMenuPanel({
  onClose,
  onSelect,
}: {
  onClose: () => void;
  onSelect: (action: SlackComposerAddMenuAction) => void;
}) {
  const [statusText, setStatusText] = useState('选择要添加到当前消息草稿的内容。');

  return (
    <section className="composer-slack-tool-panel compact slack-composer-add-menu" aria-label="Slack 式添加内容">
      <div className="composer-slack-tool-heading slack-composer-add-heading">
        <div>
          <h3>添加内容</h3>
          <span>复刻 Slack 的 + 菜单，但继续写入 SignalHub 现有草稿、画板和工作流能力。</span>
        </div>
        <button aria-label="关闭添加内容" onClick={onClose} type="button">
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      <div className="slack-composer-add-options">
        {addMenuOptions.map((option) => {
          const Icon = option.icon;

          return (
            <button
              aria-label={option.label}
              key={option.label}
              onClick={() => {
                if (!option.action) {
                  setStatusText('请选择下方“添加附件”控件上传文件，文件仍会进入当前消息草稿。');
                  return;
                }

                onSelect(option.action);
              }}
              type="button"
            >
              <span>
                <Icon size={16} aria-hidden="true" />
              </span>
              <strong>{option.label}</strong>
              <small>{option.description}</small>
            </button>
          );
        })}
      </div>

      <p className="slack-composer-add-status" role="status">
        {statusText}
      </p>
    </section>
  );
}
