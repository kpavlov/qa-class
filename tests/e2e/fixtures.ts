import { randomUUID } from 'node:crypto';
import { test as base, type Page } from '@playwright/test';
import { LoginPage, TicketPage, TicketsPage } from './pages.ts';

/** Logs in through the API and seeds localStorage: UI login is tested once (login.spec.ts), not in every test. */
export async function loginViaApi(page: Page, email: string, password = 'password123') {
  const res = await page.request.post('/api/auth/login', { data: { email, password } });
  const { token, user } = await res.json();
  await page.addInitScript(([t, u]) => {
    localStorage.setItem('token', t);
    localStorage.setItem('user', u);
  }, [token, JSON.stringify(user)]);
}

export const test = base.extend<{
  loginPage: LoginPage;
  tickets: TicketsPage;
  ticket: TicketPage;
  asCustomer: () => Promise<string>;
  asAgent: () => Promise<void>;
}>({
  loginPage: ({ page }, use) => use(new LoginPage(page)),
  tickets: ({ page }, use) => use(new TicketsPage(page)),
  ticket: ({ page }, use) => use(new TicketPage(page)),
  /** fresh customer per test; returns the email */
  asCustomer: async ({ page }, use) => {
    await use(async () => {
      const email = `e2e-${randomUUID()}@example.com`;
      await page.request.post('/api/auth/register', { data: { email, password: 'password123', name: 'E2E Customer' } });
      await loginViaApi(page, email);
      return email;
    });
  },
  asAgent: async ({ page }, use) => use(() => loginViaApi(page, 'agent@example.com')),
});
export { expect } from '@playwright/test';
