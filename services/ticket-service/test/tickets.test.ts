// ticket-service with a real Postgres (Testcontainers) and a fake triage-service.
import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { fileURLToPath } from 'node:url';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, migrate } from '@helpdesk/common';
import { buildApp } from '../src/app.ts';

let pg: StartedPostgreSqlContainer;
let triage: Server;
let triageUp = true;
let app: ReturnType<typeof buildApp>;
let pool: ReturnType<typeof createPool>;

const alice = { sub: randomUUID(), role: 'customer', name: 'Alice' };
const bob = { sub: randomUUID(), role: 'customer', name: 'Bob' };
const sam = { sub: randomUUID(), role: 'agent', name: 'Sam' };
const as = (u: typeof alice) => ({ authorization: `Bearer ${app.jwt.sign(u)}` });

beforeAll(async () => {
  pg = await new PostgreSqlContainer('postgres:17').start();
  triage = createServer((_req, res) => {
    if (!triageUp) return void res.writeHead(500).end();
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ category: 'bug', priority: 'high', summary: 'stub', suggestedReply: 'hi', needsHuman: false, source: 'llm' }));
  });
  await new Promise<void>((r) => triage.listen(0, r));
  pool = createPool(pg.getConnectionUri());
  await migrate(pool, fileURLToPath(new URL('../migrations', import.meta.url)), 'tickets');
  app = buildApp({ pool, secret: 'test', triageUrl: `http://localhost:${(triage.address() as any).port}` });
  await app.ready();
});
afterAll(async () => {
  await app?.close();
  await pool?.end();
  triage?.close();
  await pg?.stop();
});

const create = async (u = alice, title = 'Broken', body = 'it crashes') =>
  (await app.inject({ method: 'POST', url: '/tickets', headers: as(u), payload: { title, body } })).json();
const move = (id: string, status: string, u = sam) =>
  app.inject({ method: 'PATCH', url: `/tickets/${id}/status`, headers: as(u), payload: { status } });

describe('create', () => {
  it('stores the triage result', async () => {
    const t = await create();
    expect(t).toMatchObject({ status: 'open', ownerId: alice.sub, triage: { status: 'ok', category: 'bug', priority: 'high' } });
  });

  it('still creates the ticket when triage is down', async () => {
    triageUp = false;
    const res = await app.inject({ method: 'POST', url: '/tickets', headers: as(alice), payload: { title: 'x', body: 'y' } });
    triageUp = true;
    expect(res.statusCode).toBe(201);
    expect(res.json().triage).toMatchObject({ status: 'unavailable', needsHuman: true });
  });

  it('rejects anonymous and invalid requests', async () => {
    expect((await app.inject({ method: 'POST', url: '/tickets', payload: { title: 'x', body: 'y' } })).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: '/tickets', headers: as(alice), payload: { title: '', body: 'y' } })).statusCode).toBe(400);
  });
});

describe('access control', () => {
  it('hides other customers tickets (404, not 403)', async () => {
    const t = await create(alice);
    const res = await app.inject({ method: 'GET', url: `/tickets/${t.id}`, headers: as(bob) });
    expect(res.statusCode).toBe(404);
  });

  it('lets agents read any ticket and customers read their own', async () => {
    const t = await create(alice);
    expect((await app.inject({ method: 'GET', url: `/tickets/${t.id}`, headers: as(sam) })).statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: `/tickets/${t.id}`, headers: as(alice) })).statusCode).toBe(200);
  });

  it('lists only own tickets for customers', async () => {
    const t = await create(bob, 'Bobs');
    const list = (await app.inject({ method: 'GET', url: '/tickets?pageSize=50', headers: as(alice) })).json();
    expect(list.items.every((i: any) => i.ownerId === alice.sub)).toBe(true);
    expect(list.items.map((i: any) => i.id)).not.toContain(t.id);
  });

  it('forbids customers from changing status', async () => {
    const t = await create(alice);
    expect((await move(t.id, 'in_progress', alice)).statusCode).toBe(403);
  });
});

describe('status workflow', () => {
  it('follows open -> in_progress -> resolved -> in_progress (reopen) -> resolved -> closed', async () => {
    const t = await create();
    for (const s of ['in_progress', 'resolved', 'in_progress', 'resolved', 'closed']) {
      const res = await move(t.id, s);
      expect(res.statusCode, s).toBe(200);
      expect(res.json().status).toBe(s);
    }
  });

  it.each([
    ['open', 'resolved'],
    ['open', 'open'],
  ])('rejects %s -> %s with 409', async (_from, to) => {
    const t = await create();
    expect((await move(t.id, to)).statusCode).toBe(409);
  });

  it('treats closed as final', async () => {
    const t = await create();
    await move(t.id, 'closed');
    expect((await move(t.id, 'open')).statusCode).toBe(409);
  });

  it('rejects unknown statuses and bad ids', async () => {
    const t = await create();
    expect((await move(t.id, 'done')).statusCode).toBe(400);
    expect((await move('not-a-uuid', 'closed')).statusCode).toBe(400);
    expect((await move(randomUUID(), 'closed')).statusCode).toBe(404);
  });
});

describe('listing', () => {
  it('paginates without losing or repeating items', async () => {
    const carol = { sub: randomUUID(), role: 'customer', name: 'Carol' };
    for (let i = 0; i < 5; i++) await create(carol, `T${i}`);
    const get = async (page: number) =>
      (await app.inject({ method: 'GET', url: `/tickets?page=${page}&pageSize=2`, headers: as(carol) })).json();
    const [p1, p2, p3] = [await get(1), await get(2), await get(3)];
    expect([p1.total, p1.items.length, p2.items.length, p3.items.length]).toEqual([5, 2, 2, 1]);
    const ids = [...p1.items, ...p2.items, ...p3.items].map((i: any) => i.id);
    expect(new Set(ids).size).toBe(5);
  });

  it('filters by status', async () => {
    const dave = { sub: randomUUID(), role: 'customer', name: 'Dave' };
    const t = await create(dave);
    await create(dave);
    await move(t.id, 'in_progress');
    const res = (await app.inject({ method: 'GET', url: '/tickets?status=in_progress', headers: as(dave) })).json();
    expect(res.items.map((i: any) => i.id)).toEqual([t.id]);
  });

  it('rejects invalid paging', async () => {
    expect((await app.inject({ method: 'GET', url: '/tickets?pageSize=1000', headers: as(sam) })).statusCode).toBe(400);
    expect((await app.inject({ method: 'GET', url: '/tickets?page=0', headers: as(sam) })).statusCode).toBe(400);
  });
});

describe('comments', () => {
  it('shows comments on the ticket in order', async () => {
    const t = await create();
    for (const [u, body] of [[alice, 'first'], [sam, 'second']] as const) {
      expect((await app.inject({ method: 'POST', url: `/tickets/${t.id}/comments`, headers: as(u), payload: { body } })).statusCode).toBe(201);
    }
    const detail = (await app.inject({ method: 'GET', url: `/tickets/${t.id}`, headers: as(alice) })).json();
    expect(detail.comments.map((c: any) => [c.authorName, c.body])).toEqual([['Alice', 'first'], ['Sam', 'second']]);
  });

  it('does not let other customers comment', async () => {
    const t = await create(alice);
    expect((await app.inject({ method: 'POST', url: `/tickets/${t.id}/comments`, headers: as(bob), payload: { body: 'hi' } })).statusCode).toBe(404);
  });
});
