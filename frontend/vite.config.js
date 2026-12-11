import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Configuration Vite — AI Avatar frontend.
 *
 * Deux points importants :
 * 1. `server.proxy` : en développement, les appels `/api/...` du navigateur sont
 *    relayés vers le backend FastAPI. Le navigateur ne voit qu'une seule origine
 *    (localhost:5173), donc pas de problème de CORS pendant le développement.
 * 2. `test` : configuration de Vitest (environnement DOM simulé par jsdom).
 *
 * L'URL du backend n'est pas codée en dur : elle vient de `VITE_PROXY_TARGET`
 * (fichier frontend/.env), avec une valeur par défaut pour le développement.
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxyTarget = env.VITE_PROXY_TARGET || 'http://localhost:8000'

  return {
    plugins: [react()],

    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },

    build: {
      outDir: 'dist',
      sourcemap: false,
      // Three.js est volontairement isolé dans un chunk lazy (> 500 kB).
      // On ne masque pas les vrais problèmes : cette limite ne concerne que
      // le bundle 3D, chargé uniquement sur la page /chat.
      chunkSizeWarningLimit: 900,
      // Three.js est volumineux : on isole les grosses dépendances
      // dans un chunk séparé pour ne pas bloquer le premier affichage.
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('three')) return 'three'
              return 'vendor'
            }
          },
        },
      },
    },

    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/test/setup.js',
      css: true,
      include: ['src/**/*.test.{js,jsx}'],
    },
  }
})
