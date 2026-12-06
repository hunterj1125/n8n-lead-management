# CONTRACT — n8n Automated Lead Management
The single source of truth for every agent on this project. If code and contract disagree, the contract wins until the Architect changes it here.

Change notes:
- (Architect adds a dated line here for every change, naming the agents affected.)
- 2026-12-05: Standardized the optional webhook secret header as `x-lead-webhook-secret` (case-insensitive header-name lookup; exact value match); affects Security and Builder.

## Purpose
A demonstration n8n workflow that takes in a small business's leads and handles them automatically: validate the lead, score it, route urgent leads separately from standard ones, store every lead in a local file, and capture failures with their reason. Authored in VS Code as an importable n8n workflow JSON plus tested JavaScript for its Code nodes. Built as portfolio proof for fixed-price automation work. No external accounts or paid services: storage is local files, so the demo runs entirely on one machine.

## Modules and owners
- `workflow/lead-management.workflow.json` — Builder. The importable n8n workflow (nodes + connections exactly per the spec below).
- `src/validate.js` — Builder. Validation logic used by the workflow's validation Code node.
- `src/score.js` — Builder. Scoring logic used by the workflow's scoring Code node.
- `src/security/` — Security. Optional shared-secret header check for the webhook trigger, plus the security review.
- `docs/workflow-spec.md` — Architect. The node-by-node spec the workflow JSON implements.
- `docs/security-notes.md` — Security. Trigger/credential review findings.
- `samples/` — QA. Three sample leads (urgent, standard, invalid) as JSON files.
- `tests/` — QA.
- `README.md` — Docs.

## Lead format (input)
JSON object: `name` (string), `email` (string), `phone` (string, may be empty), `service` (string — the service the lead wants), `message` (string).

## Validation — `validate.validateLead(lead) -> { valid, problems }`
- `name` present and non-empty.
- `email` present and matching a plain email pattern (something@something.something).
- `message` present and at least 10 characters.
- `problems` is an array of plain-English strings, one per failed rule. Never throws — malformed input returns `valid: false` with problems.

## Scoring — `score.scoreLead(lead) -> { score, urgent }`
Applied only to valid leads. Start at 0:
- +40 email present and valid.
- +20 phone present with at least 7 digits.
- +30 `service` names a specific service (non-empty and not "other" / "general" / "not sure").
- +10 message is at least 50 characters.
- `urgent` is true when `score >= 70`.

## Workflow spec (the JSON implements exactly this)
1. **Webhook trigger** (POST) receives the lead JSON. If Security's header check is enabled, a shared-secret header is required; a request without it is rejected before anything else runs.
2. **Validation Code node** — runs `validateLead`. Output carries the lead plus `valid` and `problems`.
3. **IF node on `valid`** — false branch: append the lead + problems to `data/invalid-leads.jsonl` (one JSON line each) and stop. True branch continues.
4. **Scoring Code node** — runs `scoreLead`. Output carries the lead plus `score` and `urgent`.
5. **IF node on `urgent`** — true: append to `data/urgent-leads.jsonl`. False: append to `data/standard-leads.jsonl`. Appends use n8n's Read/Write Files node (self-hosted local files).
6. **Error path** — an Error Trigger workflow setting: on any execution failure, append `{ timestamp, node, error }` to `data/errors.jsonl`.
- The Code nodes' JavaScript must implement the same logic as `src/validate.js` / `src/score.js` (the modules are the tested source; the workflow embeds the same code).

## Security rules
- No credentials, tokens, or secrets anywhere in the workflow JSON, code, samples, or docs. The shared-secret header value, if used, comes from an environment variable named in `.env.example` (`LEAD_WEBHOOK_SECRET`) and is never written into any file in this repo.
- `security/checkHeader(headers) -> boolean` — timing-safe comparison against the env value; if the env value is unset, returns false (fail closed) and the workflow treats the check as disabled ONLY when the workflow's check node is removed — the module itself never defaults to open.
- The shared-secret header name is `x-lead-webhook-secret`; header names are matched case-insensitively and the header value must exactly match `LEAD_WEBHOOK_SECRET`.
- Sample leads use obviously fake contact details (example.com addresses, 555 numbers).

## Test command
`npm test` — full suite (node:test), must be green before any merge to main. Tests cover: validation rules (each rule passing and failing), scoring rules (each rule, the urgent threshold boundary at exactly 70), the header check (unset env fails closed), and the three sample leads end to end (validate → score → expected branch: urgent / standard / invalid).

## Verification beyond tests (done by Joshua in n8n, not by agents)
The workflow JSON imports into a local n8n (`npx n8n`), the three sample leads are sent to the webhook, and each lands in the file the contract says it should. Any import quirk found there is fixed in the JSON and recorded as a contract change note.
