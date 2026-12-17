# MADLAB-124 — offline Goma MCP prototype

2026-12-17. Separate candidate based on accepted MADLAB-122 dcc45005d06b82b9faf50723610b4bd1ab1a310d. No provider network calls, real tokens, account changes, data import, deployment or expenses. The prototype is NOT imported into the application.

## Run

`node --test tests/goma-prototype.test.js`
`npm test`

`review/goma-adapter-prototype.mjs` exposes createGomaPrototype({transport, chains, reviewedMatches}). The transport is a caller-injected asynchronous mock accepting {name,arguments} and returning the synthetic decoded result object, NOT an MCP client or authentication implementation. It invokes only search_offers or compare_prices, with bounded query/chain lists and limit. The wrapper fails closed on malformed envelope, duplicate/missing groups, oversized result lists or transport errors; malformed rows and conflicting duplicate rows are excluded and counted by reason without echoing raw error payloads.

All fixtures are invented. The observed interactive Goma schema motivated the envelope and field names, but no real provider data or private records are committed. The standalone MCP response wrapper and full field contract must be verified later. Unknown additional row keys are quarantined conservatively; schema drift requires reviewed changes rather than silently accepting provider semantics.

## Normalisation and safety boundaries

- DKK prices expressed as integer øre with exact cent check; zero remains distinct from null. Pack normalisation supports g/kg/ml/l/stk only, using positive integer g/ml/stk; unknown/unsupported sizes remain unresolved. Neither unit price nor discount percentage is used to calculate a purchase.
- Explicit reviewed match binds chain + product ID + canonical net pack size/unit and Madlab item/form. No name/fuzzy auto matching, no inferred drained weight, no inferred substitution. The supplied reviewed-match registry is synthetic; a production registry needs independent validation of exact form, basis and provenance and its own authorization.
- Current and upcoming results are distinct; contradictory or malformed dates rejected; missing date not inferred. Comparison observations without verified validity remain observations only. fetchedOn is the caller's fetch date, not providerUpdatedAt or proof of freshness. Explicit per-response conflict quarantine and deduplication; no persistent idempotency ledger yet.
- Even matching current-date observations are chain-only, freshness unknown, entitlement unknown, multibuy unknown, confirmedLocal=false, eligibleForConfirmedBasket=false. No stock/route/plan/priceBook mutation; no promotion of chain prices to physical stores. Returned group counts are not full catalog coverage, especially offer-only chains. Ordinary 365discount/SuperBrugsen prices cannot be inferred. No raw image URLs, personal profile fields, request/transport errors or token returned in the normalized projection.
- Prototype has bounded input/list sizes, no retry loop, no network timeout implementation, no persistent cache, no secret storage, no source-terms enforcement and no authenticated production wiring. These are explicit 063 requirements after 062; never use injected real transport as a shortcut around the gate. The source URL policy deliberately accepts only a narrow known Goma product-link pattern, and may quarantine valid variations; verify against permitted official contract before expansion.

## Conditional standalone connection design (not implemented)

Goma documents remote Streamable HTTP MCP and OAuth for supported clients at https://goma.gg/ai-assistenter. Its partner API page https://goma.gg/partner/api requires agreement for systematic retrieval. Supplier has encouraged private MCP trial, but the exact unattended refresh, quota, cache/retention, two-member display and zero-cost terms remain unresolved. Existing interactive ChatGPT connection is not a transferable credential or Madlab OAuth session.

After owner062 and permitted provider scope: use the provider's documented MCP OAuth discovery/client registration and authorization-code + PKCE flow as applicable; validate issuer/resource/redirect and state, request minimal read-only scope, server-side token storage isolated per authorized household, never expose token to browser, repo, exports or logs. Confirm supported client flow, grant/refresh/revocation lifecycle, audience, provider-specific tool schema, source scope, and terms. Reuse an official maintained client only after compatibility/security review; no raw credential copy from ChatGPT. Use the existing approved free backend only if it can securely support the flow; do not create new infrastructure or spend without authorization.

063 must add permitted bounded refresh/on-demand, concurrency dedup, timeouts, quota/Retry-After, sanitized errors and credential revocation, per-chain freshness/coverage and cache/retention limits, local/eligibility validation, immutable provenance/history and independent UI/reducer/backup tests. Never schedule an unattended call before explicit applicable terms approval. If local evidence is absent, show indicative prices only; if normal prices are absent, show incomplete coverage, not a cheap complete basket. Manual entry remains failure fallback only. 123 remains an independent end-to-end gate and 021 physical acceptance remains separate.

## Evidence and handoff

40 synthetic assertions executed on the same function and test source in an isolated JavaScript runtime before creating the files; exact Node and full CI status to be checked on the final candidate. This is implementation by ChatGPT, not independent review/acceptance. Codex must review exact source, run focused and full Node tests, verify unaffected application/CI, scrutinize fail-closed behavior and integration assumptions and report defects before 124 is Done. Existing 062/063/123 gates remain; no live feed or production release.
