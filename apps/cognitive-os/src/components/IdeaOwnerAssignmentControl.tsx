import { useState } from 'react';

import type { ChannelMember } from '../domain/types';

export function IdeaOwnerAssignmentControl({
  currentOwnerMemberId,
  defaultOwnerMemberId,
  ownerCandidates,
  onAssignOwner,
}: {
  currentOwnerMemberId: string;
  defaultOwnerMemberId: string;
  ownerCandidates: ChannelMember[];
  onAssignOwner: (ownerMemberId: string) => void;
}) {
  const [draftOwnerMemberId, setDraftOwnerMemberId] = useState(defaultOwnerMemberId);

  return (
    <>
      <label className="inline-field">
        <span>Owner</span>
        <select
          aria-label="选择 Idea Owner"
          disabled={ownerCandidates.length === 0}
          onChange={(event) => setDraftOwnerMemberId(event.target.value)}
          value={draftOwnerMemberId}
        >
          {ownerCandidates.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {candidate.name} · {candidate.role}
            </option>
          ))}
        </select>
      </label>
      <button
        className="secondary-action"
        disabled={!draftOwnerMemberId || draftOwnerMemberId === currentOwnerMemberId}
        onClick={() => onAssignOwner(draftOwnerMemberId)}
        type="button"
      >
        确认指派 Owner
      </button>
    </>
  );
}
