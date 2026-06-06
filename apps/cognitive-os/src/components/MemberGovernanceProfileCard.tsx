import { Badge } from './commonUi';
import type { ChannelMemberGovernanceProfile } from '../domain/channelParticipants';

export function MemberGovernanceProfileCard({ profile }: { profile: ChannelMemberGovernanceProfile }) {
  return (
    <div className="member-governance-profile" aria-label={`${profile.name} 权限说明`}>
      <div className="member-governance-heading">
        <Badge tone={profile.governanceRole === 'channel_admin' ? 'positive' : profile.governanceRole.includes('ai') ? 'accent' : 'neutral'}>
          {profile.statusLabel}
        </Badge>
        <span>{profile.governanceRole}</span>
        {profile.participationMode && <span>{profile.participationMode}</span>}
      </div>
      <p>{profile.capabilitySummary}</p>
      <div className="member-governance-columns">
        <div>
          <strong>允许</strong>
          <div className="member-governance-chip-row">
            {profile.allowedActions.length === 0 ? (
              <span>暂无</span>
            ) : (
              profile.allowedActions.map((action) => (
                <span className="allowed" key={action}>
                  {action}
                </span>
              ))
            )}
          </div>
        </div>
        <div>
          <strong>需确认</strong>
          <div className="member-governance-chip-row">
            {profile.restrictedActions.map((action) => (
              <span key={action}>{action}</span>
            ))}
          </div>
        </div>
      </div>
      <p className="member-governance-hint">{profile.approvalHint}</p>
    </div>
  );
}
