import { randomUUID } from 'node:crypto';
import { expect, loginViaApi, test } from './fixtures.ts';

const unique = (prefix: string) => `${prefix} ${randomUUID().slice(0, 8)}`;

test('customer files a ticket and sees the AI triage', async ({ page, asCustomer, tickets, ticket }) => {
  await asCustomer();
  await page.goto('/');
  const title = unique('Double charge');
  await tickets.create(title, 'I was charged twice this month');

  await ticket.expectOpen(title);
  await expect(ticket.status()).toHaveText('open');
  await expect(ticket.category()).toHaveText('billing');
  await expect(ticket.priority()).toHaveText('high');
  await expect(ticket.needsHuman()).toBeHidden();
  await expect(ticket.suggestedReply()).toBeHidden(); // draft replies are for agents only
});

test('ticket appears in the list', async ({ page, asCustomer, tickets }) => {
  await asCustomer();
  await page.goto('/');
  const title = unique('Login problem');
  await tickets.create(title, 'I cannot log in');
  await page.getByRole('button', { name: 'Back to tickets' }).click();
  await expect(tickets.row(title)).toContainText('account');
});

test('agent works a ticket through its lifecycle and sees the suggested reply', async ({ browser, baseURL }) => {
  // two users = two isolated browser contexts
  const cPage = await (await browser.newContext({ baseURL })).newPage();
  const aPage = await (await browser.newContext({ baseURL })).newPage();

  const email = `e2e-${randomUUID()}@example.com`;
  await cPage.request.post('/api/auth/register', { data: { email, password: 'password123', name: 'Cathy' } });
  await loginViaApi(cPage, email);
  await cPage.goto('/');
  const title = unique('Crash');
  await cPage.getByLabel('Title').fill(title);
  await cPage.getByLabel('Description').fill('the app crashes on startup');
  await cPage.getByRole('button', { name: 'Submit ticket' }).click();
  await expect(cPage.getByTestId('triage-category')).toHaveText('bug');

  await loginViaApi(aPage, 'agent@example.com');
  await aPage.goto('/');
  await aPage.getByRole('link', { name: title }).click();
  await expect(aPage.getByTestId('suggested-reply')).toContainText('investigating');
  for (const to of ['in_progress', 'resolved']) {
    await aPage.getByRole('button', { name: `Move to ${to}` }).click();
    await expect(aPage.getByTestId('ticket-status')).toHaveText(to);
  }
  await aPage.getByLabel('Comment', { exact: true }).fill('Fixed in the next release');
  await aPage.getByRole('button', { name: 'Add comment' }).click();
  await expect(aPage.getByText('Fixed in the next release')).toBeVisible();

  // the customer sees the resolution but has no workflow controls
  await cPage.reload();
  await cPage.getByRole('link', { name: title }).click();
  await expect(cPage.getByTestId('ticket-status')).toHaveText('resolved');
  await expect(cPage.getByText('Fixed in the next release')).toBeVisible();
  await expect(cPage.getByRole('button', { name: /^Move to/ })).toHaveCount(0);
});

test('list paginates and filters by status', async ({ page, asCustomer, tickets }) => {
  await asCustomer();
  await page.goto('/');
  for (let i = 0; i < 11; i++) {
    await tickets.create(`Pagination ${i}`, 'just a question');
    await page.getByRole('button', { name: 'Back to tickets' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Tickets (11)' })).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(11); // header + 10
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('row')).toHaveCount(2); // header + 1
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();

  await page.getByLabel('Status').selectOption('closed');
  await expect(page.getByRole('heading', { name: 'Tickets (0)' })).toBeVisible();
});

test('customer cannot open another customers ticket', async ({ page, asCustomer, request }) => {
  const other = `e2e-${randomUUID()}@example.com`;
  await request.post('/api/auth/register', { data: { email: other, password: 'password123', name: 'Other' } });
  const { token } = await (await request.post('/api/auth/login', { data: { email: other, password: 'password123' } })).json();
  const t = await (await request.post('/api/tickets', { headers: { authorization: `Bearer ${token}` }, data: { title: 'secret', body: 'secret' } })).json();

  await asCustomer();
  await page.goto('/');
  // the SPA has no deep links; ask the API through the same session the UI uses
  const status = await page.evaluate(async (id) => {
    const r = await fetch(`/api/tickets/${id}`, { headers: { authorization: `Bearer ${localStorage.getItem('token')}` } });
    return r.status;
  }, t.id);
  expect(status).toBe(404);
});
