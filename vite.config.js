import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { devLeaderboardApi } from './server/dev-api.js';

export default defineConfig({
  plugins: [react(), devLeaderboardApi()],
});
