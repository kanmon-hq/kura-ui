import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import dts from 'vite-plugin-dts'
import { resolve } from 'path'

export default defineConfig({
  plugins: [
    tailwindcss(),
    vue({
      customElement: true,
    }),
    dts({
      insertTypesEntry: true,
    })
  ],
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, 'src')
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/v1': {
        target: 'http://localhost:8080',
        changeOrigin: true
      },
      '/livez': {
        target: 'http://localhost:8080',
        changeOrigin: true
      },
      '/readyz': {
        target: 'http://localhost:8080',
        changeOrigin: true
      }
    }
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'production')
  },
  build: {
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      name: 'KuraUI',
      fileName: (format) => `kura-ui.${format === 'es' ? 'js' : format + '.cjs'}`,
      formats: ['es', 'umd']
    },
    rolldownOptions: {
      output: {
        exports: 'named',
        globals: {}
      }
    }
  }
})
