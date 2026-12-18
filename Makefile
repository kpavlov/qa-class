COMPOSE ?= docker compose
SERVICES_COMPOSE = $(COMPOSE) -f docker-compose.yml -f docker-compose.services.yml

.PHONY: install up start start-triage down reset logs test-unit test-api test-e2e test-ai

install:
	npm install
	npx playwright install chromium

up:            ## build and start everything, wait until healthy
	$(SERVICES_COMPOSE) up -d --build --wait
	$(SERVICES_COMPOSE) restart web   # nginx resolves upstreams once at start; rebuilt services get new IPs
	@echo "UI: http://localhost:8080   login: customer1@example.com / password123 (agent@example.com for agent)"
start-triage:  ## run only triage locally; Ctrl-C stops it
	node --env-file-if-exists=.openai.env "$$(command -v npm)" run start --workspace triage-service

start:         ## run apps locally with reload; infrastructure stays running
	$(COMPOSE) up -d --wait
	node scripts/start.mjs

down:
	$(SERVICES_COMPOSE) down

reset:         ## wipe the database too
	$(SERVICES_COMPOSE) down -v

logs:
	$(SERVICES_COMPOSE) logs -f

test-unit:     ## one service in isolation (Testcontainers: needs a container runtime)
	TESTCONTAINERS_RYUK_DISABLED=true npx vitest run services # Ryuk fails on rootless Podman; tests stop their own containers

test-api:      ## API tests against the running compose environment
	npx vitest run tests/api

test-e2e:      ## browser tests against http://localhost:8080
	npx playwright test -c tests/e2e

test-ai:       ## promptfoo evals against triage-service on :3003
	node --env-file-if-exists=.openai.env "$$(command -v npx)" --yes promptfoo@0.127.0 eval -c tests/ai-evals/promptfooconfig.yaml --no-cache

.PHONY: claude codex opencode
## https://docs.docker.com/sandboxes-cli/configuration/models
agent_prompt = $(wordlist 2,$(words $(MAKECMDGOALS)),$(MAKECMDGOALS))
agent_command = sbx --no-input env run --force --env-arg agent=$@ ./sbxenv.yaml --
quoted_prompt = $(if $(agent_prompt),'$(subst ','"'"',$(agent_prompt))',)

claude:
	$(agent_command) --model sonnet --effort medium $(quoted_prompt)

codex:
	$(agent_command) --model gpt-6.1-terra -c model_reasoning_effort=medium $(quoted_prompt)

opencode:
	$(agent_command) $(if $(agent_prompt),--prompt $(quoted_prompt),)

# Make treats a quoted prompt as additional goals; consume them after launching the agent.
ifneq ($(filter claude codex opencode,$(firstword $(MAKECMDGOALS))),)
%:
	@:
endif

.PHONY: slides
slides:        ## serve the presentation at http://localhost:3030
	npx slidev docs/slides/index.md
