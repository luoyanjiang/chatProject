import { CheckCircle2, Lightbulb, ListPlus, Mic2 } from 'lucide-react';
import type { ChannelHuddleNote } from '../domain/types';

function HuddleNoteList({ items, title }: { items: string[]; title: string }) {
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
  notes,
  onCreateNote,
  onGenerateListItems,
  onGenerateOpportunityDraft,
}: {
  activeListCount: number;
  notes: ChannelHuddleNote[];
  onCreateNote: () => string | undefined;
  onGenerateListItems: (noteId: string) => void;
  onGenerateOpportunityDraft: (noteId: string) => void;
}) {
  return (
    <section className="signalhub-huddle-notes" aria-label="Huddle 会议记录">
      <div className="signalhub-huddle-heading">
        <div>
          <span className="module-kicker">
            <Mic2 size={14} aria-hidden="true" />
            Huddle notes
          </span>
          <h3>会议记录</h3>
          <p>把频道内的临时讨论沉淀为纪要、决策、待办、风险和机会线索，不包含音视频传输。</p>
        </div>
        <button className="primary-action compact" onClick={onCreateNote} type="button">
          <Mic2 size={14} aria-hidden="true" />
          生成会议记录
        </button>
      </div>

      {notes.length === 0 ? (
        <div className="huddle-note-empty">
          <strong>暂无会议记录</strong>
          <p>生成后可继续把待办同步到频道 Lists，或把机会线索放入机会雷达待判断。</p>
        </div>
      ) : (
        <div className="huddle-note-stack">
          {notes.map((note) => {
            const hasGeneratedListItems = note.generatedListItemIds.length > 0;
            const hasGeneratedOpportunities = note.generatedOpportunityIds.length > 0;

            return (
              <article className="huddle-note-card" key={note.id}>
                <div className="huddle-note-card-header">
                  <div>
                    <h3>{note.title}</h3>
                    <p>{`参会人：${note.attendeeNames.join('、')}`}</p>
                  </div>
                  <span>{note.status === 'ready' ? '已整理' : '草稿'}</span>
                </div>
                <div className="huddle-note-grid">
                  <HuddleNoteList items={note.agenda} title="议程" />
                  <HuddleNoteList items={note.decisions} title="决策" />
                  <HuddleNoteList items={note.todos} title="待办" />
                  <HuddleNoteList items={note.risks} title="风险" />
                  <HuddleNoteList items={note.opportunityLeads} title="机会线索" />
                </div>
                <div className="huddle-note-actions">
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
                        把待办生成 List 项
                      </>
                    )}
                  </button>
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
                        把机会线索生成机会草稿
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
