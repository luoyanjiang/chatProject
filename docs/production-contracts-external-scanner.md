# 真实外部扫描服务 PRD 与 Contract

## 1. 产品定位

外部扫描服务独立部署，负责抓取、解析、去重、合规预检和初步结构化。Cognitive OS 只维护信息源、扫描任务、权限上下文、结果回调、每日洞察和运营审计。

## 2. 扫描工具选型

推荐插件式组合：

| 能力 | 推荐工具 | 用途 |
| --- | --- | --- |
| AI-friendly 抽取 | Crawl4AI | 输出 clean markdown、结构化块、RAG 友好内容 |
| 正文清洗 | Trafilatura | 清洗网页正文、保留来源和发布时间 |
| 高吞吐爬虫 | Scrapy | 规则化站点、队列、重试、限速 |
| 动态页面 | Crawlee / Playwright | JS 渲染页面、浏览器上下文采集 |

首版建议采用 Python worker：Crawl4AI + Trafilatura + Scrapy；仅在确有 JS 渲染需求时启用 Playwright/Crawlee worker。所有 worker 均通过同一 contract 回写 Cognitive OS。

## 3. 中国大陆合规默认策略

默认只允许：

- 官方 API、RSS、公开报告、授权数据源、企业自有内容。
- 公开且未明确禁止抓取的低频页面。
- 只保存摘要、结构化引用、URL、发布时间、hash 和必要片段，不搬运全文。

默认阻断：

- 登录态抓取、绕过验证码或反爬、破解接口、模拟付费访问。
- 批量抓取个人信息目录、用户画像、联系方式、账号数据。
- 批量搬运平台商业数据、评论、交易、招聘等具有竞争敏感性的数据。
- 付费/版权内容全文复制或超出合理引用范围。

合规结论不是法律意见。生产上线前需要由法务确认 source policy、用途、数据保存周期和删除机制。

## 4. Cognitive OS 暴露接口

```http
GET  /api/workspaces/:workspaceId/resources/external_information_sources
GET  /api/workspaces/:workspaceId/resources/external_scanner_jobs
POST /api/external-scanner/webhooks/results
```

scanner worker 拉取 enabled source 和 queued/dispatched job 后执行扫描，再回调 result packet。

企业版部署时，scanner worker 应使用专用 service account 调用上述三个接口，并携带：

```http
x-cognitive-os-service-account-id: svc-external-scanner
```

Cognitive OS 会校验该服务账号是否拥有当前 workspace 的最小动作集合：`scanner.source_manage` 用于读取信息源，`scanner.job_run` 用于读取任务，`scanner.result_ingest` 用于回写扫描结果，并将 scan run 的 `receivedBy` 写为授权后的 service account identity。请求 body 里的 `actor` 仅作为兼容元数据，不能替代该身份头。当前 reference scanner client 支持 `serviceAccountId` 配置，会在资源拉取和结果回调时自动发送此 header。

## 5. Scanner Result V2

机器可读交接物：

- Source preflight example: `docs/examples/external-scanner-source-preflight.approved.json`
- Blocked source audit example: `docs/examples/external-scanner-blocked-source-audit.json`
- JSON Schema: `docs/contracts/external-scanner-result-v2.schema.json`
- 成功样例: `docs/examples/external-scanner-result-v2.succeeded.json`
- 阻断样例: `docs/examples/external-scanner-result-v2.blocked.json`
- TypeScript guard: `apps/cognitive-os/src/domain/externalScannerContract.ts`

scanner worker 在执行任何抓取前先做 source preflight。`gate=approved` 才允许执行正文抓取并回调 result；`gate=requires_legal_review` 只允许保存低敏元数据和提醒，不进入每日洞察；`gate=blocked` 不得抓取、不回传 signal，只输出 blocked source audit，并由 Cognitive OS 管理员在信息源治理页处理。

```ts
interface ExternalScannerSourcePreflightDecisionV1 {
  schemaVersion: 'external-scanner.source-preflight.v1';
  tenantId: string;
  workspaceId: string;
  sourceId: string;
  channelId: string;
  sourceUrl: string;
  evaluatedAt: string;
  gate: 'approved' | 'requires_legal_review' | 'blocked';
  reason: string;
  legalBasis: 'authorized_source' | 'official_api' | 'rss' | 'public_low_risk' | 'manual_upload';
  robotsStatus: 'allowed' | 'disallowed' | 'unknown' | 'not_applicable';
  contentLicense: 'open' | 'unknown' | 'restricted' | 'internal';
  riskFlags: string[];
  permissionScope: string;
  allowedOperations: Array<'scan' | 'metadata_only'>;
  idempotencyKey: string;
}
```

```ts
interface ExternalScannerResultPacketV2 {
  schemaVersion: 'external-scanner.result.v2';
  tenantId: string;
  workspaceId: string;
  jobId?: string;
  externalRunId: string;
  sourceId: string;
  channelId: string;
  status: 'succeeded' | 'failed' | 'blocked';
  fetchedAt: string;
  idempotencyKey: string;
  sourcePolicy: {
    gate: 'approved' | 'requires_legal_review' | 'blocked';
    reason: string;
    reviewedBy?: string;
  };
  legalBasis: 'authorized_source' | 'official_api' | 'rss' | 'public_low_risk' | 'manual_upload';
  robotsStatus: 'allowed' | 'disallowed' | 'unknown' | 'not_applicable';
  contentLicense: 'open' | 'unknown' | 'restricted' | 'internal';
  dedupeHashes: string[];
  signals: ExternalInformationScanSignal[];
  digest: {
    title: string;
    summary: string;
    keyChanges: string[];
    candidateIdeas: string[];
  };
  rawContentRefs: string[];
  riskFlags: Array<'personal_data' | 'copyright' | 'anti_crawl' | 'login_required' | 'paid_content' | 'competitive_sensitive'>;
  errorMessage?: string;
}
```

## 6. 行为规则

- `sourcePolicy.gate=blocked`：不得产生正式 scan run 或 signal，只写审计和管理员提醒。
- `requires_legal_review`：可以保存低敏元数据，但不得进入每日洞察和 Idea 候选。
- `approved`：可生成 `ExternalInformationScanRun`、候选 `Signal` 和频道每日洞察素材。
- 所有 result 必须带 `idempotencyKey`，Cognitive OS 按 key 去重。
- 所有原始内容只能保存在外部对象存储，Cognitive OS 保存 `rawContentRefs`。
- reference scanner client 已实现 preflight：blocked source 不调用 `/api/external-scanner/webhooks/results`，只返回 blocked audit packet，避免把合规风险带入 Cognitive OS 主流程。

## 7. 运营能力

需要后台可观察：source 健康、最近扫描时间、失败原因、合规阻断、重复率、信号转化率、worker 延迟、dead-letter、人工复核队列。
