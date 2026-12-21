/* Configures React builds, shared test setup, and coverage reporting. */

import { defineConfig, type ViteUserConfig } from 'vite-plus'
import react from '@vitejs/plugin-react'

// https://viteplus.dev/config/
const config: ViteUserConfig = defineConfig({
  plugins: [react()],
  test: {
    include: ['src/**/*.{test,spec}.{ts,tsx}', 'server/**/*.test.ts'],
    setupFiles: ['./src/test/setup.ts'],
    unstubGlobals: true,
    unstubEnvs: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}', 'server/**/*.ts', 'api/**/*.ts'],
      exclude: ['server/**/*.test.ts', 'src/**/*.test.{ts,tsx}', 'src/**/*.d.ts', 'src/test/**'],
      reporter: ['text-summary', 'html'],
    },
  },
})

export default config
