---
name: bug-reporter
description: Turn a failing test or an odd behaviour in HelpDesk AI into a clear, minimal bug report with repro steps, expected vs actual, and the violated requirement. Use when a test fails and you suspect the product, not the test.
---

# Bug reporter

1. **Prove it's the product, not the test.** Re-run the failing test alone. Reproduce with the smallest possible request (a `curl` against `http://localhost:8080/api/...` or 3 UI steps). Check `specs/requirements.md` for the expected behaviour. If the requirement is silent, say that, and report a question rather than a bug.
2. **Locate it.** Which service? Read the relevant code and point at the file and line. Don't fix it unless asked.
3. **Write `docs/bugs/<short-slug>.md`:**
   - **Title:** `<what> when <condition>`
   - **Severity / impact:** who is hurt and how (security, data, wrong result, cosmetic)
   - **Requirement:** REQ-xxx
   - **Steps to reproduce:** numbered, copy-pasteable, with data
   - **Expected / Actual**
   - **Evidence:** response body, log line, trace path
   - **Suspected cause:** file:line, labelled as a hypothesis
   - **Regression test:** the test that now fails, or the one to add
4. One bug per report. No speculation presented as fact.
