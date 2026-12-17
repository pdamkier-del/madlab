# Goma catalog bridge — offline preparation for MADLAB-063

2026-12-17. Additive synthetic candidate based on PR49 a861ae8216154eb815d65e58d25546a042af1dbd, independent of PR50. No changes to app runtime or its manual price book, no provider calls, credentials, data import, deployment or expenses. This is not completion of 063 or acceptance of 124.

## Interface and boundary

projectGomaCatalog({catalog,registry,batches,asOf,shoppingOn}) accepts the normalized PR49 mock output, current catalog, an explicitly reviewed mapping and two calendar dates. The registry extends PR49's match with a reviewed exact label and a unique stable skuId. The bridge validates the mapping again against the current item ID, form, dimensional unit and net pack. A changed label/pack, deleted item or changed form/unit goes to review; no fuzzy matches or mass-volume conversions. Drained forms are excluded from this net-only prototype. A future mapping review must also validate edible basis, GTIN/variant evidence and product identity; the registry is not built automatically.

Outputs are separate indicative-review-only candidates, with an SKU proposal compatible with the existing validateSku contract. They are not price observations, cannot be written through price-record, and cannot confirm a local basket. No actual stock, plan, shopping list or manual price is changed. Source labels and prices are synthetic; no stored real supplier records. The candidate retains chain, provider reference, fetch date, validity, price in øre and tool sections. Provider freshness/entitlement/multibuy remain unknown; a date-window match is not proof of those facts. Ordinary observed prices are never assumed valid on a later shopping day.

The bridge collapses identical evidence across the two tool sections, flags conflicts in the same identity and conflicting overlapping windows among remaining same-fetch-day candidates. Different fetch dates and campaign periods remain separate. This is not a persistent conflict ledger, ranking or source-of-truth selection policy; later production reconciliation must account for conflicting/rejected evidence across batches/dates, including overlapping observations when an earlier exact identity was quarantined. No complete price total or stock claim. Empty results mean missing coverage, not zero or no stock.

## Test and handoff

Run `node --test tests/goma-catalog-bridge.test.js`. 37 synthetic assertions of the authored bridge functions passed in isolated JavaScript execution. A separate Node integration test runs the actual PR49 mocked adapter through this bridge and validates the SKU proposal with the actual application pricing validator; it also checks that the result cannot be passed as a manual observation. That test and full exact CI require confirmation. Codex independent review remains required.

063 still awaits source terms/permission and real standalone authentication, quota/cache/retention, authorized persistence with atomic writes, safe freshness/local/eligibility semantics, and actual application integration. PR50 contains independent offline refresh policy. 123 remains independent end-to-end QA after integration; physical021 remains unchanged. No operational readiness or deployment implied.
