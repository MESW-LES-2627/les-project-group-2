import path from 'path'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
      'server-only': path.resolve(
        __dirname,
        './node_modules/next/dist/compiled/server-only/empty.js'
      ),
    },
  },
  test: {
    environment: 'jsdom',
    include : ['tests/**/*.{test,spec}.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html','json-summary'],
      include: [
        'app/**/*.{ts,tsx}',
        'components/**/*.{ts,tsx}',      
        'services/**/*.{ts,tsx}',
        'types/**/*.{ts,tsx}',
        'utils/**/*.{ts,tsx}'
      ],
      thresholds: {
        lines: 90,
        //functions: 90,
        //branches: 90,
        //statements: 90,
      },
    },
  },
})
