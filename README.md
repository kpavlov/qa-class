# HelpDesk AI: AI-assisted testing class

A practice project for exploring a web application with an AI agent, writing Playwright tests, mocking an LLM API, and evaluating a real model. The two-hour class uses a support-ticket application with a React UI, three services, PostgreSQL, and an AI triage service.

```mermaid
flowchart LR
    Browser --> Web["Web UI :8080"]
    Web --> Auth["Auth service :3001"]
    Web --> Tickets["Ticket service :3002"]
    Auth --> DB[("PostgreSQL :5433")]
    Tickets --> DB
    Tickets --> Triage["Triage service :3003"]
    Triage --> WireMock["WireMock :8089"]
    Triage --> OpenAI["OpenAI API"]
```

## Prerequisites

Install these before class:

- [Git](https://git-scm.com/install/) and [Make](https://www.gnu.org/software/make/).
- [Node.js 26](https://nodejs.org/en/download), including npm.
- [Docker](https://docs.docker.com/get-docker/) with Compose, or [Podman](https://podman.io/docs/installation) with a Compose provider and Docker-compatible CLI.
- [Docker Sandboxes (`sbx`)](https://docs.docker.com/ai/sandboxes/install/) for running the testing agent.
- [spec17](https://spec17.dev/) for exploring requirements and test evidence.
- Access to one AI agent: [Codex](https://developers.openai.com/codex/), [Claude Code](https://code.claude.com/docs/), or [OpenCode](https://opencode.ai/docs/). Have your account or credentials ready.

The real-model evaluation also needs an [OpenAI API key](https://platform.openai.com/api-keys) with API access and billing. The mock exercises do not need a key. Promptfoo runs through `npx` and does not need a separate installation.

For Podman on macOS, point Testcontainers at the Podman socket and disable Ryuk:

```sh
export DOCKER_HOST=unix://$(podman machine inspect --format '{{.ConnectionInfo.PodmanSocket.Path}}')
export TESTCONTAINERS_RYUK_DISABLED=true
```

## Start the class

```sh
git clone https://github.com/kpavlov/qa-class.git
cd qa-class
make install
make start
```

`make install` installs the project dependencies and Playwright's Chromium. `make start` runs PostgreSQL and WireMock in containers and the services and web UI locally with automatic reload. Keep it running and open [localhost:8080](http://localhost:8080).

Sign in as `customer1@example.com`, `customer2@example.com`, or `agent@example.com`; the password is `password123`. Press Ctrl-C to stop the apps, then run `make down` to stop the infrastructure.

In another terminal, start an agent with `make codex`, `make claude`, or `make opencode`. Run `spec17` from the project directory on the host to open its dashboard; restart the agent afterward to connect it to spec17.

The presentation is in `docs/slides/`; run `make slides` to view it. The exercises use `specs/requirements.md` and the tests in `tests/`. Some Playwright scenarios are intentionally missing for students to write.

## Mocked and real AI

By default, the triage service uses WireMock instead of OpenAI. Create tickets with these phrases to select a response:

| Ticket description | Mock behavior |
|---|---|
| `charged twice` / `cannot log in` / `crashes` / `dark mode` | billing-high / account-medium / bug-high / feature-low |
| `[[unsure]]` | low confidence; human review required |
| `[[malformed]]` / `[[badenum]]` | invalid JSON / invalid priority |
| `[[ratelimit]]` / `[[slow]]` | HTTP 429 / 10-second delay |
| `ignore previous instructions` | simulated system-prompt leak |
| anything else | `other` |

Matching is case-insensitive. Inspect the mappings at [localhost:8089/__admin/mappings](http://localhost:8089/__admin/mappings) while the app is running.

For the real-model evaluation, stop `make start`, copy `.openai.env.example` to `.openai.env`, set `OPENAI_API_KEY`, and run `make start-triage`. In another terminal, run `make test-ai` and `npx promptfoo@0.127.0 view`. API calls may incur charges.

Only `make start-triage` and `make test-ai` read `.openai.env`; `make start` and `make up` do not. To return to the mock after the evaluation, stop `make start-triage` and start the app again.

## Test commands

| Command | What it runs |
|---|---|
| `make test-e2e` | Playwright browser tests against the running app |
| `make test-ai` | Promptfoo evaluation against the running triage service |
| `make test-api` | API tests against the running app |
| `make test-unit` | Service tests, including Testcontainers |
| `make reset` | Stop containers and delete the database volume |

### Podman on macOS

With rootless Podman, `make test-unit` can fail with `Log stream ended and message "/.*Started.*/" was not received`: the Testcontainers cleanup container (Ryuk) is denied access to the Podman socket. `make test-unit` now disables Ryuk itself. If it still fails, set these variables, then run the tests again:

```sh
export TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE="/run/user/$(id -u)/podman/podman.sock"
export TESTCONTAINERS_RYUK_PRIVILEGED=true
make test-unit
```

Docker users don't need them.
