import type { Pool } from 'pg';
import { z } from 'zod';
import { bad, buildServer } from '@helpdesk/common';

const NewTicket = z.object({ title: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(4000) });
const NewComment = z.object({ body: z.string().trim().min(1).max(2000) });
const Status = z.enum(['open', 'in_progress', 'resolved', 'closed']);
const Paging = z.object({
  status: Status.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
const Uuid = z.uuid();

// REQ-TKT-05: allowed status transitions
export const TRANSITIONS: Record<string, string[]> = {
  open: ['in_progress', 'closed'],
  in_progress: ['resolved', 'open'],
  resolved: ['in_progress', 'closed'], // agents may reopen a resolved ticket
  closed: [],
};

const toTicket = (r: any) => ({
  id: r.id,
  ownerId: r.owner_id,
  title: r.title,
  body: r.body,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  triage: {
    status: r.triage_status,
    category: r.category,
    priority: r.priority,
    summary: r.summary,
    suggestedReply: r.suggested_reply,
    needsHuman: r.needs_human,
  },
});

async function callTriage(triageUrl: string, title: string, body: string) {
  try {
    const res = await fetch(`${triageUrl}/triage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title, body }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null; // REQ-TKT-03: ticket creation must survive a triage outage
  }
}

export function buildApp(opts: { pool: Pool; secret: string; triageUrl: string }) {
  const { pool, triageUrl } = opts;
  const app = buildServer({ pool, secret: opts.secret });
  const auth = { preHandler: (app as any).authenticate };

  const canSee = (user: any, t: any) => user.role === 'agent' || t.owner_id === user.sub;

  app.post('/tickets', auth, async (req: any, reply) => {
    const p = NewTicket.safeParse(req.body);
    if (!p.success) return bad(reply, p.error.issues);
    const t = await callTriage(triageUrl, p.data.title, p.data.body);
    const { rows } = await pool.query(
      `insert into tickets.tickets (owner_id, title, body, triage_status, category, priority, summary, suggested_reply, needs_human)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
      [
        req.user.sub, p.data.title, p.data.body,
        t ? (t.source === 'llm' ? 'ok' : 'fallback') : 'unavailable',
        t?.category ?? null, t?.priority ?? null, t?.summary ?? null, t?.suggestedReply ?? null, t?.needsHuman ?? true,
      ],
    );
    return reply.code(201).send(toTicket(rows[0]));
  });

  app.get('/tickets', auth, async (req: any, reply) => {
    const p = Paging.safeParse(req.query);
    if (!p.success) return bad(reply, p.error.issues);
    const { status, page, pageSize } = p.data;
    const where: string[] = [];
    const args: unknown[] = [];
    if (req.user.role !== 'agent') where.push(`owner_id = $${args.push(req.user.sub)}`); // REQ-TKT-06
    if (status) where.push(`status = $${args.push(status)}`);
    const w = where.length ? `where ${where.join(' and ')}` : '';
    const total = (await pool.query(`select count(*)::int n from tickets.tickets ${w}`, args)).rows[0].n;
    const { rows } = await pool.query(
      `select * from tickets.tickets ${w} order by created_at desc, id limit ${pageSize} offset ${(page - 1) * pageSize}`,
      args,
    );
    return { items: rows.map(toTicket), total, page, pageSize };
  });

  app.get('/tickets/:id', auth, async (req: any, reply) => {
    if (!Uuid.safeParse(req.params.id).success) return reply.code(400).send({ error: 'invalid_id' });
    const { rows } = await pool.query('select * from tickets.tickets where id = $1', [req.params.id]);
    // REQ-TKT-07: customers must not learn that other customers' tickets exist -> 404, not 403
    if (!rows[0] || !canSee(req.user, rows[0])) return reply.code(404).send({ error: 'not_found' });
    const comments = (await pool.query(
      'select id, author_id, author_name, body, created_at from tickets.comments where ticket_id = $1 order by created_at, id',
      [req.params.id],
    )).rows.map((c) => ({ id: c.id, authorId: c.author_id, authorName: c.author_name, body: c.body, createdAt: c.created_at }));
    return { ...toTicket(rows[0]), comments };
  });

  app.patch('/tickets/:id/status', auth, async (req: any, reply) => {
    if (req.user.role !== 'agent') return reply.code(403).send({ error: 'forbidden' });
    if (!Uuid.safeParse(req.params.id).success) return reply.code(400).send({ error: 'invalid_id' });
    const s = Status.safeParse(req.body?.status);
    if (!s.success) return bad(reply, s.error.issues);
    const cur = (await pool.query('select status from tickets.tickets where id = $1', [req.params.id])).rows[0];
    if (!cur) return reply.code(404).send({ error: 'not_found' });
    if (!TRANSITIONS[cur.status].includes(s.data)) {
      return reply.code(409).send({ error: 'invalid_transition', from: cur.status, to: s.data });
    }
    const { rows } = await pool.query(
      'update tickets.tickets set status = $2, updated_at = now() where id = $1 returning *',
      [req.params.id, s.data],
    );
    return toTicket(rows[0]);
  });

  app.post('/tickets/:id/comments', auth, async (req: any, reply) => {
    if (!Uuid.safeParse(req.params.id).success) return reply.code(400).send({ error: 'invalid_id' });
    const p = NewComment.safeParse(req.body);
    if (!p.success) return bad(reply, p.error.issues);
    const t = (await pool.query('select owner_id from tickets.tickets where id = $1', [req.params.id])).rows[0];
    if (!t || !canSee(req.user, t)) return reply.code(404).send({ error: 'not_found' });
    const { rows } = await pool.query(
      'insert into tickets.comments (ticket_id, author_id, author_name, body) values ($1,$2,$3,$4) returning id, body, created_at',
      [req.params.id, req.user.sub, req.user.name, p.data.body],
    );
    return reply.code(201).send(rows[0]);
  });

  return app;
}
