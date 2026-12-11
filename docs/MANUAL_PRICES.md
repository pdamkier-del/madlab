# MADLAB-061 · manual products, package basis and price history

## User behavior

Økonomi now supports a named product/package linked to an existing ingredient
variant. Record net quantity, optional drained weight, the explicitly usable basis,
store, DKK package price, observation date, inclusive validity dates, membership and
manual source note. Products with unknown usable quantity can be retained without
pretending they have a comparable unit price. Nothing is purchased automatically.
The three primary tabs remain Indkøb / Mit køkken / Ugeplan.

A package size/form change creates a new product. New observations append to the
same immutable product; previous prices and package snapshots remain available.
Choose a product explicitly for planning. Among eligible observations for that
product, use the latest observation date, breaking same-day ties by append order.
Never use an observation before its observation date. Future, expired, unknown and
membership-only prices are labeled separately. The global manual-membership option
is retained; it is a user declaration, not merchant account verification.

A price record does not advance an old plan's period. Its stored calculation date
still applies, so a newly observed quote cannot be backfilled into yesterday's plan.
The UI shows both today's quote date and the stored plan date. Explicit replan or
the existing period-update flow is required to move the household horizon.

An explicitly selected product with no valid/known/comparable quote leaves the
planning price unknown. It never silently falls back to illustrative prices. Clear
the product choice explicitly to restore the earlier manual/illustrative fallback.
Old simple manual offers remain available, with unknown observation date shown;
existing illustrative defaults stay clearly identified and are not live prices.

## Data and unit contract

Optional `state.priceBook`, version1, contains immutable products (`skus`), append-only
`observations` and explicit ingredient→product selections. No empty price book is
invented when reading old v1/v2 backups or SQL households. It first appears when a
price action is confirmed. Existing household state version2 and nine SQL migrations
remain compatible; no new SQL schema or external service is introduced.

SKU/product ID is separate from ingredient ID. Recorded form and native unit must
match the linked variant; categories/families do not establish equivalence. g↔kg and
ml↔l use only their exact scale factors. No density, edible fraction, cooked yield or
grams/piece is inferred. If a drained ingredient has both net and drained weights,
use the declared drained weight. Unknown/mismatched dimensions cannot become a
planning package. A net amount is usable only as an explicit declaration that it
represents the ingredient's registered form; it is not nutritional basis approval.

Prices use integer DKK cents. `null` means unknown; explicit0 means a manually
recorded free price. Comparable unit-price ordering uses integer cross-products,
not floating-point comparisons. Different ingredient variants/forms/native units
are not ranked as interchangeable products. Displayed kr./kg, kr./l and kr./stk are
derived from the recorded package basis and remain manual, unverified observations.

## Persistence, safety and limits

Strict `price-record` and `price-select` commands share the existing authenticated,
revisioned, idempotent event path. Unknown nested fields reject. The reducer appends
an event containing the immutable package and observation; backup validation checks
book/history consistency. Editing book facts without their matching original events
rejects without overwriting the original recovery data. This is consistency checking,
not a cryptographic signature or proof that a manually entered price is true.

Price changes refresh plan-origin demand and package cost while preserving manual
shopping notes, actual lots, past purchase prices and cooking history. They never
consume or acquire stock. Actual purchase/cooking still needs its separate confirmed
event. A selected unknown quote remains unknown in planning.

There are explicit limits of100 products and1000 price observations per household,
in addition to existing state/receipt quotas. At the limit, reject and request an
export/controlled history decision; no silent deletion or automatic archive. This is
not unlimited history or long-term operational acceptance.

## Actual technical verification

- 13 new Node tests cover unit/basis compatibility, net/drained semantics, unknown
  vs zero, dates/membership, immutable/idempotent commands, reprice/manual-note/stock
  conservation, backups/tampering, custom nonfood counts, strict nested payloads,
  inert source text and bounded history. Existing81 Node tests remain applicable.
- New browser flow at390/1440 covers registration,240g drained vs400g net, subsequent
  price observations, unknown price, selection/clear, inert long labels, backup and
  offline reload. An initial phone-layout failure exposed long unbroken product
  labels; scoped wrapping fixes it and the full two-size flow passes.
- 13 isolated PostgreSQL/PGlite checks exercise two SQL household identities,
  concurrent revision conflict, lost-response replay, unknown-price handling,
  outsider/revocation denial, backup and isolated restore. The report binds the
  tested JS/Edge source fingerprint. An initial fixture used JavaScript replacement
  text that reduced SQL dollar-quote delimiters; the known setup helper was restored
  and the complete13-check run passes. No product validation was relaxed.
- Existing mobile/desktop/security/PWA regression and three Python checks are
  recorded in STATUS after completion; exact external CI is recorded separately.

All fixtures are synthetic. No live retail source, actual merchant membership,
hosted061 Edge/HTTPS/Auth flow, private household data, provider backup/PITR or
physical phone acceptance is claimed. The old hosted a916/backend18 test app is
unchanged. Independent review and a coordinated frontend/backend deployment/test
are required before release.062–066 and automatic offer ingestion remain parked.

Rollback before release: decline this candidate. After any future rollout, export
versioned state and test the target version before downgrade; preserve the optional
price book and original events instead of stripping history to make an import pass.

## Review corrections
Known package quantity and SKU provenance survive missing, expired or membership-ineligible prices; price remains null. Unknown physical basis remains unsized demand. Cash totals are null if any price is unknown; strict finite budgets exclude incomplete quotes, and unbudgeted previews explicitly show unknown price. Prospective stock value remains unknown, never free.

Price-record, price-select and membership-setting actions preserve the existing routine anchor and plan price date. Membership changes refresh the stored basket at that date. Explicit period-roll or plan-confirm advances the period; other recurring-demand behavior is unchanged.
