import { fileURLToPath } from 'node:url';
import { createPool, migrate } from '@helpdesk/common';
import { buildApp } from './app.ts';

const pool = createPool();
await migrate(pool, fileURLToPath(new URL('../migrations', import.meta.url)), 'tickets');

const app = buildApp({
  pool,
  secret: process.env.JWT_SECRET ?? 'dev-secret',
  triageUrl: process.env.TRIAGE_URL ?? 'http://localhost:3003',
});
await app.listen({ port: Number(process.env.PORT ?? 3002), host: '0.0.0.0' });
