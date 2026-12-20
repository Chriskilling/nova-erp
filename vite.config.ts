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
})
