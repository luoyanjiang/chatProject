# 08 Agent Roles Orchestration AI 角色编排

## 1. 模块目标

AI 角色编排负责让多个 AI 角色在频道、Idea、调研、立项和复盘中分工协作，而不是让一个通用 AI 包办所有事情。

## 2. 默认角色

| 角色 | 职责 | 默认模式 |
| --- | --- | --- |
| 机会观察员 | 发现信号、知识缺口和主题升温 | 观察 |
| 研究员 | 调研内部外部证据 | 响应 |
| 反方审查员 | 找反证、失败案例和风险 | 协作 |
| 本体联络员 | 调用知识平台映射本体和案例 | 响应 |
| 主持人 | 收敛讨论、生成决策和行动 | 协作 |
| 项目转译员 | 把 Idea 转成立项包和任务 | 响应 |
| 复盘教练 | 组织复盘和学习回流 | 协作 |

## 3. 参与模式

```text
观察：不发言，只结构化和生成候选。
响应：被 @ 或按钮触发才发言。
协作：关键节点可主动建议。
主持：可主动推动议程和收敛，但不能越过审批。
```

## 4. 编排规则

- 同一触发事件默认只有一个主发言 AI。
- 多个 AI 可以在后台生成候选意见，由主持人或频道协调器合并输出。
- 合规、安全、隐私类高风险角色可以抢占。
- 频道管理员可以关闭某个 AI 角色或降级为观察。
- AI 角色新增、模式调整和移除必须审计。

## 5. AgentTrace

每次 Agent 动作必须记录：

```ts
interface AgentTrace {
  id: string;
  runId: string;
  roleTemplateId: string;
  agentRole: string;
  triggerType: string;
  triggerObjectId: string;
  channelId?: string;
  ideaId?: string;
  inputRefs: string[];
  toolCalls: Array<{ toolName: string; status: string; latencyMs?: number }>;
  outputRefs: string[];
  riskLevel: 'L0' | 'L1' | 'L2' | 'L3' | 'L4';
  approvalStatus: 'not_required' | 'pending' | 'approved' | 'rejected';
  policy: {
    participationMode: '观察' | '响应' | '协作' | '主持';
    maxRiskLevel: 'L0' | 'L1' | 'L2' | 'L3' | 'L4';
    requiresApproval: boolean;
    evidenceRequired: boolean;
  };
  handoffMetadata: {
    targetRole?: string;
    nextAction: string;
    outputSummary: string;
  };
  createdAt: string;
}
```

## 6. 页面设计

### 6.1 频道 AI 角色面板

展示：

- 已加入 AI
- 角色定位
- 参与模式
- 最近动作
- 权限边界
- 是否可主动发言

操作：

```text
添加 AI 角色
调整参与模式
暂停 AI
查看 trace
移除 AI
```

### 6.2 Agent 运行详情

展示：

- 触发原因
- 输入引用
- 工具调用
- 输出内容
- 风险等级
- 审批状态
- 后续动作

### 6.3 模型与厂商配置

系统设置提供 AI Agent 模型配置面板，按 Agent 工作负载配置模型厂商、默认模型、fallback、endpoint、credential ref 和敏感数据策略。首版内置两类 catalog：

- 远程托管：OpenAI、Anthropic Claude、Google Gemini、DeepSeek、通义千问 Qwen / DashScope。
- 本地 / 开源运行时：Ollama、LM Studio、vLLM / 内网开源模型。

配置原则：

- 不在前端保存明文密钥，只展示 `secret://llm/...` 引用。
- 频道讨论、Daily Diff、Idea 调研、立项拆解可以使用远程模型，但必须遵守权限与敏感数据审批。
- 本地敏感材料预处理默认使用本地运行时，不配置远程 fallback，避免私有材料外发。
- OpenAI-compatible provider 统一按 base URL + model + credential ref 适配；非兼容协议通过专用 adapter 接入。

后端资源边界：

- `agent_model_providers` 保存厂商 catalog、协议、默认 base URL、默认模型和能力标签。
- `agent_model_routes` 保存每个 Agent 工作负载的 provider/model/fallback/credentialRef/policy。
- `service_credentials` 只保存 `secretRef`、状态、scope 和 service account，不保存明文密钥。
- `POST /api/workspaces/:workspaceId/agent-model-routes/:routeId/dry-run` 用于测试路由；如果 secret 仍是引用未解析，返回 `not_configured + missingFields=["resolvedSecret"]`。
- 模型资源写入和 dry-run 走企业 RBAC 的 `connector.config_validate` 权限，并写入 `audit_events`。

## 7. 治理规则

- AI 不能读取用户无权限访问的频道内容。
- AI 主动推荐跨频道内容必须先权限过滤。
- L3/L4 动作必须进入人工审批。
- AI 输出必须带证据和不确定性。
- 用户可以要求 AI “只观察不参与”。

## 8. 验收标准

- 频道管理员能添加和调整 AI 角色。
- AI 动作能记录 AgentTrace。
- 高风险 AI 动作进入审批队列。
- 多 AI 同时触发时只有一个主输出。
- 后台运营能看到 AgentTrace 数量、高风险 trace、需审批 trace、角色模板和下一步交接动作。
