import {defineConfig} from 'vitest/config';

// Extracted historical packages under .analysis are fixtures, not the current source suite.
export default defineConfig({test: {include: ['src/**/*.test.ts']}});
