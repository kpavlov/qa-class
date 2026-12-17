// Shared plumbing for all services. Node 26 runs .ts directly (type stripping), so no build step.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Fastify from 'fastify';
import jwt from '@fastify/jwt';
import pg from 'pg';

export const createPool = (url = process.env.DATABASE_URL) => new pg.Pool({ connectionString: url });

/** Runs migrations/*.sql in name order, once each, tracked per schema. */
export async function migrate(pool: pg.Pool, dir: string, schema: string) {
  await pool.query(`create schema if not exists ${schema}`);
  await pool.query(`create table if not exists ${schema}.migrations(name text primary key)`);
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    const done = await pool.query(`select 1 from ${schema}.migrations where name = $1`, [f]);
    if (done.rowCount) continue;
    await pool.query(readFileSync(join(dir, f), 'utf8'));
    await pool.query(`insert into ${schema}.migrations(name) values ($1)`, [f]);
  }
}

/** Fastify with /health (liveness), /ready (readiness, checks DB if given) and JWT auth hooks. */
export function buildServer(opts: { pool?: pg.Pool; secret?: string } = {}) {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' });
  if (opts.secret) {
    app.register(jwt, { secret: opts.secret });
    app.decorate('authenticate', async (req: any, reply: any) => {
      try {
        await req.jwtVerify();
      } catch {
        return reply.code(401).send({ error: 'unauthorized' });
      }
    });
  }
  app.get('/health', async () => ({ status: 'ok' }));
  app.get('/ready', async (_req, reply) => {
    try {
      await opts.pool?.query('select 1');
      return { status: 'ready' };
    } catch {
      return reply.code(503).send({ status: 'db_down' });
    }
  });
  return app;
}

export const hashPassword = (pw: string, salt = randomBytes(16).toString('hex')) =>
  `${salt}:${scryptSync(pw, salt, 32).toString('hex')}`;

export function verifyPassword(pw: string, stored: string) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(pw, salt, 32));
}

export const bad = (reply: any, issues: unknown) => reply.code(400).send({ error: 'validation', issues });
