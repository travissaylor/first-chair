import { defineConfig } from 'vite';
export default defineConfig({ base: '/first-chair/', build: { target: 'es2022', assetsInlineLimit: 0 }, test: { include: ['tests/**/*.test.ts'], testTimeout: 60000 } } as Parameters<typeof defineConfig>[0]);
