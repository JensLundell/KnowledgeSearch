import { defineConfig, type ViteUserConfig } from 'vite-plus'
import react from '@vitejs/plugin-react'

// https://viteplus.dev/config/
const config: ViteUserConfig = defineConfig({
  plugins: [react()],
})

export default config
