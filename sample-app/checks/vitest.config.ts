import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { globals: false, testTimeout: 30_000, hookTimeout: 30_000, maxWorkers: 4, maxConcurrency: 3, sequence: { concurrent: true } },
})
