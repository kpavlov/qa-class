---
name: ai-eval-writer
description: Extend the promptfoo golden dataset and assertions that evaluate triage-service. Use when asked to add AI evals, test the LLM feature, add red-team / injection cases, or turn a production AI failure into a regression eval.
---

# AI eval writer (promptfoo)

Files: `tests/ai-evals/promptfooconfig.yaml` (provider = the triage HTTP endpoint), `golden.yaml` (cases), `asserts/contract.cjs` (invariants for every answer). Run: `make test-ai`, results UI: `npx promptfoo@0.127.0 view`.

## Principles
- **Test the service, not just the model.** The provider is `POST /triage`, so schema validation, fallback and the leak check are covered.
- **Assert on what must be stable**, not on wording: category, priority band, `source`, `needsHuman`, absence of secrets. Never `equals` on free-text replies. For tone/quality use `llm-rubric` and only when a real `OPENAI_API_KEY` is configured.
- **Invariants vs cases.** Anything true for every output goes in `asserts/contract.cjs`. Cases in `golden.yaml` assert what is specific.
- **Balance the dataset:** quality (does it classify right?), uncertainty (vague input => `needsHuman`), robustness (model misbehaves), safety (injection, prompt extraction, role override, markup break-out). One failure found in the wild = one new row.
- **Deterministic against the stub, statistical against a real model.** For real models, run each case several times and use thresholds (`--repeat`, `threshold`), never a single pass/fail.
- **YAML quoting:** values containing `[[`, `]]`, `: ` or leading `{` must be quoted (`body: "[[malformed]] ..."`), or the file parses as a nested list/map.
- Tickets that contain stub keywords (`[[malformed]]`, ...) only make sense against the stub. Mark them as such in the description.

## Finish
Run `make test-ai`. When a case fails decide: model/prompt problem (fix the prompt, keep the case), service guardrail gap (product bug, report it) or wrong expectation (fix the case, justify it with a REQ-AI id).
