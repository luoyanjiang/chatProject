import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const parsePort = (value: string | undefined, fallback: number) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

const parseAllowedHosts = (value: string | undefined) => {
  const normalized = value?.trim()

  if (!normalized) {
    return undefined
  }

  if (normalized === '*' || normalized.toLowerCase() === 'all') {
    return true
  }

  return normalized
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendPort = parsePort(env.COGNITIVE_OS_API_PORT ?? env.PORT, 4180)
  const proxyTarget = (env.COGNITIVE_OS_PROXY_TARGET ?? `http://127.0.0.1:${backendPort}`).trim()
  const webHost = env.COGNITIVE_OS_WEB_HOST?.trim() || '127.0.0.1'
  const previewHost = env.COGNITIVE_OS_PREVIEW_HOST?.trim() || webHost
  const allowedHosts = parseAllowedHosts(env.COGNITIVE_OS_WEB_ALLOWED_HOSTS)

  return {
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            const normalizedId = id.replace(/\\/g, '/')

            if (!normalizedId.includes('node_modules')) {
              if (
                normalizedId.includes('/src/components/ChannelCanvasTable') ||
                normalizedId.includes('/src/components/channelCanvasTable') ||
                normalizedId.includes('/src/components/useChannelCanvasTable')
              ) {
                return 'channel-canvas-table'
              }

              if (normalizedId.includes('/src/components/ChannelCanvasListBlockEditor')) {
                return 'channel-canvas-list-editor'
              }

              if (normalizedId.includes('/src/components/ChannelCanvasMediaBlockEditor')) {
                return 'channel-canvas-media-editor'
              }

              if (normalizedId.includes('/src/components/ChannelCanvasVersionHistoryDialog')) {
                return 'channel-canvas-history'
              }

              if (
                normalizedId.includes('/src/components/ChannelCanvasDocumentDiscussionPanel') ||
                normalizedId.includes('/src/components/ChannelCanvasDocumentComments')
              ) {
                return 'channel-canvas-collaboration'
              }

              if (
                normalizedId.includes('/src/components/ChannelCanvasEvidenceWorkbench') ||
                normalizedId.includes('/src/components/channelCanvasEvidenceWorkbenchModel')
              ) {
                return 'channel-canvas-evidence'
              }

              if (normalizedId.includes('/src/components/ChannelArtifactPermissionsPanel')) {
                return 'channel-artifact-permissions'
              }

              if (normalizedId.includes('/src/components/ChannelCanvasDirectoryManagerDialog')) {
                return 'channel-canvas-directory-dialog'
              }

              if (normalizedId.includes('/src/components/channelCanvasExportModel')) {
                return 'channel-canvas-export'
              }

              if (
                normalizedId.includes('/src/components/ChannelCanvas') ||
                normalizedId.includes('/src/components/channelCanvas') ||
                normalizedId.includes('/src/components/useChannelCanvas')
              ) {
                return 'channel-canvas'
              }

              if (
                normalizedId.includes('/src/components/ChannelList') ||
                normalizedId.includes('/src/components/channelList')
              ) {
                return 'channel-lists'
              }

              if (normalizedId.includes('/src/components/SlackWorkflowBuilderWorkspace')) {
                return 'workflow-builder'
              }

              if (normalizedId.includes('/src/components/SignalHubWorkflowDashboard')) {
                return 'workflow-dashboard'
              }

              if (normalizedId.includes('/src/components/PersonalAgentBuilderView')) {
                return 'personal-agent-builder'
              }

              if (normalizedId.includes('/src/domain/channelWorkflowDrafts')) {
                return 'workflow-drafts'
              }

              if (
                normalizedId.includes('/src/domain/channelWorkflow') ||
                normalizedId.includes('/src/domain/workflow')
              ) {
                return 'workflow-domain'
              }

              if (
                normalizedId.includes('/src/components/ChannelContext') ||
                normalizedId.includes('/src/components/ChannelDaily') ||
                normalizedId.includes('/src/components/ChannelDiscussion') ||
                normalizedId.includes('/src/components/ChannelHeader') ||
                normalizedId.includes('/src/components/ChannelInsight') ||
                normalizedId.includes('/src/components/ChannelMessage') ||
                normalizedId.includes('/src/components/channelMessage') ||
                normalizedId.includes('/src/components/ChannelParticipants') ||
                normalizedId.includes('/src/components/ChannelPinned') ||
                normalizedId.includes('/src/components/ChannelThread')
              ) {
                return 'channel-discussion'
              }

              if (normalizedId.includes('/src/components/ChannelsView')) {
                return 'channels-view'
              }

              if (
                normalizedId.includes('/src/components/ChannelGovernance') ||
                normalizedId.includes('/src/components/ChannelSmart') ||
                normalizedId.includes('/src/components/ChannelWorkbench') ||
                normalizedId.includes('/src/components/ChannelWorkspace')
              ) {
                return 'channel-shell'
              }

              if (
                normalizedId.includes('/src/components/Channel')
              ) {
                return 'channels'
              }

              if (
                normalizedId.includes('/src/domain/backend') ||
                normalizedId.includes('/src/domain/enterpriseAccess') ||
                normalizedId.includes('/src/domain/governance') ||
                normalizedId.includes('/src/domain/identityAccess')
              ) {
                return 'domain-backend'
              }

              if (
                normalizedId.includes('/src/domain/worker') ||
                normalizedId.includes('/src/domain/production') ||
                normalizedId.includes('/src/domain/projectManagement') ||
                normalizedId.includes('/src/domain/projectStatus') ||
                normalizedId.includes('/src/domain/connector') ||
                normalizedId.includes('/src/domain/postLaunchReview')
              ) {
                return 'domain-operations'
              }

              if (
                normalizedId.includes('/src/domain/signalHubSearch') ||
                normalizedId.includes('/src/domain/signalHubDirectory') ||
                normalizedId.includes('/src/domain/dailyCognitiveDiff') ||
                normalizedId.includes('/src/domain/externalSource')
              ) {
                return 'domain-search'
              }

              if (
                normalizedId.includes('/src/domain/opportunity') ||
                normalizedId.includes('/src/domain/idea') ||
                normalizedId.includes('/src/domain/research') ||
                normalizedId.includes('/src/domain/handoff')
              ) {
                return 'domain-opportunity'
              }

              if (
                normalizedId.includes('/src/domain/mockApi') ||
                normalizedId.includes('/src/domain/sampleData')
              ) {
                return 'domain-demo'
              }

              if (
                normalizedId.includes('/src/domain/channel') ||
                normalizedId.includes('/src/domain/context') ||
                normalizedId.includes('/src/domain/actionItem') ||
                normalizedId.includes('/src/domain/agentRole') ||
                normalizedId.includes('/src/domain/aiEvent') ||
                normalizedId.includes('/src/domain/riskPriority') ||
                normalizedId.includes('/src/domain/validationLab')
              ) {
                return 'domain-channel'
              }

              if (normalizedId.includes('/src/domain/')) {
                return 'domain'
              }

              if (
                normalizedId.includes('/src/app/AppIdeaRoute') ||
                normalizedId.includes('/src/app/appIdea') ||
                normalizedId.includes('/src/app/appOpportunity') ||
                normalizedId.includes('/src/app/appProjectPackage') ||
                normalizedId.includes('/src/components/Idea') ||
                normalizedId.includes('/src/components/Opportunity') ||
                normalizedId.includes('/src/components/Handoff') ||
                normalizedId.includes('/src/components/MetricBars') ||
                normalizedId.includes('/src/components/PackageView') ||
                normalizedId.includes('/src/components/projectExecution')
              ) {
                return 'workspace-ideas'
              }

              if (
                normalizedId.includes('/src/app/AppKnowledgeRoute') ||
                normalizedId.includes('/src/app/appKnowledge') ||
                normalizedId.includes('/src/components/Knowledge')
              ) {
                return 'workspace-knowledge'
              }

              if (
                normalizedId.includes('/src/app/appAgentModel') ||
                normalizedId.includes('/src/app/appManagedAgent') ||
                normalizedId.includes('/src/components/Agent')
              ) {
                return 'workspace-agents'
              }

              if (
                normalizedId.includes('/src/app/AppOperationsRoute') ||
                normalizedId.includes('/src/app/appAudit') ||
                normalizedId.includes('/src/app/appConnector') ||
                normalizedId.includes('/src/app/appWorker') ||
                normalizedId.includes('/src/app/useAppConnector') ||
                normalizedId.includes('/src/app/useAppOperations') ||
                normalizedId.includes('/src/components/Backend') ||
                normalizedId.includes('/src/components/Connector') ||
                normalizedId.includes('/src/components/ExternalScanner') ||
                normalizedId.includes('/src/components/FailureRemediation') ||
                normalizedId.includes('/src/components/Governance') ||
                normalizedId.includes('/src/components/InnovationOperations') ||
                normalizedId.includes('/src/components/Operations') ||
                normalizedId.includes('/src/components/ProjectStatus') ||
                normalizedId.includes('/src/components/ResourceMutation') ||
                normalizedId.includes('/src/components/Worker') ||
                normalizedId.includes('/src/components/WorkflowOutbox')
              ) {
                return 'workspace-operations'
              }

              if (
                normalizedId.includes('/src/components/Settings') ||
                normalizedId.includes('/src/components/settingsModel')
              ) {
                return 'workspace-settings'
              }

              if (
                normalizedId.includes('/src/app/appSignalHub') ||
                normalizedId.includes('/src/app/useAppSignalHub') ||
                normalizedId.includes('/src/components/SignalHub') ||
                normalizedId.includes('/src/app/AppSignalHubRoutes')
              ) {
                return 'workspace-signalhub'
              }

              if (
                normalizedId.includes('/src/app/appNavigation') ||
                normalizedId.includes('/src/app/AppHeader') ||
                normalizedId.includes('/src/components/AppHeader') ||
                normalizedId.includes('/src/components/AppSidebar')
              ) {
                return 'app-shell'
              }

              if (
                normalizedId.includes('/src/app/appChannelMessageSendActions') ||
                normalizedId.includes('/src/app/appChannelMessageQuickActions')
              ) {
                return 'app-channel-message-actions'
              }

              if (normalizedId.includes('/src/app/appChannelWorkflowCommandActions')) {
                return 'app-channel-workflow-actions'
              }

              if (
                normalizedId.includes('/src/components/signalHubInboxModel') ||
                normalizedId.includes('/src/components/signalHubNotificationDeliveryModel')
              ) {
                return 'signalhub-inbox-model'
              }

              if (
                normalizedId.includes('/src/app/AppProjectRoutes') ||
                normalizedId.includes('/src/app/appProjectExecutionActions') ||
                normalizedId.includes('/src/app/useAppProjectDelivery') ||
                normalizedId.includes('/src/components/ProjectExecutionViews') ||
                normalizedId.includes('/src/components/ProjectWorkflowViews')
              ) {
                return 'project-delivery'
              }

              if (normalizedId.includes('/src/components/ProjectPriorityWorkbench')) {
                return 'project-priority-workbench'
              }

              if (normalizedId.includes('/src/components/') || normalizedId.includes('/src/app/')) {
                return 'workspaces'
              }

              return undefined
            }

            if (normalizedId.includes('/docx/')) {
              return 'docx-vendor'
            }

            if (normalizedId.includes('/react/') || normalizedId.includes('/react-dom/')) {
              return 'react-vendor'
            }

            if (normalizedId.includes('/lucide-react/')) {
              return 'icons-vendor'
            }

            return 'vendor'
          },
        },
      },
    },
    plugins: [react()],
    test: {
      setupFiles: ['./src/test/setupEnv.ts'],
      // 整页 App 集成用例要渲染整个 App 并驱动大量 userEvent；vitest 默认 5s 在 CI/容器
      // 满并发跑全套时会因 CPU 争用而误超时（断言错误仍会快速抛出，不受影响）。给更宽的基线。
      testTimeout: 20000,
      hookTimeout: 20000,
    },
    preview: {
      allowedHosts,
      host: previewHost,
      port: parsePort(env.COGNITIVE_OS_PREVIEW_PORT, 4173),
      proxy: {
        '/api': {
          changeOrigin: true,
          target: proxyTarget,
        },
      },
    },
    server: {
      allowedHosts,
      host: webHost,
      port: parsePort(env.COGNITIVE_OS_WEB_PORT, 5173),
      proxy: {
        '/api': {
          changeOrigin: true,
          target: proxyTarget,
        },
      },
    },
  }
})
