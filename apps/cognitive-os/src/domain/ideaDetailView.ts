import type {
  Channel,
  ChannelMessage,
  IdeaRecord,
  IdeaResearchDossier,
  PostLaunchAnalysisModel,
  PostLaunchReviewSession,
  ProjectHandoffPayload,
  ReviewKnowledgeIntakePackage,
} from './types';

export interface IdeaDetailViewModel {
  header: {
    ideaId: string;
    title: string;
    ownerName: string;
    sourceChannelName: string;
    status: IdeaRecord['status'];
  };
  discussion: {
    messages: ChannelMessage[];
    aiCanAssist: boolean;
  };
  evidence: {
    items: IdeaRecord['evidence'];
    assumptionCount: number;
    riskCount: number;
  };
  research: {
    status: IdeaResearchDossier['status'];
    canRunAiResearch: boolean;
    questionCount: number;
    feasibilityScore: number;
  };
  handoff: {
    status: ProjectHandoffPayload['status'];
    workItemCount: number;
    documentCount: number;
  };
  analysis: {
    status: PostLaunchAnalysisModel['status'];
    achievementRate: number;
    metricSqlSnippets: string[];
  };
  review: {
    title: string;
    status: PostLaunchReviewSession['status'];
    participantCount: number;
    knowledgeArtifactCount: number;
  };
}

export function buildIdeaDetailViewModel({
  analysis,
  channel,
  handoff,
  idea,
  messages,
  researchDossier,
  reviewKnowledgeIntakePackage,
  reviewSession,
}: {
  analysis: PostLaunchAnalysisModel;
  channel: Channel;
  handoff: ProjectHandoffPayload;
  idea: IdeaRecord;
  messages: ChannelMessage[];
  researchDossier: IdeaResearchDossier;
  reviewKnowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  reviewSession: PostLaunchReviewSession;
}): IdeaDetailViewModel {
  const channelMessages = messages.filter((message) => message.channelId === idea.sourceChannelId);

  return {
    header: {
      ideaId: idea.id,
      title: idea.title,
      ownerName: idea.ownerName ?? '待频道管理员指定',
      sourceChannelName: channel.name,
      status: idea.status,
    },
    discussion: {
      messages: channelMessages,
      aiCanAssist: researchDossier.status !== 'completed',
    },
    evidence: {
      items: idea.evidence,
      assumptionCount: idea.assumptions.length,
      riskCount: idea.risks.length,
    },
    research: {
      status: researchDossier.status,
      canRunAiResearch: researchDossier.status === 'ready_for_human_review',
      questionCount: researchDossier.researchQuestions.length,
      feasibilityScore: researchDossier.feasibility.score,
    },
    handoff: {
      status: handoff.status,
      workItemCount: handoff.workItems.length,
      documentCount: handoff.documents.length,
    },
    analysis: {
      status: analysis.status,
      achievementRate: analysis.overallAchievementRate,
      metricSqlSnippets: analysis.metricModels.map((metric) => metric.sql),
    },
    review: {
      title: reviewSession.title,
      status: reviewSession.status,
      participantCount: reviewSession.participants.length,
      knowledgeArtifactCount: reviewKnowledgeIntakePackage.artifacts.length,
    },
  };
}
