import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Prebundle linked CommonJS contracts so their named exports work in dev.
  optimizeDeps: { include: ['@hailmary/types/pageCatalog.cjs', '@hailmary/types/resourceTaxonomy.cjs', '@hailmary/types/competencies.cjs', '@hailmary/types/skillCourseRoute.cjs'] },
})
