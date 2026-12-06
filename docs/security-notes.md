# Security Review Notes

## Scope

Review of the webhook trigger, shared-secret helper, and workflow wiring against the project contract. This is a static review; the workflow has not been imported into or exercised in a running n8n instance.

## Findings

- **The shared-secret check is not integrated into the workflow.** The webhook connects directly to validation, so requests are processed without calling `src/security/checkHeader.js`. The helper does not protect the workflow merely by being present in the repository.
- **The webhook responds before a downstream check could reject the request.** The trigger is configured with `responseMode: "onReceived"`. If a header-check node is added, this response mode would send a response before that check runs. Use a response mode that waits for the check and return a rejection response when the header is absent or invalid.

## Helper behavior

`src/security/checkHeader.js` checks `x-lead-webhook-secret` using case-insensitive header-name lookup and exact value comparison against `LEAD_WEBHOOK_SECRET`. It fails closed when the environment variable is unset. No secret value is stored in this repository.

## Operational note

Until the workflow includes and correctly orders a header-check node, treat the webhook as unauthenticated and do not expose it to untrusted networks. The helper behavior and workflow rejection behavior have not been verified in a running n8n instance.
