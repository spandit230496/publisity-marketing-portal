import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The Frappe backend runs on port 8789 (vocal.local site).
// The Vite dev server proxies /api to it so the Frappe session cookie flows
// same-origin and no CORS is required. For production, nginx does the same.
const FRAPPE_BASE = process.env.FRAPPE_BASE || 'http://75.119.146.124:8789';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: FRAPPE_BASE,
        changeOrigin: true,
      },
      // Serve uploaded files (QR code, logos) same-origin from Frappe
      '/files': {
        target: FRAPPE_BASE,
        changeOrigin: true,
      },
    },
  },
});
