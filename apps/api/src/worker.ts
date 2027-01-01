import { loadEnv, loadRootEnv } from '@storeflow/shared';

// Same codebase as the API, but its own process, so slow jobs never block requests.
loadRootEnv();
loadEnv();
console.log('worker started (no jobs yet; pg-boss arrives in F-10)');
