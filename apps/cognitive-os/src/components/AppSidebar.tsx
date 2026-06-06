import { BrainCircuit, ChevronDown, Cog } from 'lucide-react';
import {
  channelNavigationIconByKey,
  settingsNavItem,
  topPrimaryNavItems,
} from '../app/appNavigationModel';
import {
  channelNavigationGroups as channelNavigationGroupDefinitions,
  type ChannelNavigationGroupKey,
  type ChannelNavigationNode,
  type ChannelNavigationTree,
  type ChannelTreeExpansionState,
  type CollapsibleChannelNavigationGroupKey,
} from '../domain/channelNavigation';
import type { PrimaryWorkspaceKey } from '../domain/workspaceNavigation';

function ChannelNavigationTreeNode({
  depth = 0,
  node,
  selectedChannelId,
  onChannelSelect,
}: {
  depth?: number;
  node: ChannelNavigationNode;
  selectedChannelId: string;
  onChannelSelect: (channelId: string) => void;
}) {
  return (
    <div className="channel-tree-node" key={node.id}>
      <button
        className={[
          selectedChannelId === node.channelId ? 'channel-tree-leaf selected' : 'channel-tree-leaf',
          depth > 0 ? 'child' : undefined,
          `depth-${Math.min(depth, 2)}`,
        ]
          .filter(Boolean)
          .join(' ')}
        onClick={() => node.channelId && onChannelSelect(node.channelId)}
        type="button"
      >
        <span>{node.label}</span>
      </button>
      {node.children && node.children.length > 0 && (
        <div className="channel-tree-children nested">
          {node.children.map((childNode) => (
            <ChannelNavigationTreeNode
              depth={depth + 1}
              key={childNode.id}
              node={childNode}
              selectedChannelId={selectedChannelId}
              onChannelSelect={onChannelSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function AppSidebar({
  activePrimaryWorkspace,
  channelNavigationGroup,
  channelNavigationTree,
  channelTreeExpansion,
  selectedChannelId,
  onChannelSelect,
  onChannelTreeBranchToggle,
  onOpenChannelManagement,
  onPrimaryWorkspaceSelect,
}: {
  activePrimaryWorkspace: PrimaryWorkspaceKey;
  channelNavigationGroup: ChannelNavigationGroupKey;
  channelNavigationTree: ChannelNavigationTree;
  channelTreeExpansion: ChannelTreeExpansionState;
  selectedChannelId: string;
  onChannelSelect: (channelId: string) => void;
  onChannelTreeBranchToggle: (group: CollapsibleChannelNavigationGroupKey) => void;
  onOpenChannelManagement: () => void;
  onPrimaryWorkspaceSelect: (workspace: PrimaryWorkspaceKey) => void;
}) {
  return (
    <>
      <aside className="product-rail" aria-label="NexaOS 应用切换">
        <div className="product-rail-brand">
          <strong>NX</strong>
          <span>NexaOS</span>
        </div>
        <button className="product-rail-item active" type="button" aria-label="SignalHub">
          SH
        </button>
        <button className="product-rail-item" type="button" aria-label="OntoCore">
          OC
        </button>
        <button className="product-rail-item" type="button" aria-label="DeliveryHub">
          DH
        </button>
        <button className="product-rail-item" type="button" aria-label="管理后台">
          ADM
        </button>
      </aside>
      <aside className="sidebar" aria-label="主导航">
        <div className="brand">
          <div className="brand-mark">
            <BrainCircuit size={22} aria-hidden="true" />
          </div>
          <div>
            <strong>SignalHub</strong>
            <span>NexaOS · 信号到机会</span>
          </div>
        </div>

        <section className="sidebar-section primary-nav-section">
          <div className="section-label">主导航</div>
          <nav className="nav-list">
            {topPrimaryNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  className={activePrimaryWorkspace === item.key ? 'nav-item active' : 'nav-item'}
                  key={item.key}
                  onClick={() => onPrimaryWorkspaceSelect(item.key)}
                  title={item.description}
                  type="button"
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </section>

        {activePrimaryWorkspace === 'channels' && (
          <section className="sidebar-section channel-tree-section">
            <div className="section-label">频道</div>
            <nav className="channel-tree" aria-label="频道树状导航">
              {(['domain', 'department'] as const).map((groupKey) => {
                const group = channelNavigationGroupDefinitions.find((item) => item.key === groupKey);
                const nodes = channelNavigationTree[groupKey];

                if (!group) {
                  return null;
                }

                const Icon = channelNavigationIconByKey[group.key];
                const isExpanded = channelTreeExpansion[groupKey];

                return (
                  <div className="channel-tree-group" key={group.key}>
                    <button
                      aria-expanded={isExpanded}
                      className={
                        channelNavigationGroup === group.key ? 'channel-tree-branch active' : 'channel-tree-branch'
                      }
                      onClick={() => onChannelTreeBranchToggle(groupKey)}
                      title={group.description}
                      type="button"
                    >
                      <ChevronDown
                        className={isExpanded ? 'tree-chevron expanded' : 'tree-chevron'}
                        size={14}
                        aria-hidden="true"
                      />
                      <Icon size={15} aria-hidden="true" />
                      <span>{group.label}</span>
                    </button>
                    {isExpanded && (
                      <div className="channel-tree-children">
                        {nodes.map((node) => (
                          <ChannelNavigationTreeNode
                            key={node.id}
                            node={node}
                            selectedChannelId={selectedChannelId}
                            onChannelSelect={onChannelSelect}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              <button
                className={
                  channelNavigationGroup === 'management' ? 'channel-tree-branch active' : 'channel-tree-branch'
                }
                onClick={onOpenChannelManagement}
                type="button"
              >
                <Cog size={15} aria-hidden="true" />
                <span>频道管理</span>
              </button>
            </nav>
          </section>
        )}
        {settingsNavItem &&
          (() => {
            const SettingsIcon = settingsNavItem.icon;

            return (
              <section className="sidebar-section sidebar-bottom">
                <button
                  className={activePrimaryWorkspace === 'settings' ? 'nav-item active' : 'nav-item'}
                  onClick={() => onPrimaryWorkspaceSelect('settings')}
                  title={settingsNavItem.description}
                  type="button"
                >
                  <SettingsIcon size={18} aria-hidden="true" />
                  <span>{settingsNavItem.label}</span>
                </button>
              </section>
            );
          })()}
      </aside>
    </>
  );
}
