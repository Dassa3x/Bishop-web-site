import { defineConfig, loadEnv, type Plugin, type ViteDevServer, type PreviewServer } from 'vite'
import { createReadStream, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function websiteApi(env: Record<string, string>): Plugin {
  const attach = async (server: ViteDevServer | PreviewServer) => {
    const runtimeEnv: Record<string, string | undefined> = { ...env, ...process.env }
    const { normalizeSupabaseConfig } = await import('./functions/_lib/supabase-rest.js')
    if (normalizeSupabaseConfig(runtimeEnv)) {
      // With Supabase configured, local dev/preview runs the same Pages Function
      // handler that Cloudflare deploys, backed by the Postgres catalog.
      const { createCloudApiMiddleware } = await import('./server/cloud-api.mjs')
      server.middlewares.use(createCloudApiMiddleware(runtimeEnv))
    } else {
      // Legacy local-only SQLite adapter (no Supabase credentials configured).
      const { createWebsiteApi } = await import('./server/api.mjs')
      const api = createWebsiteApi(runtimeEnv)
      server.middlewares.use(api.middleware)
      server.httpServer?.once('close', api.close)
    }
    const uploadDirectory = resolve(runtimeEnv.BISHOP_UPLOAD_DIR || 'data/uploads')
    server.middlewares.use((request, response, next) => {
      const match = request.url?.split('?')[0].match(/^\/uploads\/([a-f0-9]{36}\.(?:jpg|png|webp))$/)
      if (!match) return next()
      const file = resolve(uploadDirectory, match[1])
      if (!file.startsWith(uploadDirectory + '/') || !existsSync(file)) { response.writeHead(404).end(); return }
      const type = file.endsWith('.jpg') ? 'image/jpeg' : file.endsWith('.png') ? 'image/png' : 'image/webp'
      response.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=86400' })
      createReadStream(file).pipe(response)
    })
  }
  return { name: 'bishop-website-api', configureServer: attach, configurePreviewServer: attach }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), websiteApi(loadEnv(mode, process.cwd(), ['BISHOP_', 'VITE_', 'SUPABASE_']))],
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
