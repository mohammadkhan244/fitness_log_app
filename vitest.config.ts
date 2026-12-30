import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    env: { VITE_APP_PASSPHRASE: 'test', VITE_WORKOUT_LOG_DATA_SOURCE_ID: 'test-ds', TZ: 'America/New_York' },
  },
});
