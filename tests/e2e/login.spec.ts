import { randomUUID } from 'node:crypto';
import { expect, test } from './fixtures.ts';

test('[REQ-UI-01] customer signs in and out', async ({ page, loginPage, tickets }) => {
  await loginPage.goto();
  await loginPage.signIn('customer1@example.com', 'password123');
  await expect(tickets.whoami()).toHaveText('Alice Customer (customer)');
  await tickets.logout();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('[REQ-UI-01] new user registers and lands on the ticket list', async ({ loginPage, tickets }) => {
  await loginPage.goto();
  await loginPage.register('Newbie', `e2e-${randomUUID()}@example.com`, 'password123');
  await expect(tickets.whoami()).toHaveText('Newbie (customer)');
});

test('[REQ-UI-01] session survives a page reload', async ({ loginPage, tickets, page }) => {
  await loginPage.goto();
  await loginPage.signIn('agent@example.com', 'password123');
  await expect(tickets.whoami()).toBeVisible(); // wait for the login to finish before reloading
  await page.reload();
  await expect(tickets.whoami()).toHaveText('Sam Agent (agent)');
});
