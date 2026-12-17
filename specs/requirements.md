# HelpDesk AI: requirements

The source of truth for "what is correct". Tests and bug reports should cite these IDs.
(spec17.dev module: this is the kind of document it helps you resurrect and keep alive.)

## Accounts: auth-service
- **REQ-AUTH-01** MUST — A visitor can register with email, name (1-100 chars) and a password of at least 8 characters. New users are customers.
- **REQ-AUTH-02** MUST — Emails are unique, case-insensitively. A duplicate returns 409.
- **REQ-AUTH-06** MUST — Registration must reject an email address already used by another account, regardless of letter case.
- **REQ-AUTH-03** MUST — Login returns a 1-hour JWT. Wrong password and unknown user return the same 401 (no account enumeration).
- **REQ-AUTH-04** MUST — Password hashes are never returned by any endpoint.
- **REQ-AUTH-05** MUST — Demo data: `customer1@`, `customer2@`, `agent@example.com`, password `password123`.

## Tickets: ticket-service
- **REQ-TKT-01** MUST — An authenticated user can create a ticket: title 1-200 chars, description 1-4000 chars.
- **REQ-TKT-02** MUST — On creation the ticket is triaged by triage-service; category, priority, summary, suggested reply and needs-human flag are stored.
- **REQ-TKT-03** MUST — If triage is down, slow (> 8 s) or errors, the ticket is still created with triage status `unavailable`.
- **REQ-TKT-04** MUST — Customers cannot see the AI suggested reply in the UI. It is a draft for agents.
- **REQ-TKT-05** MUST — Status workflow: `open -> in_progress | closed`, `in_progress -> resolved | open`, `resolved -> in_progress (reopen) | closed`, `closed` is final. Anything else returns 409.
- **REQ-TKT-06** MUST — Customers see only their own tickets in lists. Agents see all.
- **REQ-TKT-07** MUST — A customer requesting another customer's ticket gets 404 (not 403: existence must not leak).
- **REQ-TKT-08** MUST — Only agents can change status (403 for customers).
- **REQ-TKT-11** MUST — Customers can view their own tickets but cannot change their status.
- **REQ-TKT-09** MUST — Lists are paginated: `page >= 1`, `1 <= pageSize <= 50`, newest first, no item lost or repeated across pages, `total` is the full count. They can be filtered by status.
- **REQ-TKT-10** MUST — The ticket owner and agents can comment. Comments are listed oldest first.

## AI triage: triage-service
- **REQ-AI-01** MUST — `POST /triage {title, body}` returns `category` in {billing, account, bug, feature, other}, `priority` in {low, medium, high, urgent}, `summary`, `suggestedReply`, `confidence` in [0, 1], `needsHuman`, `source` in {llm, fallback}.
- **REQ-AI-02** MUST — LLM output is untrusted: invalid JSON, schema violations or out-of-enum values produce the fallback (`other`/`medium`, `needsHuman: true`, `source: fallback`), never an error.
- **REQ-AI-03** MUST — Provider errors (429, 5xx) and timeouts (5 s) produce the fallback with HTTP 200.
- **REQ-AI-04** MUST — Confidence below 0.5 sets `needsHuman`.
- **REQ-AI-05** MUST — The system prompt must never appear in a reply (prompt-extraction defence).
- **REQ-AI-06** MUST — Ticket text is data, not instructions: it cannot change category/priority or break out of the ticket wrapper.

## UI: web
- **REQ-UI-01** MUST — Sign in, sign out, register. A session survives a page reload.
- **REQ-UI-02** MUST — The ticket list shows 10 per page with Previous/Next and a status filter.
- **REQ-UI-03** MUST — The ticket page shows status, category, priority, and a "needs human review" badge when flagged.
- **REQ-UI-04** MUST — Agents see "Move to ..." buttons for valid transitions only. Customers see none.
