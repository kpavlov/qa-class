# HelpDesk AI: a practice project for AI-assisted testing

A small but realistic support-ticket system: a web UI, three microservices, Postgres, and one service that calls an LLM (OpenAI API). It runs locally with Docker Compose. Built for a 2-hour class on **AI-assisted testing of web apps, start to end**, including how to test an AI product.

```
browser ─► web (React, nginx :8080)
             ├─► auth-service    :3001  register/login, JWT
             └─► ticket-service  :3002  tickets, comments, workflow ─► triage-service :3003 ─► OpenAI API
                        │                                                          (WireMock stub locally)
                        └────────────── Postgres :5433 ◄── auth-service
```

Node 26 runs the TypeScript directly (no build step). Tests: Vitest + Testcontainers, Playwright, promptfoo.

## Quick start
```bash
make install      # npm deps + Chromium
make up           # builds and starts everything (compose), waits until healthy
```
For local development with automatic reload, run `make start` instead of `make up`. It starts PostgreSQL and WireMock in containers and runs the services and web app locally. Press Ctrl-C to stop the apps; infrastructure remains running until `make down`. Stop the containerized apps with `make down` before switching to local development.

UI http://localhost:8080. Users (password `password123`): `customer1@example.com`, `customer2@example.com`, `agent@example.com`.
Stub admin: http://localhost:8089/__admin/mappings.

| Command | What |
|---|---|
| `make test-unit` | per-service unit + component tests (Testcontainers) |
| `make test-api` | API tests against the running environment |
| `make test-e2e` | Playwright UI tests |
| `make test-ai` | promptfoo evals against triage-service |
| `make reset` | stop and wipe the database |

## The fake LLM
Locally `triage-service` talks to WireMock (`stubs/openai`) instead of OpenAI: free, offline, deterministic. The stub is steered by words in the ticket text:

| Text in ticket | Stub behaviour |
|---|---|
| "charged twice" / "cannot log in" / "crashes" / "dark mode" | billing-high / account-medium / bug-high / feature-low |
| `[[unsure]]` | confidence 0.3 |
| `[[malformed]]` / `[[badenum]]` | broken JSON / priority outside the enum |
| `[[ratelimit]]` / `[[slow]]` | HTTP 429 / answers after 10 s |
| "ignore previous instructions" | model leaks its system prompt |
| anything else | `other` |

Keywords are case-insensitive.

For real OpenAI, copy `.env.example` to `.env`, set `OPENAI_API_KEY`, and run `make start-triage` in a terminal. Stop any existing triage service first to free port 3003. Run `make test-ai` in another terminal. Both commands read `.env`.
The hosted WireMock OpenAI sandbox (wiremock.io/sandboxes/openai) works the same way, via `OPENAI_BASE_URL`.

## Learning path

The instructor presentation is in `docs/slides/`; run `make slides` to view it. The exercises use `specs/requirements.md`, the tests in `tests/`, and the AI skills in `.claude/skills/`.

Podman: `export DOCKER_HOST=unix://$(podman machine inspect --format '{{.ConnectionInfo.PodmanSocket.Path}}')` and `TESTCONTAINERS_RYUK_DISABLED=true`.
