import { loadEnv, loadRootEnv } from '@storeflow/shared';
import { createApp } from './create-app.js';

loadRootEnv();
const env = loadEnv();
const app = await createApp(env);
app.enableShutdownHooks();
await app.listen(env.API_PORT, '0.0.0.0');
