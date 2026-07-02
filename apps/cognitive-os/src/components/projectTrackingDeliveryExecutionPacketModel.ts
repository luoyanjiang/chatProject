export type ProjectTrackingDeliveryExecutionItem = {
  brdCanvasTitle: string;
  communicationIssueSummary: string;
  executionSource: '内置 List' | '外接 Jira';
  launchSummary: string;
  missingOwnerRequirementCount: number;
  missingPrdLinkRequirementCount: number;
  overdueRequirementCount: number;
  requirementDone: number;
  requirementListSummary: string;
  requirementProgress: number;
  requirementTotal: number;
  riskStars: number;
  workflowLabel: string;
};

export type ProjectTrackingNextActionKey = 'effect' | 'risk' | 'sync';

export type ProjectTrackingNextAction = {
  key: ProjectTrackingNextActionKey;
  label: string;
  summary: string;
};

export type ProjectTrackingReviewContext = {
  brdLabel: string;
  decisionConfirmationLabel?: string;
  decisionConfirmationVoteCount?: number;
  decisionLabel: string;
  milestoneLabel: string;
  voteSummary: string;
};

export type ProjectTrackingDeliveryExecutionGroup = {
  items: Array<{
    detail: string;
    label: string;
    value: string;
  }>;
  label: string;
  summary: string;
  tone: 'critical' | 'info' | 'success' | 'warning';
};

const isPlaceholderProjectEffectSummary = (summary: string) =>
  summary.trim().startsWith('待项目 Owner') || summary.trim().startsWith('待项目成员');

export const buildProjectTrackingDeliveryExecutionPacket = (
  item: ProjectTrackingDeliveryExecutionItem,
  effectSummary: string,
  effectLink: string,
  nextAction: ProjectTrackingNextAction,
  reviewContext?: ProjectTrackingReviewContext,
  savedRiskNote?: string,
): ProjectTrackingDeliveryExecutionGroup[] => {
  const remainingRequirementCount = Math.max(0, item.requirementTotal - item.requirementDone);
  const hasRecordedEffect = effectSummary.trim().length > 0 && !isPlaceholderProjectEffectSummary(effectSummary);
  const hasEffectLink = effectLink.trim().length > 0;
  const hasSavedRiskNote = Boolean(savedRiskNote?.trim());
  const ownerRiskDetail = hasSavedRiskNote
    ? savedRiskNote?.trim() ?? ''
    : '等待 Owner 在项目频道或跟进详情里补充风险描述。';

  return [
    {
      items: [
        {
          detail: '来自项目需求 List 或外部执行系统的需求总数。',
          label: '需求总数',
          value: String(item.requirementTotal),
        },
        {
          detail: '已完成或已验收的需求数量。',
          label: '已完成',
          value: String(item.requirementDone),
        },
        {
          detail: '仍需 Owner、产品、研发或测试继续推进的需求。',
          label: '剩余需求',
          value: String(remainingRequirementCount),
        },
        {
          detail: item.overdueRequirementCount > 0 ? '存在逾期未完成需求，需要回到项目频道处理。' : '当前未发现逾期未完成需求。',
          label: '逾期需求',
          value: String(item.overdueRequirementCount),
        },
      ],
      label: '需求台账',
      summary: '先看需求是否真实推进，而不是只看项目状态。',
      tone: item.overdueRequirementCount > 0 ? 'critical' : remainingRequirementCount > 0 ? 'warning' : 'success',
    },
    {
      items: [
        {
          detail: item.missingOwnerRequirementCount > 0 ? '未完成需求缺少产品、开发或测试负责人。' : '未完成需求已有负责人字段。',
          label: 'Owner 缺口',
          value: String(item.missingOwnerRequirementCount),
        },
        {
          detail: item.missingPrdLinkRequirementCount > 0 ? '未完成需求缺少业务需求文档或 PRD 链接。' : '未完成需求已有 PRD 链接。',
          label: 'PRD 缺口',
          value: String(item.missingPrdLinkRequirementCount),
        },
        {
          detail: item.requirementListSummary,
          label: '需求 List',
          value: item.executionSource === '内置 List' ? '使用中' : '同步参考',
        },
        {
          detail: '项目频道置顶业务需求文档，Owner 按固定 Canvas 模板维护。',
          label: 'BRD Canvas',
          value: item.brdCanvasTitle,
        },
      ],
      label: '责任与文档',
      summary: '责任人和 PRD 是需求可交付的最低门槛。',
      tone: item.missingOwnerRequirementCount > 0 || item.missingPrdLinkRequirementCount > 0 ? 'warning' : 'success',
    },
    {
      items: [
        {
          detail: `当前项目执行事实来自${item.executionSource}。`,
          label: '执行源',
          value: item.executionSource,
        },
        {
          detail: '需求和开发故事沿用租户统一工作流，不在项目管理页单独造状态。',
          label: '工作流状态',
          value: item.workflowLabel.replace(/^租户统一工作流：/, ''),
        },
        {
          detail: reviewContext?.voteSummary ?? '等待项目频道确认评审结论或资源承诺。',
          label: '评审来源',
          value: reviewContext?.decisionLabel ?? '待频道确认',
        },
        {
          detail: reviewContext?.decisionConfirmationLabel
            ? `项目频道已同步：${reviewContext.decisionConfirmationLabel}`
            : '等待项目频道同步立项结论、资源承诺或评审确认。',
          label: '同步状态',
          value: reviewContext?.decisionConfirmationLabel ?? '待同步',
        },
      ],
      label: '流程与协同',
      summary: '确认执行真相、评审来源和频道同步没有断链。',
      tone: reviewContext?.decisionConfirmationLabel ? 'success' : 'info',
    },
    {
      items: [
        {
          detail: item.launchSummary,
          label: '上线内容',
          value: item.requirementDone >= item.requirementTotal ? '已验收' : '交付中',
        },
        {
          detail: '一星低风险，五星高风险。',
          label: '风险星级',
          value: `${item.riskStars}/5`,
        },
        {
          detail: ownerRiskDetail,
          label: 'Owner 风险',
          value: hasSavedRiskNote ? '已补充' : '待补充',
        },
        {
          detail: item.communicationIssueSummary,
          label: '沟通问题',
          value: item.communicationIssueSummary.includes('偏少') ? '待补证' : '有上下文',
        },
      ],
      label: '上线与风险',
      summary: '把上线范围、风险星级和 Owner 风险放在同一张执行卡里。',
      tone: item.riskStars >= 4 ? 'critical' : hasSavedRiskNote ? 'info' : 'warning',
    },
    {
      items: [
        {
          detail: hasRecordedEffect ? effectSummary : '等待 Owner 填写效果内容并同步到项目频道。',
          label: '效果回收',
          value: hasRecordedEffect ? '已填写' : '待填写',
        },
        {
          detail: hasEffectLink ? effectLink.trim() : '需要补充分析链接或效果看板。',
          label: '分析链接',
          value: hasEffectLink ? '已配置' : '待补链接',
        },
        {
          detail: item.requirementProgress >= 80 ? '可准备复盘材料和上线效果验证。' : '继续完成剩余需求后再进入复盘准备。',
          label: '复盘准备',
          value: item.requirementProgress >= 80 ? '已接近' : '未到达',
        },
        {
          detail: nextAction.summary,
          label: '下一步动作',
          value: nextAction.label,
        },
      ],
      label: '效果与复盘',
      summary: '确认上线效果是否能进入复盘和知识回流。',
      tone: hasRecordedEffect && hasEffectLink ? 'success' : 'warning',
    },
  ];
};
