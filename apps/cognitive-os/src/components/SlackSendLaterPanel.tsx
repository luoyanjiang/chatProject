import { CalendarClock, Clock, Send, X } from 'lucide-react';
import { useMemo, useState } from 'react';

export type SlackSendLaterPresetId = 'tomorrow' | 'monday' | 'custom';

export type SlackScheduledComposerDraft = {
  attachmentCount: number;
  content: string;
  id: string;
  scheduledDate: string;
  scheduledForLabel: string;
  scheduledTime: string;
};

export type SlackSendLaterScheduleRequest = {
  scheduledDate: string;
  scheduledForLabel: string;
  scheduledTime: string;
};

const sendLaterPresets: Array<{
  description: string;
  id: SlackSendLaterPresetId;
  label: string;
  time: string;
}> = [
  {
    description: '下一个工作日开始前提醒团队',
    id: 'tomorrow',
    label: '明天 09:00',
    time: '09:00',
  },
  {
    description: '适合周会或周计划前发送',
    id: 'monday',
    label: '下周一 09:00',
    time: '09:00',
  },
  {
    description: '保留当前日期和时间输入',
    id: 'custom',
    label: '自定义时间',
    time: '09:00',
  },
];

function toDateInputValue(date: Date) {
  return date.toISOString().slice(0, 10);
}

function getDefaultSendLaterDate() {
  return toDateInputValue(new Date(Date.now() + 24 * 60 * 60 * 1000));
}

function getNextMondayDate() {
  const date = new Date(Date.now());
  const day = date.getUTCDay();
  const daysUntilMonday = day === 1 ? 7 : (8 - day) % 7 || 7;
  date.setUTCDate(date.getUTCDate() + daysUntilMonday);
  return toDateInputValue(date);
}

export function SlackSendLaterPanel({
  canSchedule,
  onClose,
  onSchedule,
}: {
  canSchedule: boolean;
  onClose: () => void;
  onSchedule: (request: SlackSendLaterScheduleRequest) => void;
}) {
  const defaultDate = useMemo(() => getDefaultSendLaterDate(), []);
  const nextMondayDate = useMemo(() => getNextMondayDate(), []);
  const [selectedPresetId, setSelectedPresetId] = useState<SlackSendLaterPresetId>('tomorrow');
  const [scheduledDate, setScheduledDate] = useState(defaultDate);
  const [scheduledTime, setScheduledTime] = useState('09:00');
  const [customLabel, setCustomLabel] = useState('明天 09:00');

  const handlePresetSelect = (presetId: SlackSendLaterPresetId) => {
    const preset = sendLaterPresets.find((candidate) => candidate.id === presetId) ?? sendLaterPresets[0];
    setSelectedPresetId(preset.id);
    setScheduledTime(preset.time);

    if (preset.id === 'tomorrow') {
      setScheduledDate(defaultDate);
      setCustomLabel(preset.label);
      return;
    }

    if (preset.id === 'monday') {
      setScheduledDate(nextMondayDate);
      setCustomLabel(preset.label);
      return;
    }

    setCustomLabel(`${scheduledDate} ${scheduledTime}`);
  };

  const handleSchedule = () => {
    onSchedule({
      scheduledDate,
      scheduledForLabel: selectedPresetId === 'custom' ? `${scheduledDate} ${scheduledTime}` : customLabel,
      scheduledTime,
    });
  };

  return (
    <section className="composer-slack-tool-panel compact slack-send-later-panel" aria-label="Slack 式稍后发送">
      <div className="composer-slack-tool-heading slack-send-later-heading">
        <div>
          <h3>稍后发送</h3>
          <span>先在本地安排草稿，不写入频道消息流。</span>
        </div>
        <button aria-label="关闭稍后发送" onClick={onClose} type="button">
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      <div className="slack-send-later-presets" aria-label="稍后发送快捷时间">
        {sendLaterPresets.map((preset) => (
          <button
            aria-label={preset.label}
            aria-pressed={selectedPresetId === preset.id}
            className={selectedPresetId === preset.id ? 'active' : undefined}
            key={preset.id}
            onClick={() => handlePresetSelect(preset.id)}
            type="button"
          >
            {preset.id === 'custom' ? <CalendarClock size={15} aria-hidden="true" /> : <Clock size={15} aria-hidden="true" />}
            <span>
              <strong>{preset.label}</strong>
              <small>{preset.description}</small>
            </span>
          </button>
        ))}
      </div>

      <div className="slack-send-later-fields">
        <label>
          <span>日期</span>
          <input
            aria-label="稍后发送日期"
            onChange={(event) => {
              setScheduledDate(event.target.value);
              setSelectedPresetId('custom');
              setCustomLabel(`${event.target.value} ${scheduledTime}`);
            }}
            type="date"
            value={scheduledDate}
          />
        </label>
        <label>
          <span>时间</span>
          <input
            aria-label="稍后发送时间"
            onChange={(event) => {
              setScheduledTime(event.target.value);
              setSelectedPresetId('custom');
              setCustomLabel(`${scheduledDate} ${event.target.value}`);
            }}
            type="time"
            value={scheduledTime}
          />
        </label>
      </div>

      <div className="slack-send-later-actions">
        <button className="ghost-action compact-action" onClick={onClose} type="button">
          取消
        </button>
        <button className="primary-action compact" disabled={!canSchedule} onClick={handleSchedule} type="button">
          <Send size={14} aria-hidden="true" />
          安排发送
        </button>
      </div>
    </section>
  );
}
