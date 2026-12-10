# MADLAB-024 — remediation in progress

Binding review: PR17 `e84ac2dceee961d9fc034701ef4cce090d458288`. This is implementation evidence, not independent review or private release approval.

- R01: shared strict ID/command contract, allowlisted plan fields, escaped/encoded URL attributes and decoded routes; unsafe imported identities fail without overwriting original data. CSP blocks inline code. Synthetic markup remains text in independent mobile/desktop browser profiles.
- R02: ordinary corrections changing zone/item/basis/unit/container/opened/phase mark stock unresolved. Legacy frozen-to-fridge edits record thawed phase and retain label dates; no client food-safety approval. Node and browser regression passed; dedicated API coverage is being extended.
- R03: fresh membership check on every activation, including cached conflicts; unchanged durable commands retry after relogin. Foreign revisions become reachable persistent conflicts. Lost committed responses retry idempotently; unauthorized cached views remain hidden. Three targeted Node regressions passed; exact expired-login browser regression remains to be added.
- R04: strict Edge action envelope and per-command nested allowlists; purchase identity/date come only from the envelope. Injected actor/state/date/id fields reject atomically. Actual synthetic HTTPS negative API tests passed.
- R05: separate free Render Static Site approved by owner on 10 December; deployed draft098d6e5c, exact-hash authenticated isolation checks pending. Shared GitHub Pages origin remains synthetic-only. Password/access/refresh tokens stay in memory; durable IndexedDB outbox contains household projections/commands, not tokens. Logout hides but retains pending queue; activation requires fresh online authorization. Downloaded backups are AES-GCM encrypted with user passphrase, held separately. No production recovery-email flow or physical PWA acceptance claimed.
- R06: locally measured reducer/JSON growth at 100/1,000/10,000 synthetic commands (report grows as benchmark completes). SQL receipts now retain request, revision, actor/time and metadata without a redundant full state snapshot. Replay checks membership under lock, returns current authorized projection plus original revision. No event/history/receipt identity is deleted. Isolated PostgreSQL migration/replay/revocation/rate/reset/quota tests passed. Actual HTTPS recovery/regression is rerunning.

## Conservative synthetic test limits

Every direct public RPC is subject to 300 successful requests/user/minute; failure rolls back counters, so this is not a DDoS guarantee. Server warning at 240 hits; denial is 429 through Edge. Fixed windows are not a rolling bandwidth allowance. Upstream Auth/provider limits still apply. The private rate table is bounded by verified auth identities and cascades on deletion.

Commit caps: 2 MiB state JSON text, 64 KiB command request, 5,000 receipt identities or 8 MiB compact receipt JSON per household. Allocation caps: 20 households/project, 3/owner, 4 members/household, 50 total retained invitations/household. No automatic pruning or silent loss of audit/idempotency data. Caps deliberately stop the synthetic test before the provider free storage ceiling; not a production capacity estimate. Export and operator review are required at exhaustion. Denials do not delete data. Retained invitations count even after use/revocation.

Remaining R06 work:   durable operations alert runbook, measured SQL physical-size comparison, exact-hash HTTPS acceptance and independent review. No long-term private operation accepted.

A membership-checked revision-only RPC replaces unchanged whole-state reads; active visible pages poll every ten seconds, hidden pages pause. Conservative client warnings trigger at 1 MiB projection, 4,000 commands or 4 MiB receipt fingerprint text. These are early warnings, not exact remaining provider storage.

## Actual checks so far

53/53 Node tests. Existing full M01, shopping and inventory browser suites pass at 390/1440px; PWA offline/update/private-cache-exclusion suite passes. New inert text and legacy-thaw form tests pass at both widths. 61 actual HTTPS synthetic API/two-profile checks passed before compact receipt migration; post-migration full61 and recovery19 also passed; later revision-probe changes await their own rerun. See dated JSON reports; no real household data.
