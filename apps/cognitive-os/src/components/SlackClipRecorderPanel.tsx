import { Camera, Mic, MonitorUp, Settings, Sparkles, Upload, Video, Volume2, X } from 'lucide-react';
import { useState } from 'react';

export type SlackClipKind = 'video' | 'audio';
export type SlackClipVideoMode = 'camera-screen' | 'camera' | 'screen';
export type SlackClipScreenSourceId = 'tab' | 'window' | 'screen';

export type SlackClipScreenSource = {
  description: string;
  id: SlackClipScreenSourceId;
  label: string;
};

const videoModes: Array<{
  description: string;
  id: SlackClipVideoMode;
  label: string;
}> = [
  {
    description: '摄像头浮层叠加屏幕内容',
    id: 'camera-screen',
    label: '相机 + 屏幕',
  },
  {
    description: '只录制头像视频和说明',
    id: 'camera',
    label: '仅相机',
  },
  {
    description: '只录制共享内容和旁白',
    id: 'screen',
    label: '仅屏幕',
  },
];

const getVideoModeLabel = (mode: SlackClipVideoMode) =>
  videoModes.find((candidate) => candidate.id === mode)?.label ?? '相机 + 屏幕';

export function SlackClipRecorderPanel({
  kind,
  onClose,
  onInsert,
  screenSources,
}: {
  kind: SlackClipKind;
  onClose: () => void;
  onInsert: (draftToken: string) => void;
  screenSources: ReadonlyArray<SlackClipScreenSource>;
}) {
  const [selectedVideoMode, setSelectedVideoMode] = useState<SlackClipVideoMode>('camera-screen');
  const [isScreenPickerOpen, setIsScreenPickerOpen] = useState(false);
  const [pendingScreenSourceId, setPendingScreenSourceId] = useState<SlackClipScreenSourceId>(
    screenSources[0]?.id ?? 'tab',
  );
  const [selectedScreenSourceId, setSelectedScreenSourceId] = useState<SlackClipScreenSourceId | undefined>();
  const [statusText, setStatusText] = useState(
    kind === 'video' ? '本地视频预检已就绪，真实媒体授权保留给后续服务。' : '麦克风预检已就绪，真实音频流不会在此处启动。',
  );

  const selectedScreenSource = screenSources.find((source) => source.id === selectedScreenSourceId);
  const pendingScreenSource = screenSources.find((source) => source.id === pendingScreenSourceId) ?? screenSources[0];
  const selectedVideoModeLabel = getVideoModeLabel(selectedVideoMode);

  const handleConfirmScreenSource = () => {
    if (!pendingScreenSource) {
      return;
    }

    setSelectedScreenSourceId(pendingScreenSource.id);
    setIsScreenPickerOpen(false);
    setStatusText(`已选择共享来源：${pendingScreenSource.label}`);
  };

  const handleInsert = () => {
    if (kind === 'audio') {
      onInsert('[音频片段草稿：麦克风预检]');
      return;
    }

    onInsert(
      `[视频片段草稿：${selectedVideoModeLabel}${
        selectedScreenSource ? ` / ${selectedScreenSource.label}` : ''
      }]`,
    );
  };

  return (
    <div className="slack-clip-recorder-modal-backdrop">
      <section
        aria-label="Slack 式片段录制器"
        aria-modal="true"
        className="composer-slack-tool-panel wide slack-clip-recorder slack-clip-recorder-modal"
        role="dialog"
      >
      <div className="composer-slack-tool-heading slack-clip-recorder-heading">
        <div>
          <h3>{kind === 'video' ? '录制视频片段' : '录制音频片段'}</h3>
          <span>先以安全本地预览复刻 Slack 录制流程，再把草稿 token 写回频道输入框。</span>
        </div>
        <button aria-label="关闭片段面板" onClick={onClose} type="button">
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      {kind === 'video' ? (
        <>
          <div className="slack-clip-learn-row">
            <button className="ghost-action compact-action" type="button">
              看看它们的工作原理
            </button>
            <span>录制前可选择摄像头、屏幕来源和安全上传意图。</span>
          </div>

          <div className="slack-clip-mode-grid" aria-label="视频片段模式">
            {videoModes.map((mode) => (
              <button
                aria-label={mode.label}
                aria-pressed={selectedVideoMode === mode.id}
                className={selectedVideoMode === mode.id ? 'active' : undefined}
                key={mode.id}
                onClick={() => {
                  setSelectedVideoMode(mode.id);
                  setStatusText(`已切换到${mode.label}预检。`);
                }}
                type="button"
              >
                {mode.id === 'camera-screen' ? <Video size={16} aria-hidden="true" /> : null}
                {mode.id === 'camera' ? <Camera size={16} aria-hidden="true" /> : null}
                {mode.id === 'screen' ? <MonitorUp size={16} aria-hidden="true" /> : null}
                <strong>{mode.label}</strong>
                <small>{mode.description}</small>
              </button>
            ))}
          </div>

          <div className="slack-clip-stage">
            <div className="slack-clip-stage-preview">
              <span>
                {selectedVideoMode === 'screen' ? <MonitorUp size={26} aria-hidden="true" /> : <Video size={26} aria-hidden="true" />}
              </span>
              <div>
                <strong>{selectedVideoModeLabel}预检</strong>
                <small>{selectedScreenSource ? `共享来源已锁定：${selectedScreenSource.label}` : '等待选择共享来源或直接插入本地草稿'}</small>
              </div>
            </div>
            <div className="slack-clip-status" role="status">
              {statusText}
            </div>
          </div>

          <div className="slack-clip-controls" aria-label="视频片段设备控制">
            <button type="button">
              <Video size={14} aria-hidden="true" />
              关闭摄像头
            </button>
            <button type="button">
              <Mic size={14} aria-hidden="true" />
              静音
            </button>
            <button type="button">
              <Sparkles size={14} aria-hidden="true" />
              效果
            </button>
            <button type="button">
              <Settings size={14} aria-hidden="true" />
              设置
            </button>
          </div>

          {isScreenPickerOpen && (
            <section className="slack-clip-screen-picker" aria-label="Clip 屏幕共享选择">
              <div>
                <strong>选择要与“app.slack.com”分享的内容</strong>
                <small>这里只记录用户确认的来源，不调用浏览器共享 API。</small>
              </div>
              <div className="slack-clip-screen-options">
                {screenSources.map((source) => (
                  <button
                    aria-label={source.label}
                    aria-pressed={pendingScreenSourceId === source.id}
                    className={pendingScreenSourceId === source.id ? 'active' : undefined}
                    key={source.id}
                    onClick={() => setPendingScreenSourceId(source.id)}
                    type="button"
                  >
                    <MonitorUp size={15} aria-hidden="true" />
                    <strong>{source.label}</strong>
                    <small>{source.description}</small>
                  </button>
                ))}
              </div>
              <div className="slack-clip-screen-actions">
                <button className="ghost-action compact-action" onClick={() => setIsScreenPickerOpen(false)} type="button">
                  取消
                </button>
                <button className="primary-action compact" onClick={handleConfirmScreenSource} type="button">
                  确认共享来源
                </button>
              </div>
            </section>
          )}

          <div className="slack-clip-footer">
            <button
              className="ghost-action compact-action"
              onClick={() => setStatusText('已记录上传视频意图，等待后续媒体服务接入。')}
              type="button"
            >
              <Upload size={14} aria-hidden="true" />
              上传视频
            </button>
            <button
              className="ghost-action compact-action"
              onClick={() => {
                setIsScreenPickerOpen(true);
                setStatusText('正在选择本地共享来源。');
              }}
              type="button"
            >
              <MonitorUp size={14} aria-hidden="true" />
              共享屏幕
            </button>
            <button className="ghost-action compact-action" onClick={onClose} type="button">
              丢弃
            </button>
            <button className="primary-action compact" onClick={handleInsert} type="button">
              录制
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="slack-clip-audio-stage">
            <span>
              <Mic size={22} aria-hidden="true" />
            </span>
            <div>
              <strong>麦克风预检</strong>
              <small>只生成音频片段草稿，不启动真实录音权限。</small>
            </div>
            <div className="slack-clip-meter" aria-label="麦克风预检音量">
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
          </div>
          <div className="slack-clip-controls" aria-label="音频片段设备控制">
            <button type="button">
              <Volume2 size={14} aria-hidden="true" />
              输入音量
            </button>
            <button type="button">
              <Mic size={14} aria-hidden="true" />
              静音
            </button>
            <button type="button">
              <Settings size={14} aria-hidden="true" />
              设置
            </button>
          </div>
          <div className="slack-clip-status" role="status">
            {statusText}
          </div>
          <div className="slack-clip-footer">
            <button className="ghost-action compact-action" onClick={onClose} type="button">
              丢弃
            </button>
            <button className="primary-action compact" onClick={handleInsert} type="button">
              插入片段
            </button>
          </div>
        </>
      )}
      </section>
    </div>
  );
}
