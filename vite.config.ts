import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({
  plugins: [vue()],
  optimizeDeps: {
    include: [
      'write-excel-file/browser',
      'read-excel-file/browser',
      'fflate',
      'pdf-lib',
      '@pdf-lib/fontkit',
    ],
  },
  base: './',
  build: {
    rollupOptions: {
      output: {
        onlyExplicitManualChunks:true,
        manualChunks(id) {
          if(id.includes('commonjsHelpers'))return 'interop'
          if (id.includes('/node_modules/@vue/') || id.includes('/node_modules/vue/')) return 'vue'
          if (id.includes('/node_modules/zrender/')) return 'renderer'
          if (id.includes('/node_modules/@pdf-lib/fontkit/')) return 'fontkit'
        },
      },
    },
  },
})
