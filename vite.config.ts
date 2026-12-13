import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import dts from 'vite-plugin-dts'
import { createKanmonWebComponentConfig } from '@kanmon-hq/kanmon-ui/vite'

export default defineConfig(
  createKanmonWebComponentConfig({
    rootDir: import.meta.dirname,
    libName: 'KuraUI',
    fileNameBase: 'kura-ui',
    port: 5173,
    proxyTarget: 'http://localhost:8080',
    proxyPaths: ['/v1', '/livez', '/readyz'],
    plugins: { vue, tailwindcss, dts }
  })
)
