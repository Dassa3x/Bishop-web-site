import { defineConfig, loadEnv, type Plugin, type ViteDevServer, type PreviewServer } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function websiteApi(env: Record<string, string>): Plugin {
  const attach = async (server: ViteDevServer | PreviewServer) => {
    const { createWebsiteApi } = await import('./server/api.mjs')
    const api = createWebsiteApi({ ...env, ...process.env })
    server.middlewares.use(api.middleware)
    server.httpServer?.once('close', api.close)
  }
  return { name: 'bishop-website-api', configureServer: attach, configurePreviewServer: attach }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), websiteApi(loadEnv(mode, process.cwd(), 'BISHOP_'))],
  server: {
    host: '0.0.0.0',
    port: 5174,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4174,
    allowedHosts: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
}))
