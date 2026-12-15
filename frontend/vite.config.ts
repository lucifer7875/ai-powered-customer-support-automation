import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// Dev proxy (FE-016): the browser talks to ONE origin (the app), so the httpOnly login cookies are
// first-party and `API_URL` stays empty. Docker sets the targets to the service names.
const AUTH_TARGET = process.env.AUTH_API_PROXY ?? 'http://localhost:8001';
const TICKET_TARGET = process.env.TICKET_API_PROXY ?? 'http://localhost:8000';

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
  // Pre-bundle every runtime package when the dev server starts. Otherwise Vite finds some only
  // when a page first imports them, rebuilds its bundle and reloads; an open tab can then mix old
  // and new chunks, load React twice and crash with "Cannot read properties of null (useContext)".
  optimizeDeps: {
    include: [
      'class-variance-authority',
      'cn',
      'date-fns',
      'lucide-react',
      'radix-ui',
      'react',
      'react-data-table-component',
      'react-day-picker',
      'react-dom',
      'react-dom/client',
      'react-easy-crop',
      'react-hook-form',
      'react-router',
      'recharts',
      'sonner',
    ],
  },
  server: {
    // First match wins: the auth service paths come before the catch-all `/api`.
    proxy: {
      '/api/auth': AUTH_TARGET,
      '/api/users': AUTH_TARGET,
      '/api/roles': AUTH_TARGET,
      '/api/permissions': AUTH_TARGET,
      '/api': TICKET_TARGET,
    },
  },
});
