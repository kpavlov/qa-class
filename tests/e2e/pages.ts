// Page objects: selectors live here, specs read like user stories.
import { expect, type Page } from '@playwright/test';

export class LoginPage {
  constructor(readonly page: Page) {}
  goto = () => this.page.goto('/');
  async signIn(email: string, password: string) {
    await this.page.getByLabel('Email').fill(email);
    await this.page.getByLabel('Password').fill(password);
    await this.page.getByRole('button', { name: 'Sign in' }).click();
  }
  async register(name: string, email: string, password: string) {
    await this.page.getByRole('button', { name: 'Need an account?' }).click();
    await this.page.getByLabel('Name').fill(name);
    await this.page.getByLabel('Email').fill(email);
    await this.page.getByLabel('Password').fill(password);
    await this.page.getByRole('button', { name: 'Create account' }).click();
  }
  error = () => this.page.getByRole('alert');
}

export class TicketsPage {
  constructor(readonly page: Page) {}
  whoami = () => this.page.getByTestId('whoami');
  async create(title: string, body: string) {
    await this.page.getByLabel('Title').fill(title);
    await this.page.getByLabel('Description').fill(body);
    await this.page.getByRole('button', { name: 'Submit ticket' }).click();
  }
  row = (title: string) => this.page.getByRole('row', { name: new RegExp(title) });
  open = (title: string) => this.page.getByRole('link', { name: title }).click();
  logout = () => this.page.getByRole('button', { name: 'Log out' }).click();
}

export class TicketPage {
  constructor(readonly page: Page) {}
  status = () => this.page.getByTestId('ticket-status');
  category = () => this.page.getByTestId('triage-category');
  priority = () => this.page.getByTestId('triage-priority');
  needsHuman = () => this.page.getByTestId('needs-human');
  suggestedReply = () => this.page.getByTestId('suggested-reply');
  moveTo = (status: string) => this.page.getByRole('button', { name: `Move to ${status}` });
  async comment(text: string) {
    await this.page.getByLabel('Comment', { exact: true }).fill(text);
    await this.page.getByRole('button', { name: 'Add comment' }).click();
  }
  async expectOpen(title: string) {
    await expect(this.page.getByRole('heading', { name: title })).toBeVisible();
  }
}
