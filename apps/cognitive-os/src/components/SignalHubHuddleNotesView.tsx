import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Headphones,
  Lightbulb,
  ListPlus,
  MessageSquareText,
  Mic2,
  MonitorUp,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import {
  buildHuddleFollowUpDraftFromNote,
  type HuddleFollowUpDraft,
} from '../domain/channelHuddleNotes';
import type { ChannelHuddleNote } from '../domain/types';

const huddleScreenSources = [
  {
    description: '共享当前频道的讨论、画板和 List。',
    id: 'channel',
    label: '当前频道',
  },
  {
    description: '共享正在编辑的文档或业务材料。',
    id: 'document',
    label: '当前文档',
  },
  {
    description: '共享桌面上的完整工作流程。',
    id: 'screen',
    label: '整个屏幕',
  },
];

type HuddleNoteDetailTab = 'follow_up' | 'decisions' | 'sources';

function HuddleNoteList({ items, title }: { items: string[]; title: string }) {
  if (items.length === 0) {
    return null;
  }

  return (
    <div className="huddle-note-list">
      <span>{title}</span>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export function SignalHubHuddleNotesView({
  activeListCount,
  channelName = '当前频道',
  notes,
  onCreateNote,
  onGenerateListItems,
  onGenerateOpportunityDraft,
  onInsertFollowUpDraftToComposer,
  participantNames = [],
}: {
  activeListCount: number;
  channelName?: string;
  notes: ChannelHuddleNote[];
  onCreateNote: () => string | undefined;
  onGenerateListItems: (noteId: string) => void;
  onGenerateOpportunityDraft: (noteId: string) => void;
  onInsertFollowUpDraftToComposer?: (request: {
    channelId: string;
    draft: HuddleFollowUpDraft;
    noteId: string;
  }) => void;
  participantNames?: string[];
}) {
  const [isLauncherOpen, setIsLauncherOpen] = useState(false);
  const [huddleQuery, setHuddleQuery] = useState('');
  const [selectedTargetNames, setSelectedTargetNames] = useState<string[]>([]);
  const [selectedScreenSourceId, setSelectedScreenSourceId] = useState(huddleScreenSources[0].id);
  const [launchStatus, setLaunchStatus] = useState('');
  const [selectedNoteTabs, setSelectedNoteTabs] = useState<Record<string, HuddleNoteDetailTab>>({});
  const [followUpDraftsByNoteId, setFollowUpDraftsByNoteId] = useState<Record<string, HuddleFollowUpDraft>>({});
  const huddleTargets = useMemo(
    () =>
      [
        channelName,
        ...participantNames,
      ].filter((target, index, all) => target.trim() && all.indexOf(target) === index),
    [channelName, participantNames],
  );
  const visibleHuddleTargets = huddleTargets.filter((target) =>
    target.toLowerCase().includes(huddleQuery.trim().toLowerCase()),
  );
  const toggleHuddleTarget = (target: string) => {
    setSelectedTargetNames((current) =>
      current.includes(target) ? current.filter((candidate) => candidate !== target) : [...current, target],
    );
  };
  const handleLaunchHuddle = () => {
    const noteId = onCreateNote();
    setLaunchStatus(noteId ? `Huddle 已启动，会议记录 ${noteId} 已生成。` : 'Huddle 已启动，等待会议记录生成。');
    setIsLauncherOpen(false);
  };
  const selectNoteTab = (noteId: string, tab: HuddleNoteDetailTab) => {
    setSelectedNoteTabs((current) => ({
      ...current,
      [noteId]: tab,
    }));
  };
  const generateFollowUpDraft = (note: ChannelHuddleNote) => {
    setFollowUpDraftsByNoteId((current) => ({
      ...current,
      [note.id]: buildHuddleFollowUpDraftFromNote(note),
    }));
  };

  return (
    <section className="signalhub-huddle-notes" aria-label="Huddle 会议记录">
      <div className="signalhub-huddle-heading">
        <div>
          <span className="module-kicker">
            <Mic2 size={14} aria-hidden="true" />
            Huddle notes
          </span>
          <h3>会议记录</h3>
          <p>把频道内的临时讨论沉淀为纪要、AI 总结、行动建议、决策、待办和风险，不包含音视频传输。</p>
        </div>
        <div className="signalhub-huddle-heading-actions">
          <button className="secondary-action compact" onClick={() => setIsLauncherOpen((current) => !current)} type="button">
            <Headphones size={14} aria-hidden="true" />
            {isLauncherOpen ? '关闭 Huddle 启动器' : '启动 Huddle'}
          </button>
          <button className="primary-action compact" onClick={onCreateNote} type="button">
            <Mic2 size={14} aria-hidden="true" />
            生成会议记录
          </button>
        </div>
      </div>

      {isLauncherOpen && (
        <div className="huddle-launcher-modal-backdrop" role="presentation">
          <section
            aria-label="Slack 式 Huddle 启动器"
            aria-modal="true"
            className="signalhub-huddle-launcher huddle-launcher-modal"
            role="dialog"
          >
            <div className="huddle-launcher-heading">
              <div>
                <span>Huddle</span>
                <strong>{`开始 ${channelName} 抱团`}</strong>
              </div>
              <button aria-label="关闭 Huddle 启动器" onClick={() => setIsLauncherOpen(false)} type="button">
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <label className="huddle-launcher-search">
              <Search size={15} aria-hidden="true" />
              <input
                aria-label="搜索 Huddle 邀请目标"
                onChange={(event) => setHuddleQuery(event.target.value)}
                placeholder="搜索成员或频道"
                value={huddleQuery}
              />
            </label>
            <div className="huddle-launcher-targets" aria-label="Huddle 邀请目标">
              {visibleHuddleTargets.map((target) => (
                <button
                  className={selectedTargetNames.includes(target) ? 'active' : undefined}
                  key={target}
                  onClick={() => toggleHuddleTarget(target)}
                  type="button"
                >
                  <span>{target.slice(0, 1)}</span>
                  <strong>{target}</strong>
                  <small>{target === channelName ? '频道' : '成员'}</small>
                </button>
              ))}
              {visibleHuddleTargets.length === 0 && <span className="huddle-launcher-empty">没有匹配目标</span>}
            </div>
            <div className="huddle-launcher-screens" aria-label="Huddle 屏幕共享来源">
              {huddleScreenSources.map((source) => (
                <button
                  className={selectedScreenSourceId === source.id ? 'active' : undefined}
                  key={source.id}
                  onClick={() => setSelectedScreenSourceId(source.id)}
                  type="button"
                >
                  <MonitorUp size={15} aria-hidden="true" />
                  <strong>{source.label}</strong>
                  <small>{source.description}</small>
                </button>
              ))}
            </div>
            <div className="huddle-launcher-benefits">
              <strong>启动后</strong>
              <span>生成同步会议记录</span>
              <span>AI 自动整理总结</span>
              <span>给出可确认的行动建议</span>
            </div>
            <div className="huddle-launcher-actions">
              <span>
                {selectedTargetNames.length > 0
                  ? `已选择 ${selectedTargetNames.length} 个目标`
                  : '未选择目标时默认当前频道'}
              </span>
              <button className="primary-action compact" onClick={handleLaunchHuddle} type="button">
                <UserPlus size={14} aria-hidden="true" />
                开始 Huddle 并生成会议记录
              </button>
            </div>
          </section>
        </div>
      )}

      {launchStatus && <p className="huddle-launcher-status">{launchStatus}</p>}

      {notes.length === 0 ? (
        <div className="huddle-note-empty">
          <strong>暂无会议记录</strong>
          <p>生成后可查看 AI 总结和行动建议，并按需把 AI 行动建议同步到频道 Lists。</p>
        </div>
      ) : (
        <div className="huddle-note-stack">
          {notes.map((note) => {
            const hasGeneratedListItems = note.generatedListItemIds.length > 0;
            const hasGeneratedOpportunities = note.generatedOpportunityIds.length > 0;
            const hasOpportunityLeads = note.opportunityLeads.length > 0;
            const selectedNoteTab = selectedNoteTabs[note.id] ?? 'follow_up';
            const followUpDraft = followUpDraftsByNoteId[note.id];
            const noteTabs: Array<{ count: number; id: HuddleNoteDetailTab; label: string }> = [
              {
                count: note.actionRecommendations.length + note.todos.length + note.risks.length,
                id: 'follow_up',
                label: '跟进',
              },
              {
                count: note.agenda.length + note.decisions.length + note.opportunityLeads.length,
                id: 'decisions',
                label: '决策',
              },
              {
                count: note.sourceRefs.length,
                id: 'sources',
                label: '来源',
              },
            ];

            return (
              <article className="huddle-note-card" key={note.id}>
                <div className="huddle-note-card-header">
                  <div>
                    <h3>{note.title}</h3>
                    <p>{`参会人：${note.attendeeNames.join('、')}`}</p>
                  </div>
                  <span>{note.status === 'ready' ? '已整理' : '草稿'}</span>
                </div>
                <div className="huddle-note-summary">
                  <span>AI 总结</span>
                  <p>{note.summary}</p>
                </div>
                <div className="huddle-note-tabs" role="tablist" aria-label={`${note.title} 会议记录分组`}>
                  {noteTabs.map((tab) => {
                    const isSelected = selectedNoteTab === tab.id;

                    return (
                      <button
                        aria-selected={isSelected}
                        className={isSelected ? 'active' : undefined}
                        key={tab.id}
                        onClick={() => selectNoteTab(note.id, tab.id)}
                        role="tab"
                        type="button"
                      >
                        {tab.label}
                        <span>{tab.count}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="huddle-note-grid" role="tabpanel" aria-label={`${note.title} ${selectedNoteTab}`}>
                  {selectedNoteTab === 'follow_up' && (
                    <>
                      <HuddleNoteList items={note.actionRecommendations} title="行动建议" />
                      <HuddleNoteList items={note.todos} title="待办" />
                      <HuddleNoteList items={note.risks} title="风险" />
                    </>
                  )}
                  {selectedNoteTab === 'decisions' && (
                    <>
                      <HuddleNoteList items={note.agenda} title="议程" />
                      <HuddleNoteList items={note.decisions} title="决策" />
                      {hasOpportunityLeads && <HuddleNoteList items={note.opportunityLeads} title="待确认机会线索" />}
                    </>
                  )}
                  {selectedNoteTab === 'sources' && <HuddleNoteList items={note.sourceRefs} title="来源引用" />}
                </div>
                {followUpDraft && (
                  <div className="huddle-follow-up-draft">
                    <div>
                      <span>跟进草稿</span>
                      <strong>{followUpDraft.title}</strong>
                    </div>
                    <p>{followUpDraft.body}</p>
                    <div className="huddle-follow-up-draft-footer">
                      <small>{`引用 ${followUpDraft.sourceRefs.length} 个来源`}</small>
                      {onInsertFollowUpDraftToComposer && (
                        <button
                          className="secondary-action compact"
                          onClick={() =>
                            onInsertFollowUpDraftToComposer({
                              channelId: note.channelId,
                              draft: followUpDraft,
                              noteId: note.id,
                            })
                          }
                          type="button"
                        >
                          <MessageSquareText size={14} aria-hidden="true" />
                          插入频道输入框
                        </button>
                      )}
                    </div>
                  </div>
                )}
                <div className="huddle-note-actions">
                  <button
                    className="secondary-action compact"
                    onClick={() => generateFollowUpDraft(note)}
                    type="button"
                  >
                    <MessageSquareText size={14} aria-hidden="true" />
                    生成跟进草稿
                  </button>
                  <button
                    className="secondary-action compact"
                    disabled={hasGeneratedListItems || activeListCount === 0}
                    onClick={() => onGenerateListItems(note.id)}
                    type="button"
                  >
                    {hasGeneratedListItems ? (
                      <>
                        <CheckCircle2 size={14} aria-hidden="true" />
                        已生成 List 项
                      </>
                    ) : (
                      <>
                        <ListPlus size={14} aria-hidden="true" />
                        把行动建议生成 List 项
                      </>
                    )}
                  </button>
                  {(hasOpportunityLeads || hasGeneratedOpportunities) && (
                    <button
                      className="secondary-action compact"
                      disabled={hasGeneratedOpportunities}
                      onClick={() => onGenerateOpportunityDraft(note.id)}
                      type="button"
                    >
                      {hasGeneratedOpportunities ? (
                        <>
                          <CheckCircle2 size={14} aria-hidden="true" />
                          已生成机会草稿
                        </>
                      ) : (
                        <>
                          <Lightbulb size={14} aria-hidden="true" />
                          确认生成机会草稿
                        </>
                      )}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
