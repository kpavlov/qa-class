---
name: test-planner
description: Write a risk-based test plan for a HelpDesk AI service, feature or change. Use when asked to plan, scope or prioritise testing, or before writing tests for an area you have not tested yet.
---

# Risk-based test planner

1. **Read first, plan second.** Read `specs/requirements.md` and the source of the area under test (`services/<name>/src`, `migrations`). Never plan from the service name alone.
2. **List the risks**, each tied to a requirement ID (REQ-xxx): money/data loss, authorization, state machines, input boundaries, external dependencies (DB, triage, LLM), concurrency, and for AI: wrong output, malformed output, injection, outage, latency.
3. **Choose the cheapest level that can catch each risk**: unit, component (real DB / WireMock via Testcontainers), API against compose, UI E2E, AI eval. Do not repeat a check at a higher level unless the integration itself is the risk.
4. **Write `docs/test-plans/<area>.md`** with a table: `ID | Risk | REQ | Level | Test idea | Priority (P0-P2)`. Then a short "Not testing and why" section.
5. **Say what you could not verify**, such as behaviours the requirements leave open. Ask or flag them. Do not invent a rule.

Keep it to one page. A plan nobody reads is worse than none.
