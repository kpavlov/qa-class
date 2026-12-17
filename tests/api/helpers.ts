import { randomUUID } from 'node:crypto';

export const BASE = process.env.APP_URL ?? 'http://localhost:8080'; // nginx in compose; same routes as in k8s ingress
export const TRIAGE = process.env.TRIAGE_URL ?? 'http://localhost:3003'; // exposed for the AI evals

export async function http(path: string, opts: { method?: string; token?: string; body?: unknown; base?: string } = {}) {
  const res = await fetch(`${opts.base ?? BASE}${path}`, {
    method: opts.method ?? 'GET',
    headers: { 'content-type': 'application/json', ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}) },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  return { status: res.status, json: (await res.json().catch(() => null)) as any };
}

export const PASSWORD = 'password123';

export async function login(email: string, password = PASSWORD) {
  const res = await http('/api/auth/login', { method: 'POST', body: { email, password } });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status}`);
  return res.json.token as string;
}

/** Fresh customer per test: tests never depend on each other's data. */
export async function newCustomer() {
  const email = `qa-${randomUUID()}@example.com`;
  const reg = await http('/api/auth/register', { method: 'POST', body: { email, password: PASSWORD, name: 'QA Customer' } });
  return { email, id: reg.json.id as string, token: await login(email) };
}

export const agentToken = () => login('agent@example.com');

export const createTicket = (token: string, body: string, title = 'API test ticket') =>
  http('/api/tickets', { method: 'POST', token, body: { title, body } });
