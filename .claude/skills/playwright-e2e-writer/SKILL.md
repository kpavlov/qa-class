---
name: playwright-e2e-writer
description: Explore the HelpDesk AI web UI with Playwright MCP and write stable Playwright E2E specs with page objects. Use when asked to add or recover browser tests.
---

# Playwright E2E writer

1. **Explore before writing.** With the Playwright MCP tools, open `http://localhost:8080`, log in (`customer1@example.com` / `password123`, agent: `agent@example.com`), and walk the flow you are testing. Use the accessibility snapshot to learn real roles and names. Don't guess selectors.
2. **Page objects** in `tests/e2e/pages.ts`: selectors live there, specs read like user stories.
3. **Selector order:** `getByRole` > `getByLabel` > `getByTestId` (existing `data-testid`s) > never CSS/XPath. Use `{ exact: true }` when a label is a substring of another accessible name.
4. **Fixtures** (`tests/e2e/fixtures.ts`): log in through the API (`loginViaApi`, `asCustomer`, `asAgent`). Test the UI login only in `login.spec.ts`.
5. **Isolation:** every test registers its own user and uses unique titles (`randomUUID`). Tests must pass in any order. The agent's ticket list is global and paginated, so tests that open a ticket from it break under parallel workers unless they find it by title. This repo runs `workers: 1`.
6. **Waiting:** only web-first assertions (`await expect(locator).toHaveText(...)`). No `waitForTimeout`. Before navigating or reloading, assert that the previous action finished.
7. **Two users** in one flow means two `browser.newContext()`s.
8. Use the LLM stub keywords (`[[malformed]]`, "charged twice", ...) to steer the AI feature: see `api-test-writer`.
9. **Config:** if `tests/e2e/playwright.config.ts` is missing, create it: `testMatch: '*.spec.ts'`, `workers: 1`, `baseURL: process.env.APP_URL ?? 'http://localhost:8080'` (not `BASE_URL`, Vitest overrides that), trace/screenshot on failure.
10. **Selects:** the agent's status control is a `<select>`: use `getByRole('combobox')` and `selectOption`, not a text locator.
11. Run `npx playwright test -c tests/e2e`. On failure read the trace/screenshot before changing anything. Decide whether it is a test bug, a flaky wait or a product bug, and check `specs/requirements.md`.
