# Goma refresh policy — offline preparation for MADLAB-063

2026-12-17. Additive synthetic candidate based on PR49 a861ae8216154eb815d65e58d25546a042af1dbd. Does not change PR49, implement or activate 063, mark 062/124/123 done, or create a recurring job. No network, timer, real credential, data import, expense or runtime wiring. Run `node --test tests/goma-refresh-policy.test.js`.

## Contract

Pure functions initial(now), decision(state,now,trigger), reserve(state,{now,trigger,id}), finish(state,{now,id,sequence,outcome,retryAfterSeconds}). Explicit configuration is required; the fixture's quota, fixed window anchor, interval, lease duration and backoff values are invented, NOT Goma's terms or defaults. Clock input is integer epoch seconds. A real grant must first be verified and authorized; scheduled and on-demand permission are distinct. A scheduled trigger is supplied by the eventual caller, not scheduled by this component.

Reserve charges one operation before dispatch and creates a single pending lease. Finish requires matching request ID and monotonically increasing sequence. Quota applies to all trigger/retry attempts, with a fixed anchored window. A timeout/unknown dispatch result stops rather than assuming an expired lease means the provider was not called. Success records last successful completion only; it is NOT proof of a complete result, provider update time, local availability or fresh prices. The production caller must validate full intended response and distinguish per-chain missing coverage before reporting success. Expired completion cannot clear the uncertainty halt. 401/403 class, schema change, unknown quota reset and exhausted retries stop. A validated Retry-After delay is honored even beyond exponential cap. Without a trusted delay, stop. No reset API is provided.

## Required before real use

- 062 permission and zero-cost terms, actual standalone OAuth and provider scopes, quota accounting (including discovery/token calls where applicable), batching, cache/retention, and exact reset semantics. The fixed-window model must be replaced or adapted if the provider uses different quota rules (rolling/calendar/DST, bursts, per-account/shared scopes, multiple requests per operation).
- Authoritative server clock, durable atomic CAS/transaction for reservation and completion, persistent usage across restarts, scope keyed to actual provider quota, and secure access checks. The pure reducer cannot prevent two concurrent callers using the same stale snapshot. A lease is not a distributed lock by itself. Never reset state or modify configuration to bypass quota/authorization. Config changes require reviewed migration; revocation must cancel ongoing dispatch where possible and suppress publishing any result.
- Bounded real transport timeout, secure secrets, OAuth grant lifecycle, conservative HTTP/MCP error classification, validated Retry-After parser, explicit human recovery and quota reconciliation. Retry count covers consecutive failed attempts, including across windows; it is not a job-specific retry scheduler. Only retry authorized calls on reviewed safe transient outcomes. No credentials in this state, logs or exports.
- Separate ingestion of validated prices, immutable source/eligibility/freshness, reconciliation with manual data, and full UI/backend/backup/recovery regression. No timer or scheduled provider calls until authorized.

33 synthetic JS assertions passed in isolated execution. First test run found a real validation flaw (completion timestamp can be after attempt start); fixed validation and added repeated successful-completion regression. Exact Node CI and independent review remain required. Do not treat this as acceptance of 063 or operational readiness. Codex should review this independently alongside PR49; the existing physical and source gates remain.

## 2026-12-18 author correction (Codex R3)

Quota and minimum-interval denials return null when a safe nextAt cannot be represented, never an unsafe epoch value. Ordinary boundary remains unchanged. Existing 33 assertions and new three-condition regression passed in isolated execution of the exact source. Independent re-review and exact Node CI pending. No change to production requirements or activation.

