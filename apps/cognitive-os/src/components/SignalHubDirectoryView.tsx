import {
  Bot,
  Building2,
  FileText,
  Filter,
  Hash,
  Search,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import {
  useMemo,
  useState,
} from 'react';
import {
  buildSignalHubDirectoryDocuments,
  type SignalHubDirectoryDocument,
} from '../domain/signalHubDirectoryDocuments';
import type {
  Channel,
  ChannelCanvas,
  ChannelMember,
} from '../domain/types';

type DirectoryCategory = 'all' | 'people' | 'channels' | 'documents' | 'apps';

type DirectoryDetail =
  | {
      kind: 'person';
      member: ChannelMember;
      channelCount: number;
    }
  | {
      kind: 'channel';
      channel: Channel;
      humanCount: number;
      aiCount: number;
    }
  | {
      kind: 'document';
      document: SignalHubDirectoryDocument;
    }
  | {
      kind: 'app';
      name: string;
      role: string;
      channelCount: number;
    };

interface DirectoryAppProjection {
  id: string;
  name: string;
  role: string;
  channelCount: number;
}

export interface SignalHubDirectoryViewProps {
  activeChannelId: string;
  canvases: ChannelCanvas[];
  channels: Channel[];
  members: ChannelMember[];
  onOpenChannel: (channelId: string) => void;
  onOpenCanvas: (channelId: string, canvasId: string) => void;
}

function uniqueMembersByName(members: ChannelMember[]) {
  const rows = new Map<string, ChannelMember>();

  for (const member of members) {
    const key = `${member.kind}:${member.name}`;
    const current = rows.get(key);

    if (!current || current.presence !== 'online') {
      rows.set(key, member);
    }
  }

  return Array.from(rows.values());
}

function buildAppDirectory(members: ChannelMember[]): DirectoryAppProjection[] {
  const appRows = new Map<string, DirectoryAppProjection>();

  for (const member of members.filter((item) => item.kind === 'ai')) {
    const row = appRows.get(member.name);
    appRows.set(member.name, {
      id: `app-${member.name}`,
      name: member.name,
      role: member.role,
      channelCount: (row?.channelCount ?? 0) + 1,
    });
  }

  return [
    ...Array.from(appRows.values()),
    {
      id: 'app-workflow-builder',
      name: 'Workflow Builder',
      role: '安全预览触发器、步骤和发布审核',
      channelCount: 0,
    },
    {
      id: 'app-signalhub-search',
      name: 'SignalHub Search',
      role: '跨频道搜索、AI 回答和权限过滤',
      channelCount: 0,
    },
  ];
}

function matchesQuery(value: string, query: string) {
  return value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
}

function presenceLabel(member: ChannelMember) {
  if (member.presence === 'online') {
    return '在线';
  }

  if (member.presence === 'away') {
    return '暂离';
  }

  return '离线';
}

export function SignalHubDirectoryView({
  activeChannelId,
  canvases,
  channels,
  members,
  onOpenChannel,
  onOpenCanvas,
}: SignalHubDirectoryViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<DirectoryCategory>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [detail, setDetail] = useState<DirectoryDetail | null>(null);
  const activeChannels = channels.filter((channel) => channel.status !== 'Archived');
  const directoryDocuments = useMemo(
    () => buildSignalHubDirectoryDocuments({ canvases, channels }),
    [canvases, channels],
  );
  const people = useMemo(() => uniqueMembersByName(members.filter((member) => member.kind === 'human')), [members]);
  const apps = useMemo(() => buildAppDirectory(members), [members]);
  const peopleSource = category === 'all' || category === 'people' ? people : [];
  const channelSource = category === 'all' || category === 'channels' ? activeChannels : [];
  const documentSource = category === 'all' || category === 'documents' ? directoryDocuments : [];
  const appSource = category === 'all' || category === 'apps' ? apps : [];
  const visiblePeople = peopleSource.filter((member) => matchesQuery(`${member.name} ${member.role}`, query));
  const visibleChannels = channelSource.filter((channel) => matchesQuery(`${channel.name} ${channel.summary}`, query));
  const visibleDocuments = documentSource.filter((document) =>
    matchesQuery(`${document.canvas.title} ${document.channel.name} ${document.pathLabel}`, query),
  );
  const visibleApps = appSource.filter((app) => matchesQuery(`${app.name} ${app.role}`, query));
  const currentChannel = channels.find((channel) => channel.id === activeChannelId) ?? channels[0];

  const openChannelDetail = (channel: Channel) => {
    setDetail({
      kind: 'channel',
      channel,
      humanCount: members.filter((member) => member.channelId === channel.id && member.kind === 'human').length,
      aiCount: members.filter((member) => member.channelId === channel.id && member.kind === 'ai').length,
    });
  };

  return (
    <section className="signalhub-directory" aria-label="SignalHub 目录">
      <header className="signalhub-directory-hero">
        <div>
          <span className="module-kicker">
            <Building2 size={14} aria-hidden="true" />
            Slack-style Directory
          </span>
          <h2>目录</h2>
          <p>浏览人员、频道、文档和应用，并从目录直接回到可治理的 SignalHub 工作空间。</p>
        </div>
        <div className="signalhub-directory-metrics" aria-label="目录概览">
          <span>
            <strong>{people.length}</strong>
            人员
          </span>
          <span>
            <strong>{activeChannels.length}</strong>
            频道
          </span>
          <span>
            <strong>{directoryDocuments.length}</strong>
            文档
          </span>
          <span>
            <strong>{apps.length}</strong>
            应用
          </span>
        </div>
      </header>

      <div className="signalhub-directory-notice">
        <ShieldCheck size={15} aria-hidden="true" />
        <p>目录复用 SignalHub 的频道、成员、文档、Agent 和治理状态，不新建人员或应用系统。</p>
        <strong>当前频道：{currentChannel?.name ?? '未选择'}</strong>
      </div>

      <div className="signalhub-directory-toolbar">
        <label className="signalhub-directory-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">搜索目录</span>
          <input
            aria-label="搜索目录"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索人员、频道、文档、应用"
            type="search"
            value={query}
          />
        </label>
        <div className="signalhub-directory-tabs" aria-label="目录类型">
          {[
            ['all', '全部'],
            ['people', '人员'],
            ['channels', '频道'],
            ['documents', '文档'],
            ['apps', '应用'],
          ].map(([key, label]) => (
            <button
              className={category === key ? 'active' : undefined}
              key={key}
              onClick={() => setCategory(key as DirectoryCategory)}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
        <button
          className="signalhub-directory-filter-button"
          onClick={() => setFiltersOpen((open) => !open)}
          type="button"
        >
          <Filter size={15} aria-hidden="true" />
          打开筛选器
        </button>
      </div>

      {filtersOpen ? (
        <section className="signalhub-directory-filters" aria-label="目录筛选器">
          {['外部协作', '在线成员', '公开频道', 'AI 应用'].map((filter) => (
            <button key={filter} type="button">
              {filter}
            </button>
          ))}
          <small>筛选器只改变本地视图，不修改成员、频道或权限配置。</small>
        </section>
      ) : null}

      <div className="signalhub-directory-layout">
        <div className="signalhub-directory-results">
          {(category === 'all' || category === 'people') && (
            <section className="signalhub-directory-card" aria-label="人员目录">
              <div className="panel-header">
                <span>人员</span>
                <h3>工作区成员</h3>
              </div>
              <div className="signalhub-directory-list">
                {visiblePeople.slice(0, 5).map((member) => (
                  <button
                    key={`${member.id}-${member.channelId}`}
                    onClick={() =>
                      setDetail({
                        kind: 'person',
                        member,
                        channelCount: members.filter((item) => item.name === member.name).length,
                      })
                    }
                    type="button"
                  >
                    <span className="signalhub-directory-avatar">{member.name.slice(0, 1)}</span>
                    <span>
                      <strong>{member.name}</strong>
                      <small>{member.role} · {presenceLabel(member)}</small>
                    </span>
                    <em>查看资料</em>
                  </button>
                ))}
              </div>
            </section>
          )}

          {(category === 'all' || category === 'channels') && (
            <section className="signalhub-directory-card" aria-label="频道目录">
              <div className="panel-header">
                <span>频道</span>
                <h3>可见频道</h3>
              </div>
              <div className="signalhub-directory-list">
                {visibleChannels.slice(0, 6).map((channel) => (
                  <button key={channel.id} onClick={() => openChannelDetail(channel)} type="button">
                    <span className="signalhub-directory-icon">
                      <Hash size={16} aria-hidden="true" />
                    </span>
                    <span>
                      <strong>{channel.name}</strong>
                      <small>{channel.summary}</small>
                    </span>
                    <em>查看 {channel.name} 详情</em>
                  </button>
                ))}
              </div>
            </section>
          )}

          {(category === 'all' || category === 'documents') && (
            <section className="signalhub-directory-card" aria-label="文档目录">
              <div className="panel-header">
                <span>文档</span>
                <h3>Files / Canvases</h3>
              </div>
              <div className="signalhub-directory-list">
                {visibleDocuments.slice(0, 6).map((document) => (
                  <button
                    key={document.canvas.id}
                    onClick={() =>
                      setDetail({
                        kind: 'document',
                        document,
                      })
                    }
                    type="button"
                  >
                    <span className="signalhub-directory-icon">
                      <FileText size={16} aria-hidden="true" />
                    </span>
                    <span>
                      <strong>{document.canvas.title || '未命名文档'}</strong>
                      <small>{document.channel.name} · {document.pathLabel}</small>
                    </span>
                    <em>查看文档：{document.canvas.title || '未命名文档'}</em>
                  </button>
                ))}
              </div>
            </section>
          )}

          {(category === 'all' || category === 'apps') && (
            <section className="signalhub-directory-card" aria-label="应用目录">
              <div className="panel-header">
                <span>应用</span>
                <h3>Agent 与工具</h3>
              </div>
              <div className="signalhub-directory-list">
                {visibleApps.slice(0, 5).map((app) => (
                  <button
                    key={app.id}
                    onClick={() =>
                      setDetail({
                        kind: 'app',
                        name: app.name,
                        role: app.role,
                        channelCount: app.channelCount,
                      })
                    }
                    type="button"
                  >
                    <span className="signalhub-directory-icon">
                      <Bot size={16} aria-hidden="true" />
                    </span>
                    <span>
                      <strong>{app.name}</strong>
                      <small>{app.role}</small>
                    </span>
                    <em>查看应用</em>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="signalhub-directory-detail" aria-label="目录详情预览" role="region">
          {detail ? (
            <>
              <button className="signalhub-directory-detail-close" onClick={() => setDetail(null)} type="button">
                <X size={15} aria-hidden="true" />
                关闭
              </button>
              {detail.kind === 'channel' && (
                <>
                  <span className="signalhub-directory-detail-icon">
                    <Hash size={18} aria-hidden="true" />
                  </span>
                  <h3>{detail.channel.name}</h3>
                  <p>{detail.channel.summary}</p>
                  <dl>
                    <div>
                      <dt>成员</dt>
                      <dd>{detail.humanCount}</dd>
                    </div>
                    <div>
                      <dt>AI</dt>
                      <dd>{detail.aiCount}</dd>
                    </div>
                    <div>
                      <dt>状态</dt>
                      <dd>{detail.channel.status}</dd>
                    </div>
                  </dl>
                  <p className="signalhub-directory-detail-note">
                    成员与 AI 均来自现有 SignalHub 频道成员表。
                  </p>
                  <button onClick={() => onOpenChannel(detail.channel.id)} type="button">
                    进入 {detail.channel.name} 频道
                  </button>
                </>
              )}
              {detail.kind === 'document' && (
                <>
                  <span className="signalhub-directory-detail-icon">
                    <FileText size={18} aria-hidden="true" />
                  </span>
                  <h3>{detail.document.canvas.title || '未命名文档'}</h3>
                  <p>{detail.document.pathLabel}</p>
                  <dl>
                    <div>
                      <dt>频道</dt>
                      <dd>{detail.document.channel.name}</dd>
                    </div>
                    <div>
                      <dt>状态</dt>
                      <dd>{detail.document.canvas.status}</dd>
                    </div>
                    <div>
                      <dt>更新者</dt>
                      <dd>{detail.document.canvas.updatedBy}</dd>
                    </div>
                  </dl>
                  <p className="signalhub-directory-detail-note">
                    文档目录复用频道 Canvas 数据，只提供跨频道浏览和快速返回入口。
                  </p>
                  <button
                    onClick={() => onOpenCanvas(detail.document.channel.id, detail.document.canvas.id)}
                    type="button"
                  >
                    打开文档：{detail.document.canvas.title || '未命名文档'}
                  </button>
                </>
              )}
              {detail.kind === 'person' && (
                <>
                  <span className="signalhub-directory-detail-icon">
                    <UserRound size={18} aria-hidden="true" />
                  </span>
                  <h3>{detail.member.name}</h3>
                  <p>{detail.member.role} · {presenceLabel(detail.member)}</p>
                  <dl>
                    <div>
                      <dt>频道数</dt>
                      <dd>{detail.channelCount}</dd>
                    </div>
                    <div>
                      <dt>成员类型</dt>
                      <dd>Human</dd>
                    </div>
                  </dl>
                  <p className="signalhub-directory-detail-note">
                    私信、Huddle 和权限资料沿用已实现的 SignalHub 成员动作。
                  </p>
                </>
              )}
              {detail.kind === 'app' && (
                <>
                  <span className="signalhub-directory-detail-icon">
                    <Bot size={18} aria-hidden="true" />
                  </span>
                  <h3>{detail.name}</h3>
                  <p>{detail.role}</p>
                  <dl>
                    <div>
                      <dt>关联频道</dt>
                      <dd>{detail.channelCount}</dd>
                    </div>
                    <div>
                      <dt>来源</dt>
                      <dd>SignalHub</dd>
                    </div>
                  </dl>
                  <p className="signalhub-directory-detail-note">
                    应用目录是 Slack 式入口层，不绕过 Agent 和工作流治理。
                  </p>
                </>
              )}
            </>
          ) : (
            <div className="signalhub-directory-empty-detail">
              <Users size={24} aria-hidden="true" />
              <strong>选择目录项查看详情</strong>
              <p>详情预览停在本地安全层，真实邀请、授权和应用安装仍走现有治理入口。</p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
