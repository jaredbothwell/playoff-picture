import type { CloudflareConfig } from 'cf/config';

export default {
  worker: {
    name: 'playoff-picture',
    compatibilityDate: '2026-11-19',
    observability: {
      enabled: true,
    },
    assets: {
      notFoundHandling: 'single-page-application',
    },
  },
} satisfies CloudflareConfig;
