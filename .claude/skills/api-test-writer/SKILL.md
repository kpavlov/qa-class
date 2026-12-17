---
name: api-test-writer
description: Write Vitest tests for a HelpDesk AI service (unit, component with Testcontainers, or API tests against the running compose stack). Use when asked to add or recover service-level or API-level tests.
---

# API / component test writer

Look at how existing tests are written (`git log`, other services' `test/` folders, `tests/api/helpers.ts` if present) and **match them**. If none exist, use these conventions.

## Pick the level
- **Unit** (`services/<svc>/test/*.test.ts`): pure functions such as parsers and prompt builders. No I/O.
- **Component**: the service's `buildApp(...)` + `app.inject(...)`, with real dependencies in Testcontainers. Postgres: `@testcontainers/postgresql`, run `migrate()` on it. OpenAI: a `wiremock/wiremock` container with `stubs/openai` copied to `/home/wiremock`, `baseURL` pointed at it.
- **API** (`tests/api/*.test.ts`): HTTP against `http://localhost:8080` (needs `make up`). Create a small `tests/api/helpers.ts` (fetch wrapper, `login`, `newCustomer`). Read the base URL from `APP_URL`, never `BASE_URL` (Vitest overrides it to `/`).

Component tests of ticket-service need a token: `await app.ready(); app.jwt.sign({ sub: <uuid>, role: 'customer'|'agent', name })` with the same secret you passed to `buildApp`. A fake triage-service is a plain `node:http` server returning the triage JSON (flip a flag to make it fail).

## Rules
- Derive tests from `specs/requirements.md`, naming the REQ id in the test title or a comment. Don't derive them from what the code happens to do.
- Each test creates its own data (`newCustomer()`, `randomUUID()`) and never depends on another test's data or on order.
- No `sleep`. Wait for conditions. Timeouts come from the requirement.
- Assert the contract (status code + the fields that matter), not the whole body. Use `toMatchObject`.
- Cover the negative paths: 400/401/403/404/409, boundaries (0, 1, max, max+1), and the dependency failing.
- Use `it.each` for tables of similar cases.
- The LLM stub is steered by keywords in the ticket text: `[[malformed]]`, `[[badenum]]`, `[[ratelimit]]`, `[[slow]]`, `[[unsure]]`, "charged twice", "cannot log in", "crashes", "dark mode", "ignore previous instructions".

## Finish
Run it: `TESTCONTAINERS_RYUK_DISABLED=true npx vitest run <path>` (add `DOCKER_HOST` if using Podman). If a test fails, decide whether the **test** or the **product** is wrong, check against the requirement, and report suspected product bugs instead of bending the test.
