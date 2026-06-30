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
                normalizedId.includes('/src/components/SlackWorkflowBuilderWorkspace') ||
                normalizedId.includes('/src/components/SignalHubWorkflowDashboard') ||
                normalizedId.includes('/src/domain/channelWorkflow') ||
                normalizedId.includes('/src/domain/workflow')
              ) {
                return 'workflow'
              }

              if (
                normalizedId.includes('/src/components/ChannelCanvas') ||
                normalizedId.includes('/src/components/ChannelWorkArtifacts') ||
                normalizedId.includes('/src/components/channelCanvas') ||
                normalizedId.includes('/src/components/ChannelList') ||
                normalizedId.includes('/src/components/channelList')
              ) {
                return 'channel-artifacts'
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

              if (normalizedId.includes('/src/domain/')) {
                return 'domain'
              }

              if (normalizedId.includes('/src/components/') || normalizedId.includes('/src/app/')) {
                return 'workspaces'
              }

              return undefined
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
