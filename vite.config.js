import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const coachProxyTarget = 'http://localhost:8787'

const coachProxyConfig = {
  target: coachProxyTarget,
  changeOrigin: true,
  selfHandleResponse: false,
  configure: (proxy) => {
    proxy.on('proxyRes', (proxyRes) => {
      proxyRes.socket?.setNoDelay?.(true)
    })
    proxy.on('proxyReq', (proxyReq) => {
      proxyReq.socket?.setNoDelay?.(true)
    })
  },
}

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/coach': coachProxyConfig,
    },
  },
  preview: {
    proxy: {
      '/api/coach': coachProxyConfig,
    },
  },
})
