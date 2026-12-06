import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,      // the backend's CORS allows this origin (CLIENT_URL)
    strictPort: true,
  },
  build: {
    rolldownOptions: {
      output: {
        // Put big libraries in their own files. They rarely change, so the
        // browser keeps them cached when only our app code is updated.
        // (Pages are already split by React.lazy in App.jsx.)
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'router', test: /node_modules[\\/]react-router/ },
            { name: 'forms', test: /node_modules[\\/](zod|react-hook-form|@hookform)[\\/]/ },
            { name: 'charts', test: /node_modules[\\/](recharts|d3-|victory-vendor|es-toolkit|@reduxjs|immer|reselect|redux|use-sync-external-store|react-redux|decimal\.js-light|eventemitter3|tiny-invariant)/ },
          ],
        },
      },
    },
  },
});
