import { brotliCompressSync } from 'node:zlib'
import { loadEnv } from 'vite'
import { scores } from './server/scores.js'

function addScores(server) {
  const env = loadEnv(server.config.mode, server.config.root, ['ADMIN_', 'SCORE_'])
  const api = scores(env.SCORE_FILE, env.ADMIN_PASSWORD)
  server.httpServer?.once('close', api.close)
  server.middlewares.use(api)
}

export default {
  build: {
    rollupOptions: {
      input: ['index.html', 'admin/index.html'],
      output: { manualChunks: id => id.includes('/node_modules/three/') ? 'three' : undefined }
    }
  },
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/*.sqlite*', '**/test-results/**'] }
  },
  plugins: [
    { name: 'scores', configureServer: addScores, configurePreviewServer: addScores },
    {
      name: 'compress-assets', apply: 'build', enforce: 'post',
      generateBundle(_, bundle) {
        for (const item of Object.values(bundle)) {
          if (!/\.(js|css)$/.test(item.fileName)) continue
          const source = brotliCompressSync(item.type === 'chunk' ? item.code : item.source)
          this.emitFile({ type: 'asset', fileName: item.fileName + '.br', source })
        }
      }
    }
  ]
}
