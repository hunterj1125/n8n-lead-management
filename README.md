# n8n Lead Management

A small local demo for validating leads, scoring valid leads, and routing them to JSON Lines files. The repository includes an importable n8n workflow and JavaScript modules with automated tests. The tests verify the modules and sample leads; they do not run n8n.

## Prerequisites

- Node.js 18 or newer, with npm.
- A self-hosted n8n instance to import and run the workflow. n8n is not installed or configured by this repository.

The JavaScript tests use Node.js built-ins, so no package installation is needed. From the repository root, run:

```sh
npm test
```

The test suite checks lead validation, scoring and its urgency threshold, the separate shared-secret header-check module, and the expected branches for the three sample leads.

## Local Modules and Samples

- `src/validate.js` validates a non-empty name, a plain email pattern, and a message of at least 10 characters. It returns `valid` and a list of plain-English `problems`.
- `src/score.js` scores a valid lead: 40 points for a valid email, 20 for a phone number containing at least 7 digits, 30 for a specific service, and 10 for a message of at least 50 characters. Scores of 70 or more are urgent.
- `src/security/checkHeader.js` is a separate helper. It checks the `x-lead-webhook-secret` header against `LEAD_WEBHOOK_SECRET` and fails closed if the environment variable is unset. The workflow currently has no header-check node, so this helper does not secure its webhook.
- `samples/urgent.json`, `samples/standard.json`, and `samples/invalid.json` contain fake example leads used by the tests.
- `.env.example` names the optional `LEAD_WEBHOOK_SECRET` variable for the helper. It contains no configured secret and is not read by the workflow.

## Importing and Using the Workflow

1. In your self-hosted n8n editor, import `workflow/lead-management.workflow.json` using n8n's file import option.
2. Review the imported workflow and ensure the n8n process can write to the configured local paths. The workflow starts inactive; activate it in n8n when ready to receive requests.
3. Send a `POST` request with a JSON lead containing `name`, `email`, `phone`, `service`, and `message` to the webhook URL shown by n8n. The webhook path in the workflow is `lead-management`. For example, replace the placeholder with the URL shown in n8n, then run:

   ```sh
   WEBHOOK_URL="<webhook URL shown by n8n>"
   curl -X POST "$WEBHOOK_URL" \\
     -H 'Content-Type: application/json' \\
     --data-binary @samples/urgent.json
   ```

The workflow JSON routes invalid leads to `data/invalid-leads.jsonl`, urgent leads to `data/urgent-leads.jsonl`, and other valid leads to `data/standard-leads.jsonl`. It also contains an Error Trigger branch targeting `data/errors.jsonl`. These are append destinations configured in the workflow, not files included in the repository. Create or make the `data/` destination writable for the n8n process, and check n8n's filesystem access settings and path resolution for your installation.

Tested live in Docker n8n — form intake, validation, deduplication, routing, and notifications verified end to end. In particular, the Error Trigger branch's n8n error-workflow configuration and file writes need to be verified in your n8n instance. The header-check module is tested by `npm test`, but the imported workflow currently has no header-check node and accepts webhook requests without that check.
