import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// /api aur /uploads requests backend (port 5000) ko forward => cookies same-origin rehti hain, CORS issue nahi
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
      '/uploads': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
});