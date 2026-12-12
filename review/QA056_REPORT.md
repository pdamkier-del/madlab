# MADLAB-056 — independent integrated technical QA

2026-12-12. Candidate pinned to PR40 a0be476f358441f26784012db6e9f94f887bb503, fingerprint sha256:6e060d59fea2ce82f3ee1a33ab6b389419a874a5483bcf43ee5d037ae1b2f85b. 054/117 accepted independently by Codex (PR39 comment7653414281), 055 accepted by ChatGPT (PR40 comment7653493360). Evaluation is complete within technical scope, **pilot/release NOT accepted**. 058 owns corrections/integration and verification on the new exact candidate. Existing physical, actual hosted Auth, recovery, release and private onboarding gates remain. No production data, deployment, expenditure, new service or scope expansion.

## Evidence and scope

CI48986448524 completed success, test job150670926126 log inspected: actual 219 Node pass / 0 fail, 3 Python, browser/PWA at 390/1440, build/deploy skipped. Existing four-slot/11-portion oracle and 216-case family benchmark actually passed on candidate. Independently recomputed oracle in previous preparation (41 assertions, synthetic FEFO, whole packs, eligibility, budget/meat, per-item conservation); exact fixture blob 120a3e626bc0e0cdccca3aafe1d2498007274233 is unchanged. D: 6000 øre, 500g meat, 100g expired, 540g usable terminal; E fails meat, F budget, G/H eligibility. No global optimum or real-world shelf-life inference.

Inspected exact candidate implementation and tests. Four isolated SQL reports have identical candidate fingerprint and 14+18+14+13 =59 distinct scoped checks; reviewed labels and planner-origin/private test source, including independent synthetic SQL identities, atomic cook/replay/undo, stale revision, outsider/revocation, backup and isolated restore. These are Codex-reported isolated PGlite/RPC/reducer runs, not independently rerun or actual hosted Auth. No full independent Node/browser/SQL rerun in this session. CI logs, independent source execution below and earlier independent oracle form evaluation evidence.

| QA | Result / evidence |
|---|---|
| Q01 11 servings, objective, mass/pack/budget | Oracle and actual solver CI pass, 216 brute-force combinations match; no global-optimum claim. |
| Q02 unknown data, hard/soft, equipment/time/cuisine, capacity | Validator tests pass; explicit unknown/no constraint certification; all runtime time metadata null and limited edible basis remain material restrictions. |
| Q03 approval boundary | 055 regressions pass; legacy auto/model/choose disabled; commonWeekBasket engine tested but legacy UI intentionally unavailable. |
| Q04 locks | CI 3 regressions plus browser both widths and isolated SQL lock reports; retained instance/variant/portion/date, explicit unlock; private locked snapshot cannot be replaced automatically. |
| Q05 actual shopping reconciliation | **FAIL, P1 below**; marginal-cost and dedup tests pass at engine level but confirmed shopping can diverge from validated preview. |
| Q06 private CRUD, scaling, cook/undo/history, two identities | Both-width browser logs and 14/18/14 SQL reports; manual-only, snapshot and replay tests pass. Actual hosted separate-session smoke/recovery still required in 058/025, no inferred production safety. |
| Q07 import/explicit save/duplicate/stale/escape | 054/117 independent acceptance; CI strict validator, editor, integrated private browser and expanded retry tests. |
| Q08 seasons | 40 editorial identities, default-off filter, untagged/helår/year-boundary and soft preference pass. Private detail does not expose tags; see P2. |
| Q09 nutrition/provenance | 037/036 accepted, reviewed preset scaling, unknown total preserved, nutrition browsers pass, direct CC BY 4.0 link and Norwegian attribution present. Own recipe details omit nutrient estimate/unknown label; see P2. |
| Q10 three tabs, restart, backup, offline | M01 browser both widths, PWA, two-tab conflict and empty-plan flow pass. Physical two-phone acceptance not performed. |
| Q11 access, revision, replay, recovery | 59 scoped isolated checks plus CI; actual hosted matched-client/server/auth/cache/origin/rollback and physical/private gates still outstanding. |

## QA-058-A (P1) — preview / stored basket / shopping list diverge

In src/week-planner.js basketForMeals takes max(calculated missing, remaining manual) then rounds up whole packages. week-confirm in src/household.js validates submitted proposal via readyWeekSlots, then discards its basket and calls materializePlan, which recomputes demand without manual quantities; replanShopping clears fulfilled and preserves manual overrides. src/shopping.js shoppingRows uses manual quantity as total rather than max/whole pack. UI warns when manual quantity is below calculated demand; that older intentional override policy should remain available for explicit partial purchase, but it is not equivalent to the confirmed controlled basket. Actual batch purchase defaults to the displayed row.quantity. Thus verified plan claims and buying workflow are not consistently linked.

Executed exact extracted functions basketForMeals, materializePlan and shoppingRows on pinned source in JS with stubbed projection, recipe materialization, package and catalog (artificial 500g pack, 2000 øre). 18 assertions reproduce 6 cases; this is a source-level control-flow reproduction, not complete app simulation.

| Calculated shortage g | Manual g | Preview g | Saved basket g | Default shopping g |
|---:|---:|---:|---:|---:|
| 500 | 100 | 500 | 500 | 100 |
| 500 | 750 | 1000 | 500 | 750 |
| 0 | 750 | 1000 | 0 | 750 |
| 500 | absent | 500 | 500 | 500 |
| 0 | 100 | 500 | 0 | 100 |
| 500 | unknown | 500 | 500 | 500 (unknown manual rejected by validator; not confirmable) |

Required: keep authoritative validated basket and explicit manual intent in a consistent model; preserve existing manual notes/nonfood and deliberate partial purchases. Default shopping must reflect validated packages/quantities or show a clear, explicit changed-plan/partial-purchase confirmation and revalidate affected assumptions. Do not silently overwrite manual intent or deduct stock at plan confirmation. Full reducer + actual browser regression for smaller/larger/manual-only/unknown/partial fulfilled quantities, shared packages, targets, dates/anchor and refresh, replan and two independent identities. Confirm exact plan/list/cash/mass equality at confirmation and no double count or stock mutation. If basket changes after new observations/actual purchase, distinguish changed estimate and actual spend. Recheck budget/capacity/expiry independently; no rounding away unknown. This is a release blocker.

## QA-058-B (P2) — own-recipe details and unknown data

src/ui.js privateRecipePage displays ingredients, steps, equipment and times but no nutrition estimate/explicit unknown indicator or season label. Keep user-owned drafts manual-only. At minimum show explicit unknown nutrition and season tags where available; if using existing accepted nutrient reference profiles, scale only documented matching edible inputs, display partial coverage and source attribution. Do not add new source data, infer gram conversion or activate private recipes. Test older and edited/pinned versions, unknown values and portion scaling. User requested nutritional information per dish; distinguish unknown from absent UI. Existing accepted public recipe nutrition logic stays intact.

## Known limitations to retain (not automatic new scope)

Runtime adapter currently marks every catalog product edibleGrams:false; validator returns null for unverified edible expiry mass, and Pareto selection only ranks verified cash and waste. Do not imply that actual household suggestions are always ranked by edible waste; explicit unknown / not ranked should remain visible. Review whether existing verified bases can support more coverage without inventing evidence; no new nutrition/price/safety research prerequisite. Verified synthetic comparison is not a real household benchmark. All legacy timing/technique/equipment gaps and limited accepted pool remain explicit. Old common-basket UI remains closed (pure commonWeekBasket tested, including over-budget shared basket); do not reopen without authoritative approvals and equivalent validation.

## Handoff

058 is correction/verification task, not a second development project. Resolve P1 before pilot, handle P2 within existing scope, rerun exact relevant tests plus complete integrated CI and existing isolated/authorized hosted verification. Actual two-session HTTPS/Auth, client/Edge/cache/recovery/rollback and physical 021 remain gates. Use existing synthetic test environment only with required approval; no live deployment now. ChatGPT can assist separately reserved bounded fixes, Codex retains integration/release responsibility. QA056 acceptance is an evaluation with documented deviations and handoff, not a claim that all app checks pass. No self-certification of private release.
