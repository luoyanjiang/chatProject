import {
  Hash,
  Headphones,
  Mic2,
  Users,
} from 'lucide-react';
import type {
  Channel,
  ChannelHuddleNote,
  ChannelMember,
} from '../domain/types';
import type { HuddleFollowUpDraft } from '../domain/channelHuddleNotes';
import { SignalHubHuddleNotesView } from './SignalHubHuddleNotesView';

export function SignalHubHuddlesView({
  activeListCount,
  channels,
  currentChannel,
  notes,
  participants,
  onCreateNote,
  onGenerateListItems,
  onGenerateOpportunityDraft,
  onInsertFollowUpDraftToComposer,
  onOpenChannel,
}: {
  activeListCount: number;
  channels: Channel[];
  currentChannel: Channel;
  notes: ChannelHuddleNote[];
  participants: ChannelMember[];
  onCreateNote: () => string | undefined;
  onGenerateListItems: (noteId: string) => void;
  onGenerateOpportunityDraft: (noteId: string) => void;
  onInsertFollowUpDraftToComposer?: (request: {
    channelId: string;
    draft: HuddleFollowUpDraft;
    noteId: string;
  }) => void;
  onOpenChannel: (channelId: string) => void;
}) {
  const uniqueParticipants = Array.from(new Map(participants.map((participant) => [participant.id, participant])).values());
  const visibleParticipants = uniqueParticipants.slice(0, 3);
  const visibleChannels = channels.filter((channel) => channel.status !== 'Archived').slice(0, 4);
  const participantNames = uniqueParticipants.map((participant) => participant.name);

  return (
    <section className="signalhub-huddles-page" aria-label="SignalHub 抱团">
      <header className="signalhub-huddles-hero">
        <div>
          <span className="module-kicker">
            <Headphones size={14} aria-hidden="true" />
            Slack-style Huddles
          </span>
          <h2>抱团</h2>
          <p>从人员或频道发起临时讨论，并把结论沉淀为会议记录、Lists 行动项和可确认的机会线索。</p>
        </div>
        <div className="signalhub-huddles-metrics" aria-label="抱团概览">
          <span>
            <strong>{currentChannel.name}</strong>
            当前频道
          </span>
          <span>
            <strong>{participants.length}</strong>
            可邀请成员
          </span>
          <span>
            <strong>{notes.length}</strong>
            已生成记录
          </span>
        </div>
      </header>

      <div className="signalhub-huddles-trial">
        <span>专业</span>
        <p>多人 Huddle 和 AI 会议记录在 SignalHub 中作为治理后的会议沉淀，不拥有音视频传输本身。</p>
      </div>

      <div className="signalhub-huddles-grid">
        <section className="signalhub-huddles-targets" aria-label="Huddle 私信目标">
          <div className="panel-header">
            <span>私信</span>
            <h3>与某人进行一对一的私下交谈</h3>
          </div>
          <div className="signalhub-huddles-person-list">
            {visibleParticipants.map((participant) => (
              <article className="signalhub-huddles-person" key={participant.id}>
                <span aria-hidden="true">{participant.name.slice(0, 1)}</span>
                <div>
                  <strong>{participant.name}</strong>
                  <small>{participant.presence === 'online' ? '在线，可立即邀请' : '离线，可稍后提醒'}</small>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="signalhub-huddles-targets" aria-label="Huddle 频道目标">
          <div className="panel-header">
            <span>频道</span>
            <h3>与整个团队会面，还可以让大家加入和退出</h3>
          </div>
          <div className="signalhub-huddles-channel-list">
            {visibleChannels.map((channel) => (
              <button
                className={channel.id === currentChannel.id ? 'active' : undefined}
                key={channel.id}
                onClick={() => onOpenChannel(channel.id)}
                type="button"
              >
                <span>
                  <Hash size={16} aria-hidden="true" />
                  <strong>{channel.name}</strong>
                </span>
                <small>{channel.id === currentChannel.id ? '当前频道' : '切换频道'}</small>
              </button>
            ))}
          </div>
        </section>
      </div>

      <section className="signalhub-huddles-notes-shell" aria-label="抱团会议记录工作台">
        <div className="signalhub-huddles-notes-intro">
          <span>
            <Mic2 size={15} aria-hidden="true" />
            会议记录工作台
          </span>
          <strong>启动 Huddle 后沉淀会议记录、AI 总结、行动建议和可确认的 Lists 动作。</strong>
          <small>
            <Users size={13} aria-hidden="true" />
            {participantNames.length > 0 ? `可邀请 ${participantNames.length} 位成员` : '默认邀请当前频道'}
          </small>
        </div>
        <SignalHubHuddleNotesView
          activeListCount={activeListCount}
          channelName={currentChannel.name}
          notes={notes}
          participantNames={participantNames}
          onCreateNote={onCreateNote}
          onGenerateListItems={onGenerateListItems}
          onGenerateOpportunityDraft={onGenerateOpportunityDraft}
          onInsertFollowUpDraftToComposer={onInsertFollowUpDraftToComposer}
        />
      </section>
    </section>
  );
}
