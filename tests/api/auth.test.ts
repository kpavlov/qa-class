import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { http, login, newCustomer, PASSWORD } from './helpers.ts';

describe('auth via the gateway', () => {
  it('registers a customer and logs in', async () => {
    const email = `qa-${randomUUID()}@example.com`;
    const reg = await http('/api/auth/register', { method: 'POST', body: { email, password: PASSWORD, name: 'New' } });
    expect(reg.status).toBe(201);
    expect(reg.json).toMatchObject({ email, role: 'customer' });
    expect(reg.json).not.toHaveProperty('password_hash');

    const token = await login(email);
    const me = await http('/api/auth/me', { token });
    expect(me.json).toMatchObject({ id: reg.json.id, role: 'customer' });
  });

  it('rejects a duplicate email, case-insensitively', async () => {
    const { email } = await newCustomer();
    const dup = await http('/api/auth/register', { method: 'POST', body: { email: email.toUpperCase(), password: PASSWORD, name: 'x' } });
    expect(dup.status).toBe(409);
  });

  it.each([
    ['short password', { email: 'a@example.com', password: 'short', name: 'x' }],
    ['bad email', { email: 'nope', password: PASSWORD, name: 'x' }],
    ['missing name', { email: 'a@example.com', password: PASSWORD }],
  ])('rejects registration with %s', async (_n, body) => {
    expect((await http('/api/auth/register', { method: 'POST', body })).status).toBe(400);
  });

  it('gives the same answer for wrong password and unknown user (no account enumeration)', async () => {
    const wrong = await http('/api/auth/login', { method: 'POST', body: { email: 'agent@example.com', password: 'wrong-password' } });
    const unknown = await http('/api/auth/login', { method: 'POST', body: { email: `nobody-${randomUUID()}@example.com`, password: PASSWORD } });
    expect(wrong.status).toBe(401);
    expect(unknown).toEqual(wrong);
  });

  it('requires a valid token', async () => {
    expect((await http('/api/auth/me')).status).toBe(401);
    expect((await http('/api/auth/me', { token: 'garbage' })).status).toBe(401);
    expect((await http('/api/tickets', { token: 'garbage' })).status).toBe(401);
  });

  it('seeds the demo agent with the agent role', async () => {
    const me = await http('/api/auth/me', { token: await login('agent@example.com') });
    expect(me.json.role).toBe('agent');
  });
});
