# MADLAB-063/123 — provider-independent preparation (2026-12-14)

Preparation only; no task reservation, implementation, acceptance, network calls or supplier permission. Owner chose automatic offers and reports sending the Goma inquiry. 062 remains blocked until concrete terms/cost/access are approved. Do not start gated 063 or claim 123 accepted. 021 and 025 are independent. Base for inspection: accepted 122 dcc45005d06b82b9faf50723610b4bd1ab1a310d; rebase/reconcile on the actual latest accepted runtime before implementation.

## Integration seam identified in accepted source

`src/pricing.js` validates `sourceType === 'manual'`; `local` requires explicit physical store, storage zone, useBy (blank allowed) and litresPerPack (null allowed), optional multibuy. `src/joint-basket.js` only includes dated eligible observations with `local.storeId` present in the private walking profile. It does not itself enforce provider freshness or cache licence. Do not pass feed data through manual entry as if user-confirmed; do not attach local merely because the household has a store of that chain. A new approved source needs explicit provenance and freshness, validated versioned import, history/backup compatibility and server-side authorization. Unknown volume/expiry/storage facts cannot be invented to satisfy current fields. Keep chain-level price suggestions distinctly indicative; complete validated local baskets require evidence for local scope and all existing hard constraints. Source may lack local pricing; report this as a functional limitation rather than fake automatic local coverage.

## Conditional adapter handoff

1. After 062: record approved provider, exact access model, read-only scopes, permitted refresh/caching/retention, local and membership semantics, quotas, visibility and cost ceiling. If any missing, do not activate. Actual endpoint/payload/auth fields unknown; the following examples are NOT Goma's schema.
2. Keep provider response -> validation/normalisation -> review/quarantine -> accepted observations separate from household stock, plan confirmation and purchase/cook. Use immutable source observation keys, provenance (provider, source ID, observed/provider update time, fetched time, campaign dates, scope, source reference, terms/version where applicable), strict money/unit/schema checks. Distinguish provider facts from user-supplied local stock/storage facts. Preserve manual observations and historical confirmed plans; any new source record must not mutate actual stock.
3. Prefer daily refresh only if permitted; no assumption midnight is provider update time. Bounded on-demand within same quota, server-side secrets, no home address/stock/profile in requests or logs. Deduplicate concurrent refresh and replay. Respect Retry-After and approved quotas, bounded retries for transient failure only; 401/403 disables refresh pending action, unknown schema quarantines, no partial success claimed as whole coverage. Never refresh stale timestamps simply because an HTTP request succeeded. Expiry and freshness are separate gates; dates interpreted in Europe/Copenhagen. No zero-price substitution, no automatic membership/activation, no hidden paid fallback.
4. New source type/contract must be reconciled with reducer, event validation, persistence/backup, old backups, browser, server fingerprint and rollback. Preserve three tabs; advanced source status only as needed. User must see current/unknown/stale/expired, data scope, last successful refresh and any incomplete basket. Never call external routing. No deployment until all relevant gates.

## Synthetic acceptance examples for adapter and independent QA

All values below are invented test data, never real prices or a provider payload. These complement the earlier 060/120 scenarios and existing 122 tests. Expected results are a proposed acceptance oracle, not tests of an implemented adapter.

| ID | Input / scenario | Required result |
|---|---|---|
| A01 | 500g exact SKU, 2000 øre, chain only, dates valid | 40 kr/kg indicative; no verified physical store assignment even if same chain exists in walking profile |
| A02 | Same exact SKU and explicit permitted local scope; shelf-life/volume absent | Retain unknown facts; no fabricated date/volume or verified complete local plan; existing independent validator decides feasibility |
| A03 | Same upstream ID received twice, identical revision | One immutable observation; no duplicated quantity, price event or stock movement |
| A04 | Same SKU/store with provider revision containing explicit unknown price | Latest admissible unknown is not 0 and does not silently select older price as current; history preserved if licensed |
| A05 | Two different sources conflict on pack or scope | Keep provenance; quarantine unresolved match rather than merge units or overwrite manual confirmation |
| A06 | 400g net / 240g drained, 1200 øre | 30 kr/kg net vs 50 kr/kg drained; only compare equivalent basis |
| A07 | 1 package costs 1800 øre, 2-for-3000, eligible, 3 packs needed | 4800 øre under documented repeatable offer; if limit or membership unknown, do not apply unverified discount |
| A08 | 2-for-4000 when two singles cost 3600 | 3600 øre if ordinary price available and terms permit; no forced worse discount |
| A09 | Supplier fetch succeeded today but provider update stale beyond approved freshness window | Stale remains stale; fetched timestamp cannot restore eligibility |
| A10 | Campaign valid Dec 13–14 (local dates), plan shopping Dec 15 | Expired; no use in confirmed current basket |
| A11 | Member/personal price with eligibility unknown or false | No discounted price assumed; known ordinary alternative or unknown; no cross-user entitlement |
| A12 | Unknown pack, fuzzy chicken sausage vs chicken breast or soup vs meat | Unresolved; no auto ingredient match or g/ml/stk conversion |
| A13 | 429 with Retry-After, parallel refresh, quota exhausted | One refresh per permitted scope; no call before delay/reset; stop at quota; show last valid status, no aggressive retry |
| A14 | 401/403, revoked grant or unknown schema | Disable/stop or quarantine; no token leakage, no stock change, no fabricated fallback current price |
| A15 | Page 2 fails after page 1 succeeds | Partial coverage explicit; no claim complete refresh or complete validated local basket |
| A16 | Chain coverage missing or stale in one of five target chains | Explicit per-chain coverage; never infer no offers from missing data or silently insert 0 |
| A17 | App restore from prior manual-only backup; new source records through current backup | Old data remains readable; new provenance and validity preserved, forged source/local/price proof rejected |
| A18 | Feed updated after plan confirmation | Historical plan proof preserved; status changed/needs recompute; no actual stock, purchase or cook mutation |
| A19 | Browser asks for refresh as nonmember or unauthenticated; provider returns token in error | Deny before fetch, redact logs/errors; no token/address in client, cache or export |
| A20 | Provider price covers three stores but weekly optimizer may use at most two | Existing max-two/directed-loop/stock/locks/portion validator unchanged; unknown local price not eligible for complete claim |

### Independent small arithmetic oracle (synthetic)
- A01: 2000 øre / 500 g = 40 kr/kg.
- A06: 1200 øre / 400 g = 30 kr/kg; 1200 øre / 240 g = 50 kr/kg.
- A07: 3000 + 1800 = 4800 øre; no qualifying discount at one package (1800).
- A08: min(4000, 3600) = 3600 øre.
- Max-two store reference: need exactly one X and one Y (same pack, eligible; no existing stock, all waste equal). A: X=1000,Y=4000; B: X=2500,Y=1200; C: X=700,Y=5000. Home loops A=200m,B=400m,C=600m; directed complete tours AB=650m,BA=700m,AC=800m,CA=850m,BC=900m,CB=950m. Shortest feasible: A only=5000 øre,200m. Cheapest: C for X+B for Y=1900 øre,900m. A+B=2200 øre,650m. B only=3700 øre,400m. These four are nondominated; middle walking rank (lower median) = B only. Confirm all routes use <=2 stores. These expected numbers test ranking of an exhaustive tiny field, not global real-world optimality.
- If C has chain-only price, exclude C from confirmed local comparison. Cheapest becomes A+B=2200 øre at650m. No assumption of chain coverage.

## Existing physical gate

The current accepted synthetic test app is the 8de3888a/Edge29 candidate from 118/119, not the later 121/122 branch. Existing `review/OWNER_RELEASE_CHECKLIST.md` at 715df7ae5ed8ec3eb2a1a8e1a4c4ff71ac71363e is the 12-step two-phone procedure; its old pre-deploy header is superseded by accepted 118 evidence and 119 acceptance. Check actual hosted revision before writes. The accepted test report ended with zero Auth users/households; coordinate approved synthetic identities before attempting invite/login. No real household inventory, credentials, or photos in public Git or synthetic test. 021 is owner physical acceptance, not an automated substitute. Record failures and stop/retest per existing checklist.

No provider access, data collection, account creation, costs, deployment, runtime edits or new authorization. The arithmetic reference is independent of the runtime; A01–A20 remain future integration/QA checks. Existing 062/063/123 gates and statuses stay intact.
