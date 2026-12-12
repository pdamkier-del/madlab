# MADLAB-053 — bounded weekly planner candidate

Development/review candidate based on accepted045 `5b6bb73f70a856b57147dd366ac8692bc4798b68`. Accepted115/116 source/test/docs are copied additively from `2f73ff699b1a28a5f1f656678360481af60134ca` and `48a91428723eec40193ddfa6ce622a2292aca6d6`; their old Edge fingerprints are not copied. No main merge, Pages/Render/Edge deployment, private data, expense, SQL migration or new service. Existing navigation/UI/manual selection are unchanged.055 owns the actual candidate-selection UI, authenticated private approvals/recipe persistence, import/editor and complete user flow.

## Modules and trusted boundary

- `week-planning-contract.js`: strict v1 request, local calendar dates, revisions, independent servings, hard/soft preferences and numeric ranges.
- `week-planning-adapter.js`: only nine accepted base identities plus the two existing reviewed legacy swaps. All other corpus bases/variants remain held. Materialization uses the existing `dish()` and exact ingredient inputs. Nutrition uses accepted036 declarations and presets; incomplete full totals remain null.
- `week-planner.js`: constructs aggregate shopping with existing fixed-demand/target semantics, accepted116 bounded search, evaluated-set Pareto frontier, shared-basket checks and per-slot marginal purchases.
- `week-plan-validator.js`: independently rematerializes each selected recipe, rebuilds demands, allocates integer microquantities FEFO and recomputes package/cash/stock/capacity/constraint outcomes. It does not import the optimizer or use `additionalNeeds`, `take`, its proposed score, allocation or subtotal as proof.

The optional `context` is trusted executable application/test code, not JSON input, a household field or an imported recipe's claim of eligibility. Default context is the accepted registry. Synthetic tests use clearly named fixture contexts; that does not activate research families or imported private drafts. Never deserialize executable materializers or `technicalEligible:true` from a user import.055 must derive the eligible candidate set and shared base-ID approvals from current authenticated household state. The supplied request approval map is a pure adapter input, not an authorization service.

## Request and result

`planWeek(state,request[,context])` accepts:

```
{
  version: 1,
  start: '2026-12-11',                 // synthetic example, local YYYY-MM-DD
  revision: state.revision,
  eligibleRecipeIds: [...],           // explicit trusted candidate IDs, no fallback
  approvals: {stableBaseId:'approved'},
  slots: [{id:'slot-1',portions:2,date:'2026-12-11',lockedId:'...',hard:{},soft:{}}],
  away: [],
  budgetOre: 6000,                    // optional integer DKK ore
  meatG: {max:500},                   // optional dinner raw-meat range
  nutritionPerServing: {kcal:{min:0}}, // optional weighted weekly average
  purchaseFacts: {},
  maxEvaluations: 1000, maxNodes: 20000, limit: 10
}
```

This example contains no real household approval or actual product price. One to seven slots, each1–20 servings; distinct base IDs, so swaps cannot count as additional dishes. Date and lock are optional. Explicit dates are checked and reserved first; missing dates then receive remaining distinct provisional in-week model dates in slot order, excluding away days. Explicit dates never move to accommodate flexible slots. Duplicate explicit dates and insufficient remaining days still reject. These are explicit simulation assumptions, not a mandatory weekday UI or permission to cook beyond actual lot conditions. Caller055 must preserve/preview the modeled dates or revalidate after changing them; actual cooking always reconciles today's compatible stock through existing commands.

Hard and soft per-slot keys: `cuisines`, `equipment`, `techniques`, `maxActiveMinutes`, `maxElapsedMinutes`, `maxLeadMinutes`, `mealTypes`, `ambitions`, `stockItems`, `favoritesOnly`, `noveltyOnly`, `seasons`, `nutritionPerServing`. List preferences mean any of the explicitly selected alternatives; actual recipe-required equipment must all be declared available. Known mismatches block hard constraints; unknown metadata makes them unverified. Missing active/elapsed/lead data are never treated as zero. Trusted adapters can provide portion-specific `metadataFor(portions)`; they must not invent a constant time at unreviewed serving counts. Default adapter deliberately leaves unsupported time/technique/ambition/season metadata unknown. The six legacy bases also have unknown required-equipment metadata, so automated proposals using them remain unverified even without a user equipment filter.055 must explain this and use reviewed equipment facts before the private pilot, without assuming known values or activating held recipes.054 adds editorial season tags later, not raw ingredient-season data. Soft preferences are explained, never converted into a hidden weighted score or hard requirement. Novelty refers only to non-undone recorded household cooking; unresolved legacy history is unknown, not proof of novelty. A stock preference must actually consume compatible original stock after fixed reservations, not merely see an item before allocation.

Per-slot nutrient ranges apply to that meal/portion. Top-level ranges apply to total dinner nutrients divided by total selected servings. Partial known subtotals are available on runtime meal snapshots for display, but never satisfy a full nutrient constraint. Meat currently counts raw terrestrial-meat inputs in the accepted dinner set (beef; dairy is excluded); other/custom future recipes need reviewed classification in their trusted adapter, not an assumed zero.

Results separate feasible Pareto options, other feasible alternatives, unverified candidates, rejected combinations and explicit exclusions. `exhaustive` covers only the supplied finite set with chosen bounds/locks; `globalOptimalityClaim` is always false. Evaluated complete-score feasible options have a two-axis Pareto frontier (verified projected edible expiry, new cash); display tie-break is waste, then cash, then stable IDs. Unknown objective metrics remain separate; useful durable terminal stock is not waste. Cuisine groups/repeats and per-slot soft matches are reported separately for user choice. No ingredient-diversity reward or monetary time parameter.

## Stock, money and capacity

All stock/shopping/cost/nutrition originate from the same materialized input list. Quantities use validated six-decimal micro-units; no density, juice, edible fraction, drained yield or raw/cooked substitution is inferred. Fixed seven-day personal demands and weekly common reserves take priority, then dinner demands in dated order, then minimum/target replenishment. Expired, future-unavailable, frozen, unconfirmed, depleted or excluded lots cannot be silently consumed. Existing quality-check requirements after best-before remain. No automatic freezing/thawing or shelf-life extension.

Manual requests survive separately and are a remaining purchase floor, not another copy of overlapping dinner needs. Actual fulfilled baselines are respected. Unknown manual/depleted quantities or missing pack sizes leave full cash unknown; they never create a cheap/free incomplete basket. One currently selected compatible SKU per item, integer packs, date/member-aware price lookup. Declared manual prices are application facts, not independently vendor-verified offers. Illustrative legacy prices and fractional cents cannot certify a hard budget. Known cash, estimated reference cash and consumed stock value are separate; historical stock is not charged again as shopping cash.

The model proposes one aggregate purchase at week start. Source quote and optional explicit purchase facts determine storage, actual use-by and volume. Unknown storage or unknown volume under an active capacity limit remains unverified. Supplied volume facts require a source string; fixed packaging volume scales per pack. Independent simulation checks arrival and consumption peaks in chronological order, including registered future arrivals and shared/empty packaging. Projected expiry does not magically dispose of physical stock or free capacity. Later shopping trips, vessel/cooking-schedule capacity and multi-SKU/store optimization are outside this bounded model, not implicitly relaxed constraints.

Projected declared expiry is reported in each original unit, separately from retained terminal and frozen stock. A verified edible-gram objective requires explicit comparable food basis; unknown edible mass, volume/pieces, missing dates, frozen/unverified conditions or unconfirmed stock do not become zero edible waste. Waste is accumulated as safe integer micrograms and exposed as grams with up to six decimals in the validator, search and Pareto results (including0.5g or0.000001g); fractional grams are never rounded to zero or made unknown solely due to the fraction. Cash remains integer ore. The default runtime adapter does not promote unverified stock mass to edible grams; some ordinary results therefore have unknown ranking metrics. Such cases remain useful previews/feasible under other declared constraints, rather than a false optimum or full-coverage research gate. `certifiedFoodSafety` is always false; this is mathematical validation of registered facts and accepted procedures, not a laboratory or household safety certificate.

## Selection, common baskets and confirmation boundary

- `constructWeekPlan`: builds a proposal only. It does not authorize or certify it.
- `validateWeekPlan`: recomputes from current revision/context; altered ingredient snapshots, slots, quantities, units, prices/counts, locks and source metadata cannot inherit a prior proof.
- `suggestWeekSlot`: automatically includes every non-target locked slot even if omitted from `selected`, merges compatible selected choices and preserves original dates/portions. It recomputes those rows plus one candidate against aggregate fixed/manual/dinner needs, approval and distinct-base constraints. Both an empty-dinner baseline and a selected-dinner baseline use the same independent stock/shopping/capacity validator. Unknown or infeasible baselines give null baseline/marginal cash, never an invented zero. A candidate may have zero extra cost because a pack is already needed; dropping an ingredient can still cost more if another whole package becomes necessary. Current source snapshots are not mutated.
- `commonWeekBasket`: max required pack counts per item for2–10 individually checked alternatives, then independent full validation of every plan on that common basket. Its combined cost/capacity must still fit; individually affordable plans do not imply an affordable union. Reordered or variant-only versions of the same base set are not counted as distinct menus.
- `readyWeekSlots`: immediate current-revision revalidation before returning ingredients/IDs/servings/model dates for the existing atomic `plan-confirm` command. It writes nothing.055 must keep the validated preview, package facts and hard-constraint request together, revalidate after edits/remote revisions and explicitly confirm; this conversion alone is not UI/persistence, a hosted authorization boundary or a retained budget-proof schema. Existing reducer freshly materializes ingredient needs and preserves manual shopping/history; actual purchases/cooking remain separate atomic events.

## Actually tested

Four-slot2/3/4/2 oracle:11 portions, fixed100g rice once,60 synthetic DKK,500g meat; rejected700g meat and68DKK alternatives;100g projected expiry versus540g usable terminal stock. Purchase scheduling in the source oracle is abstract; tests explicitly use synthetic compatible chilled/usable lots and sufficient declared package dates, not a real frozen-chicken thawing assumption. All raw quantities remain pinned.

Pinned original family reference at `f4efccf44207ef443ce5b22a06d75bedb00b9c09`: source JSON Git blobs checked, original30 assertions executed, actual planner/independent validator compared to independent reference arithmetic for all216 combinations. Original36×6 previews stay held in production; synthetic fixture contexts alone exercise their quantities. Best(0g expiry,0new cash), fixed baseline590g/31synthetic price units,15g+20ml durable remainder kept separate.

Other cases: genuine tiny Pareto tradeoff, locked/away slots, independent servings, unknown/partial nutrients, time/equipment/technique constraints, unsafe values, exact package basis, stale revisions, source snapshot mutation, original-stock reservations, manual/depleted/target unknowns, no approval/held fallback, shared-basket budget and immutable inputs.40 synthetic candidates/4slots hit1000 evaluations/1032 nodes; measured runtime is printed in test output, not a general SLA or proof for the complete recipe space.

SQL integration uses real nine migrations/RPC with synthetic identities/current reducer: read-only generation, current-revision conversion, another member's view, actual cook/retry once, compensating undo and isolated restore. No hosted Auth/Edge/HTTPS, physical cooking, personal preference or private pilot is claimed. Existing browser/PWA regression verifies the same three destinations at390/1440 and offline import of the planner after pinned deployed d637 upgrade. No new planning wizard is claimed before055.Initial candidate suite:193 Node tests +3 Python tests,11 browser packs at390/1440 plus pinned-source PWA upgrade,45 isolated SQL checks (18 batch/planner +14 recipe +13 pricing). These counts are executed tests, not summed fixture combinations; exact remote CI remains pending.

Before task done: exact-SHA ChatGPT review and exact CI. Before actual/private release: integrated055/056/058 and M01 client/server compatibility, hosted, access, physical and owner gates remain. No new deployment approval follows from this candidate.


## PR38 review correction — 12 December 2026

Review7649101897 blockers are covered by eight integrated regression tests in `tests/week-planner-review.test.js`: exact fractional expiry including microgram ordering, implicit non-target locks in stock/budget/base checks, mixed explicit/provisional dates in both orders with away days, and the empty/depleted or infeasible cash baseline. Six targeted tests failed before the source correction. Final local correction evidence:201 Node tests +3 Python, all11 existing browser/PWA packs including pinned d637 upgrade,45 isolated SQL checks bound to fingerprint a4b21e72558c199bded9e17a96415a65e6768f3b91ce455a3195bf75ee2e3662, all generators/fingerprint/build/diff checks. Exact corrected CI and independent re-review remain required; no release or private-data approval.
