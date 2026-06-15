import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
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

            if (
              normalizedId.includes('/src/app/AppChannelsRoute') ||
              normalizedId.includes('/src/components/ChannelsView') ||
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
})
