# Human-topic evaluation provider error

19 December 2026.

The human-topic evaluations were incorrectly run using the application's direct Anthropic API credential instead of the user's required AWS Bedrock route. This was an execution error by the coding agent. The user reported consuming $10. No refund or reimbursement has been issued or promised.

The old recorder explicitly loaded `ANTHROPIC_API_KEY` from a selected environment file. Repeated baseline and candidate runs therefore used direct Anthropic billing. Selecting Bedrock for coding agents did not change the application's evaluation transport. The agent should have verified that transport before any paid evaluation.

## Recorded usage

The private audit is `.vidlash/quality/human-direct-api-usage-audit-20261219.json`. It excludes copied worktrees, summaries, reviews and local pipeline checks.

- 157 recorded provider outcomes: 129 successful completions, two clipped completions and 26 HTTP errors.
- 131 outcomes contain both usage fields: 299,430 input tokens and 194,397 output tokens.
- A separate two-call diagnostic recorded another 4,168 output tokens, with input usage unavailable.
- The original 24-case baseline, two raw debug outputs and potentially interrupted requests lack complete usage records.

These are incomplete application records, not an account billing statement. They cannot establish the exact dollar charge, remaining balance, or refund eligibility. The user's $10 report is retained without presenting an invented reconstruction of the bill.

The first saved hosted run started at 12:53:02 UTC. The final direct-provider status check at 13:35:15 UTC returned insufficient credit. No further direct Anthropic evaluation calls were made after that check.

## Correction

The evaluation recorder now requires `--provider bedrock`, strips inherited direct Anthropic credentials from its process, and rejects settings files containing those credentials. It loads only the AWS region and explicit Bedrock writer/reviewer model IDs. Authentication uses the operator's existing AWS credential chain; no credentials are copied into the repository.

The Bedrock transport uses a fixed AWS runtime endpoint, one SDK attempt, a 60-second timeout and the existing completion validation. A missing Bedrock configuration or failed request cannot fall back to the direct Anthropic API. Mocked tests cover that behavior even when an Anthropic key is present elsewhere in the environment.

A real Bedrock preflight succeeded at 13:42:05 UTC with the direct API key absent: 18 input tokens and four output tokens. The receipt is `.vidlash/quality/human-bedrock-preflight-20261219.json`. The user then explicitly instructed the agent to continue using AWS Bedrock. Subsequent evaluation results identify AWS Bedrock and the actual model IDs in their manifests, separately from the earlier direct-provider evidence.

This correction applies to the evaluation runner and explicitly selected Bedrock transport. It does not silently change the already-deployed application's provider settings or deploy a new production release.
