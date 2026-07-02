import type { ProjectManagementTargetSystem } from './types';

export interface ProjectManagementExternalMappingInput {
  mapping: Record<string, string | undefined>;
  targetSystem: ProjectManagementTargetSystem;
}

export interface ProjectManagementExternalMappingValidation {
  missingFields: string[];
  repairGuidance: string[];
  status: 'blocked' | 'ready';
}

const requiredFieldsByTarget: Record<ProjectManagementTargetSystem, string[]> = {
  feishu: ['spaceId', 'nodeToken', 'owner', 'status', 'documentUrl'],
  generic: ['key', 'title', 'owner', 'status', 'documentUrl'],
  jira: ['projectKey', 'issueType', 'epicLink', 'sourceId', 'owner', 'status'],
  linear: ['teamId', 'projectId', 'owner', 'status', 'documentUrl'],
  plane: ['workspaceSlug', 'projectId', 'owner', 'status', 'documentUrl'],
};

const repairGuidanceByField: Record<string, string> = {
  documentUrl: '补充文档链接映射，才能追溯 BRD、PRD 和复盘材料。',
  epicLink: '补充 Epic Link 字段，才能把需求挂回正确项目容器。',
  issueType: '配置 Jira issueType 映射，区分 Epic、需求和子任务。',
  key: '补充外部 Key 映射，保证 SignalHub 与执行系统可以双向追踪。',
  nodeToken: '补充飞书节点 token，才能把项目材料写入正确空间。',
  owner: '补充 Owner/负责人映射，避免项目跟进时责任人丢失。',
  projectId: '补充外部项目 ID，避免动作包进入错误项目。',
  projectKey: '补充 Jira 项目 Key，避免动作包进入错误项目。',
  sourceId: '补充 SignalHub sourceId 字段，支持幂等回写和审计。',
  spaceId: '补充飞书知识空间 ID，确保交接材料写入正确空间。',
  status: '补充状态字段映射，才能回收真实进度。',
  teamId: '补充 Linear 团队 ID，才能创建到正确团队。',
  title: '补充标题字段映射，避免外部执行项无法识别。',
  workspaceSlug: '补充 Plane workspace slug，才能定位目标工作区。',
};

export const validateProjectManagementExternalMapping = ({
  mapping,
  targetSystem,
}: ProjectManagementExternalMappingInput): ProjectManagementExternalMappingValidation => {
  const requiredFields = requiredFieldsByTarget[targetSystem];
  const missingFields = requiredFields.filter((field) => !mapping[field]?.trim());

  return {
    missingFields,
    repairGuidance:
      missingFields.length > 0
        ? missingFields.map((field) => repairGuidanceByField[field] ?? `补充 ${field} 字段映射。`)
        : ['映射完整，可先进行试运行再提交到外部系统。'],
    status: missingFields.length > 0 ? 'blocked' : 'ready',
  };
};
