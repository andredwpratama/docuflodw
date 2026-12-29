import { fileURLToPath } from 'node:url'
import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// `vite` serves the local Worker (stubbed AI, test sign-in). `vite build` always takes the
// production config, so neither can reach a deployed bundle.
export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    tailwindcss(),
    cloudflare({ configPath: command === 'build' ? 'wrangler.jsonc' : 'wrangler.local.jsonc' }),
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5182, strictPort: true },
}))
