import { loadRootEnv, loadWebEnv } from '@storeflow/shared';
import type { NextConfig } from 'next';

// Next only reads .env from apps/web, so load the repo-root one first.
loadRootEnv();
const { API_URL } = loadWebEnv();

const config: NextConfig = {
  // The browser only talks to this server; /api/* is forwarded, so cookies stay same-origin.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
};

export default config;
