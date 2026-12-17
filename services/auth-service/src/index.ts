import { fileURLToPath } from 'node:url';
import { createPool, migrate } from '@helpdesk/common';
import { buildApp, seedUsers } from './app.ts';

const pool = createPool();
await migrate(pool, fileURLToPath(new URL('../migrations', import.meta.url)), 'auth');
if (process.env.SEED === 'true') await seedUsers(pool);

const app = buildApp(pool, process.env.JWT_SECRET ?? 'dev-secret');
await app.listen({ port: Number(process.env.PORT ?? 3001), host: '0.0.0.0' });
