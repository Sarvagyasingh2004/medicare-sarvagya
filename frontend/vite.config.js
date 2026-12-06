import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Content-Security-Policy for the production build: the browser will only run
// our own scripts and only talk to our own origin + the API. If an attacker
// ever managed to inject HTML, inline <script> and calls to other sites are
// blocked. (Dev server is left alone - Vite's hot reload needs inline scripts.)
function contentSecurityPolicy(apiUrl) {
  const api = new URL(apiUrl).origin;
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'", // toast library injects its styles at runtime
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self' ${api}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  return {
    name: 'medicare-csp',
    apply: 'build',
    transformIndexHtml: (html) => html.replace(
      '<head>',
      `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`
    ),
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), tailwindcss(), contentSecurityPolicy(env.VITE_API_URL || 'http://localhost:4000/api')],
    server: {
      port: 5173,      // the backend's CORS allows this origin (CLIENT_URL)
      strictPort: true,
    },
    preview: {
      port: 4173,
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
  };
});
