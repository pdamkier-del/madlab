# MADLAB-056 — preparation, not acceptance (2026-12-12)

Pinned reference candidate PR40 91aeee80ad8c0b6cc2014c75fa16e25de886fac8. 055 is actively reserved by Codex for review corrections; 054/117 await independent Codex review. Do not start/mark 056 done before all dependencies are accepted. This is parallel preparation only, no runtime changes.

## Recomputed arithmetic oracle

Read tests/fixtures/everyday-week-acceptance.json at the pinned revision. Independently allocated each chronological demand (fixed routine before dinners), FEFO over compatible available lots; bought the minimum whole packs when short. Checked eligibility for all five options, exact demand/packs/terminal/expiry/cash/meat/portions/feasibility and conservation separately for all four product IDs per eligible option. 41 standalone JS assertions passed. Purchase-on-demand and new pack usability through day 7 are synthetic oracle assumptions, not actual shelf-life or storage data; no claim to validate integrated app or its purchase-at-start capacity model.

| Last choice | Portions | Cash øre | Meat g | Expired g | Usable terminal g | Outcome |
|---|---:|---:|---:|---:|---:|---|
| D | 11 | 6000 | 500 | 100 | 540 | feasible |
| E | 11 | 6000 | 700 | 100 | 460 | meat ceiling fails |
| F | 11 | 6800 | 500 | 100 | 940 | budget fails |
| G | — | — | — | — | — | household approval fails |
| H | — | — | — | — | — | technical eligibility fails |

Existing 053 tests already exercise this oracle and the 216-combination family benchmark. Repeat them on the reconciled candidate, not merely the earlier green CI.

## Acceptance matrix for the reconciled release candidate

| ID | Check | Evidence to collect |
|---|---|---|
| Q01 | 2/3/4/2 portions, fixed routine, FEFO, whole packs, meat and budget, expiry vs usable terminal, no duplicate allocation | Compare exact oracle above and 216-combination benchmark; run actual Node tests. |
| Q02 | Unknown prices, nutrition, time, capacity, edible conversion, hard and soft cuisine/equipment/technique/time filters | Actual validator tests; no zero imputation or silent relaxation; show unknown data in UI. |
| Q03 | All automatic routes including common-basket and alternate legacy route | Empty/pending/rejected approvals, approved hold, revoke after preview, no stale/forged grant; test server path and browser. Existing 055 P1; rerun after fix. |
| Q04 | Persisted locks including base/variant, portions, date; current active private snapshot; explicit unlock only | Confirm→reload→replan→backup/restore→second session; rejected or infeasible locked candidate explains conflict, not quiet substitution. Existing 055 P1. |
| Q05 | Manual shopping item, fixed demand and actual lots remain unchanged by preview/selection/replan; confirmed basket and marginal cash reconcile | Snapshot before/after, independent whole-pack sums; actual purchase changes only expected lots. Check common-basket selection uses the same validated basket or clearly reconfirms a changed basket. |
| Q06 | Own recipe create/import→save→approval→manual choose/scale→buy→cook→undo; edit/archive preserves original version and history | Current browser fixture covers local flow and two tabs in one context. Isolated SQL covers synthetic identities. Repeat on two independent authenticated sessions after authorized synthetic test rollout; assert revision and exact quantities, replay/idempotence, outsider/revoked access. |
| Q07 | Invalid JSON, unmatched item/form/unit, duplicate, stale revision, no implicit commit; escaped user input | PR39 expanded controller browser tests, PR40 private persistence tests. Reconcile both branches and verify exact final tests. |
| Q08 | Recipe tags multi/all-year/untagged, Dec→Jan, filter off/no match, explicit filter only; no safety/budget override | PR39 unit/browser and private record tags; actual local date and slot date; ensure private own recipe tags visible where appropriate; no ingredient season data. |
| Q09 | Nutrition for materialized recipe details and planned portions; clear partial/unknown and source attribution | Existing 037 requirements; private recipe detail currently lacks an explicit nutrient panel/unknown label (source inspection only, verify intended everyday requirement on integrated candidate). Do not invent edible-basis conversions. |
| Q10 | Mobile 390/desktop1440 three main tabs, empty plan restart, offline/reload, no stale preview after changes | Actual browser tests, screenshots and review; no assertion of physical-device test. |
| Q11 | Shared authenticated command, stale/replay/revocation, encrypted recovery/rollback, exact client/Edge fingerprint | Existing hosted authorization gates; no private data, new services or deployment without approval. Local SQL alone is not hosted evidence. |

## Boundaries

PR39 exact CI48968612450 test success; build/deploy skipped. PR40 initial CI48971686263 test success but review defects remain. No independent full Node/browser/SQL run in this preparation. No new task reservation, priority/owner/dependency changes, source/runtime change, live deployment, expenditure, or real household data. Keep 056 planned and the original 055 review blockers. Physical acceptance and private onboarding remain owner gates.
