# Workflow Specification

This document is the implementation target for `workflow/lead-management.workflow.json`. The workflow receives a lead, validates it, scores valid submissions, routes it to a local JSON Lines file, and captures execution failures.

## Input

The webhook accepts a JSON object with:

- `name`: string
- `email`: string
- `phone`: string, optionally empty
- `service`: string describing the requested service
- `message`: string

## Main workflow

1. **Webhook trigger**
   - Accept `POST` requests containing the lead JSON.
   - If the optional shared-secret header-check Code node is present/enabled, reject requests that do not pass it before validation or any other lead-processing node runs.
   - The secret is configured only through `LEAD_WEBHOOK_SECRET`; never embed its value in the workflow.

2. **Validation Code node**
   - Apply the same rules as `src/validate.js`'s `validateLead(lead)` function.
   - A lead is valid when its name is present and non-empty, its email matches a plain `something@something.something` pattern, and its message is present and at least 10 characters long.
   - Return the original lead fields with `valid` and `problems`. `problems` is an array of plain-English messages, one per failed rule. Malformed input must produce an invalid result rather than an uncaught validation error.

3. **Validity IF node**
   - Test `valid`.
   - False output: append one JSON object containing the lead and `problems` to `data/invalid-leads.jsonl`, one object per line, then stop processing that lead.
   - True output: continue to scoring.

4. **Scoring Code node**
   - Apply the same rules as `src/score.js`'s `scoreLead(lead)` function. Scoring only receives valid leads.
   - Start at 0; add 40 for a valid email, 20 when the phone contains at least 7 digits, 30 when `service` is non-empty and is not `other`, `general`, or `not sure` (case-insensitive), and 10 when the message is at least 50 characters.
   - Set `urgent` to true when the total score is at least 70.
   - Return the lead fields with `score` and `urgent`.

5. **Urgency IF node and local storage**
   - Test `urgent`.
   - True output: append the lead and its score/urgency fields to `data/urgent-leads.jsonl`.
   - False output: append the lead and its score/urgency fields to `data/standard-leads.jsonl`.
   - Use n8n's Read/Write Files node with self-hosted local file paths. Each appended record is one JSON line.

## Failure workflow

Configure an Error Trigger workflow for execution failures. Append an object with `timestamp`, `node`, and `error` fields to `data/errors.jsonl`, one JSON line per failure.

## Security and parity requirements

- Do not store credentials, tokens, or secret values in workflow JSON, code, samples, or documentation.
- If the webhook header check is enabled, use the shared-secret environment variable `LEAD_WEBHOOK_SECRET`; do not store the secret in the repository.
- The security module's `checkHeader(headers)` fails closed when the environment variable is unset. The workflow check is disabled only when its check node is removed.
- The validation and scoring Code node implementations must match their respective tested source modules in `src/`.
- The workflow uses local files only and requires a self-hosted n8n instance with access to the repository's `data/` directory.
