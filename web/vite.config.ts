import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run dev -w web` proxies like nginx does in compose
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/auth': { target: 'http://localhost:3001', rewrite: (p) => p.replace('/api', '') },
      '/api/tickets': { target: 'http://localhost:3002', rewrite: (p) => p.replace('/api', '') },
    },
  },
});
