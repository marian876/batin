import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Rutas relativas para que funcione empaquetado en Electron
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: false,
  },
});
