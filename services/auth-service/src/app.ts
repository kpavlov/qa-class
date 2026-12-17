import type { Pool } from 'pg';
import { z } from 'zod';
import { bad, buildServer, hashPassword, verifyPassword } from '@helpdesk/common';

const Login = z.object({ email: z.email(), password: z.string().min(8) });
const Register = Login.extend({ name: z.string().trim().min(1).max(100) });

export function buildApp(pool: Pool, secret: string) {
  const app = buildServer({ pool, secret });

  app.post('/auth/register', async (req, reply) => {
    const p = Register.safeParse(req.body);
    if (!p.success) return bad(reply, p.error.issues);
    const { email, password, name } = p.data;
    const { rows } = await pool.query(
      `insert into auth.users (email, name, password_hash) values (lower($1), $2, $3)
       on conflict (email) do nothing returning id, email, name, role`,
      [email, name, hashPassword(password)],
    );
    if (!rows[0]) return reply.code(409).send({ error: 'email_taken' });
    return reply.code(201).send(rows[0]);
  });

  app.post('/auth/login', async (req, reply) => {
    const p = Login.safeParse(req.body);
    if (!p.success) return bad(reply, p.error.issues);
    const { rows } = await pool.query('select * from auth.users where email = lower($1)', [p.data.email]);
    const u = rows[0];
    // same response for unknown user and wrong password: no account enumeration
    if (!u || !verifyPassword(p.data.password, u.password_hash)) {
      return reply.code(401).send({ error: 'invalid_credentials' });
    }
    const token = app.jwt.sign({ sub: u.id, role: u.role, name: u.name }, { expiresIn: '1h' });
    return { token, user: { id: u.id, email: u.email, name: u.name, role: u.role } };
  });

  app.get('/auth/me', { preHandler: (app as any).authenticate }, async (req: any) => {
    const { sub, role, name } = req.user;
    return { id: sub, role, name };
  });

  return app;
}

/** Demo users, password for all: password123 */
export async function seedUsers(pool: Pool) {
  const users = [
    ['customer1@example.com', 'Alice Customer', 'customer'],
    ['customer2@example.com', 'Bob Customer', 'customer'],
    ['agent@example.com', 'Sam Agent', 'agent'],
  ];
  for (const [email, name, role] of users) {
    await pool.query(
      'insert into auth.users (email, name, role, password_hash) values ($1, $2, $3, $4) on conflict (email) do nothing',
      [email, name, role, hashPassword('password123')],
    );
  }
}
