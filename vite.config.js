
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const isCloudflarePages = process.env.CF_PAGES === '1'

export default defineConfig({
  plugins: [react()],
  base: isCloudflarePages ? '/' : '/PunjabMusic.in/'
})
