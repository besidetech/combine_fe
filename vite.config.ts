import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  server: {host: '0.0.0.0', port: 8081, strictPort: true, proxy: {
    '/api': {target: process.env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:8001', changeOrigin: true},
    '/auth': {target: process.env.KEYCLOAK_URL ?? 'https://auth.besidetech.it', changeOrigin: true, secure: true, rewrite: p => p.replace(/^\/auth/, '')},
  }},
})
