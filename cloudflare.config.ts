import type { CloudflareConfig } from 'cf/config';

export default {
  worker: {
    name: 'playoff-picture',
    compatibilityDate: '2026-11-19',
    observability: {
      enabled: true,
    },
    entrypoint: './src/worker/index.ts',
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
  },
} satisfies CloudflareConfig;
