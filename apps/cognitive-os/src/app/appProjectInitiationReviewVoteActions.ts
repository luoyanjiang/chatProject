import { findProjectInitiationReviewMessage, type ProjectInitiationSnapshot } from '../domain/projectChannelGovernance';
import {
  buildProjectInitiationReviewVoteAuditEvent,
  castProjectInitiationReviewVote,
} from '../domain/projectPriorityInitiationReviewModel';
import { persistProjectInitiationReviewVoteResources, type BackendResourceMutationApi } from '../domain/backendResourceMutations';
import type { AuditEvent, ChannelMember, ChannelMessage } from '../domain/types';
import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateProjectInitiationReviewVoteActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  channelActor?: ChannelMember;
  channelMessageRows: ChannelMessage[];
  persistBackendResourceMutation: (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => void;
  setChannelMessageRows: StateSetter<ChannelMessage[]>;
}

export function createProjectInitiationReviewVoteActions({
  addAuditEvent,
  channelActor,
  channelMessageRows,
  persistBackendResourceMutation,
  setChannelMessageRows,
}: CreateProjectInitiationReviewVoteActionsOptions) {
  /**
   * 立项评审投票（intake 评审线程工作卡与优先级排序评审抽屉共用）：把当前用户 voterId
   * 落到评审 message 的 poll.voterIds（一人一票，再次点同选项＝取消），走后端 patch +
   * 审计双写（享 P5-2 离线队列跨刷新持久化）；mock 模式无 resourceApi 时仅本地 setState +
   * 快照镜像 localStorage，行为一致无网络。
   */
  const handleCastProjectInitiationReviewVote = (snapshot: ProjectInitiationSnapshot, optionLabel: string) => {
    if (!channelActor) {
      return;
    }

    const reviewMessage = findProjectInitiationReviewMessage(channelMessageRows, snapshot);

    if (!reviewMessage?.poll) {
      return;
    }

    const voteResult = castProjectInitiationReviewVote({
      message: reviewMessage,
      optionLabel,
      voterId: channelActor.id,
    });

    if (!voteResult) {
      return;
    }

    const nextMessage = voteResult.message;
    setChannelMessageRows((current) =>
      current.map((candidate) => (candidate.id === nextMessage.id ? nextMessage : candidate)),
    );

    const auditEvent = buildProjectInitiationReviewVoteAuditEvent({
      actorName: channelActor.name,
      isCancelled: voteResult.isCancelled,
      now: new Date().toISOString(),
      optionLabel: voteResult.optionLabel,
      reviewMessageId: nextMessage.id,
      snapshot,
      voterId: channelActor.id,
    });

    addAuditEvent(auditEvent, { openPanel: false });
    persistBackendResourceMutation(
      (api) => persistProjectInitiationReviewVoteResources(api, { auditEvent, message: nextMessage }),
      {
        operation: 'initiation_review.vote_cast',
        resourceId: nextMessage.id,
        resourceTable: 'channel_messages/audit_events',
      },
    );
  };

  return {
    handleCastProjectInitiationReviewVote,
  };
}
