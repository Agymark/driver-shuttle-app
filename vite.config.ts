import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // The map chunk (MapLibre) is large by nature and loads lazily.
  build: { chunkSizeWarningLimit: 1300 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
