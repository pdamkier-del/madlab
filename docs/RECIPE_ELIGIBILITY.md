# MADLAB-045 — bounded base eligibility candidate

Re-review candidate, not deployment or blanket approval. The previous PR33 preview remains the research layer. An additional versioned `ordinary-base-v1` layer admits exactly three base IDs to manual household planning: `ml-beef-patties`, `ml-beef-chili`, `ml-ratatouille-beans`. Six existing dishes and their existing swaps remain unchanged. The other 31 new bases and all 34 new corpus alternatives remain held. First-wave count was explicitly optional; this bounded set exercises meat and plant-based ordinary cooking without silently resolving the citrus/juice/peel mass question in the other drafts. It does not imply taste testing or individual food safety certification.

## Review and ingredient integrity

Pinned ChatGPT whole-dish editorial review: `2aa5e6ee0e0e1785bb386892f57916eebc954ce2:research/RECIPE_BASE_ACTIVATION_REVIEW.json`, based on original PR33 `415a8ebd`. Runtime tests compare all selected source slots, IDs, forms, units and base quantities to that exact review. No quantities, ratios or units are rewritten. The three bases have no optional ingredient switch; alternatives remain research previews. Whole-dish revisions cover all listed ingredients and explicitly correct fixed two-patty wording and raw mince “warming” wording. Total oil is allocated between components, not added repeatedly. Water is process water, not stock or asserted yield. No invented active time, elapsed time, cost, edible fraction, allergen absence or nutritional total.

Official guidance reopened 11 December 2026:

- [Fødevarestyrelsen — heating food in private homes](https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/fem-raad-til-god-koekkenhygiejne/varm-mad-ordentligt-op): ordinary hot food heated throughout, minced beef thoroughly cooked; burger centre at least 75 °C. No sous vide/low-temperature procedure inferred. Chili instructions explicitly cook and break up the raw mince before tomato/vegetables, then heat the whole dish throughout.
- [Fødevarestyrelsen — washing produce](https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/fem-raad-til-god-koekkenhygiejne/skyl-frugt-og-groent): rinse before cutting, clean utensils and separation. No claim that washing sterilizes produce.

The recipe detail shows actual revised instructions, equipment and source links. Vegetable weights are raw stock withdrawals before trimming; canned beans are already cooked and weighed after draining. No dry-bean substitution, can-net/gross-to-drained fraction or raw citrus-to-juice conversion is offered. Actual withdrawal can be edited. New-base cook commands require explicit same-basis confirmation; this is a stock-withdrawal acknowledgement, never authority for a nutrition conversion. Package/label/cold-chain checks remain the user's actual product conditions. Existing leftover flow assigns no automatic shelf life or safety status.

## Shared runtime and history

Pure validated batch data is separated from price/UI adapters to avoid cyclic initialization. `dish()` is the common lookup for legacy and explicitly eligible bases. Manual selection, materialized aggregate shopping, confirmed purchase, cook, undo, backup and isolated restore use this same input snapshot. New bases use linear six-decimal source scaling; the six legacy dishes keep their original ceil rounding. No automatic 40-dish solver is introduced; legacy advanced automatic menus still use their original six until053.

New-base plan confirmation and cooking require declared household equipment: oven/pan/stove/thermometer or oven/pot/stove as specified. Basic equipment choices are exposed in existing settings; nothing is silently owned. Reading a recipe or previewing needs does not certify equipment. Removing equipment later blocks cooking. Existing plan refresh/history is not rewritten merely because equipment settings change.

New snapshots pin eligibility/corpus/review versions, steps, equipment and basis policy as well as inputs/need. Backup validation rejects altered procedure metadata. The first release is immutable; any later revision must retain old materializers/versioned evidence for completed history and existing plans. No future edit may overwrite this version in place.

## Nutrition integration

Accepted036 code is selectively integrated without overwriting045 controls. All source/fixture/blob/attribution checks remain. Versioned recipe presets explicitly declare only whole measured olive oil, pure culinary salt, and the ratatouille's pure dried thyme inputs in the reviewed forms. They are regenerated against each newly scaled exact materialized snapshot. Untrimmed produce, unreviewed mince composition, generic rice variants, beans and all other unresolved inputs stay unknown; full totals stay null and the UI labels the known part incomplete. No retention/yield/edible-fraction inference. Other recipes retain optional view-only selections until actual reviewed input declarations exist. These presets require independent re-review with this candidate; no full-coverage gate or hard nutrition certification.

## Importer and compatibility boundaries

The importer now requires all 40 exact ordered base/alternative identities and the exact pinned source dictionary and source-file manifest, not just fewer-than-40 structural validity or HTTPS-shaped URLs. Tests remove one template, alter an HTTPS source, alter a source blob and rename a variant; all reject. Existing independent graph/family validation and byte-for-byte compiler check remain. The fixed release membership is a code contract derived from the accepted pinned generated bundle, not an external mutable allowlist.

Pinned deployed `d637343a` storage decoder is actually executed in a temporary isolated module tree: legacy export remains readable, new-recipe state is rejected without changing the original export, and the current decoder preserves it. This proves a bounded decoder fail-closed case, **not** global write-version negotiation, actual hosted stale-tab behavior, downgrade safety or M01 private rollout. Keep compatible current clients/Edge together, preserve exports before downgrading, and finish M01's client/server compatibility gate before private data. No SQL/state-version migration is needed for this candidate; the new optional cook command field is used only for the new bases.

## Evidence scope

Runtime tests exercise reviewed source/scaling/held variants, equipment, basis acknowledgement, actual purchase, cook/replay/undo, snapshot history/backup, old decoder and default nutrient preset scaling. Browser tests at390/1440 exercise actual UI selection/purchase/cook/undo and partial nutrition, plus all existing packs and deployed-source PWA upgrade. Isolated SQL tests use real nine migrations/RPC with synthetic identities, current reducer, second-member replay and restore into a separate database. Reports bind the exact current source fingerprint. No real Auth, hosted HTTPS, physical cooking/tasting, private household data, new service, expense, main merge or deployment is claimed.
