import type { Config } from './types.ts';

export default {
  services: [
    {
      id: 'packbase-app',
      name: 'Packbase Front-End',
      group: 'Packbase',
      url: 'https://packbase.app',
      record_rs: true,
      check: (res) => (res.status === 200 ? 'up' : 'down'),
    },

    {
      id: 'packbase-api',
      name: 'Packbase API',
      group: 'Packbase',
      url: 'https://api.packbase.app/health',
      record_rs: true,
      check: async (res) => {
        const body = await res.json();

        if (body.status === 'healthy') return 'up';
        if (body.status === 'maintenance') return { state: 'maintenance', note: body.message };

        return 'down';
      },
    },
  ],
} satisfies Config;
