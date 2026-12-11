# Everyday nutrition reference v1 — MADLAB-036

Candidate, not accepted or deployed. Built on accepted runtime/evidence 65802e1a, with current main metadata reconciled. PR33's held recipe batch is separate; its future materialized inputs can use this API after coordinated integration and review. No blanket recipe activation, production data, database changes or nutrition feasibility certification.

## Reproducible source and attribution

`node tools/build_nutrition_reference.mjs [--check]` reads the exact Git object `471986568532b073c32ee7d4d09ac7c54d93ac3c:research/NUTRITION_EVERYDAY_HANDOFF.json`, blob `04717232ee44c55e8c3277e32348905f7bd02e36`. It checks all nine referenced source-file blobs, all 628 unique IDs, five nutrient fields, source-qualified profiles and decision/basis/provenance fields before generating the frozen `src/nutrition-reference-data.js`. It performs no network request. CI uses full Git history and byte-checks generated output. The original workbook/PDF is not redistributed.

The immutable reference carries all source locators, raw evidence, qualifiers, decisions and attribution. Source reports: 75 direct-reference catalog IDs, 18 conditional-estimate IDs, 10 hold, 507 unknown, 18 nonfood. These are composition references, not 93 automatic stock mappings. Conditional profiles without an explicit implemented typed match remain unavailable. Six typed choices currently cover ordinary dry wheat pasta, drained canned chickpeas in water, olive oil, pure sodium chloride, and regular/reduced-fat canned coconut milk separately. Direct references still require explicit matching edible material; analysed-part conditions are shown. Remaining conditional choices stay unknown. No free-text condition parsing or averaging of alternate references.

- Langwagen, M., Jakobsen, J. & Poulsen, A. (2026), The Danish Food Composition Database, version 6.1, May 2026, National Food Institute, Technical University of Denmark. [Release/CC BY 4.0](https://doi.org/10.11583/DTU.32312844.v1). Original workbook SHA256 `aba52ade9dd75f085954ca5561f001efb58e4b37d412b135622fd34d77f45c09`.
- Livsmedelsverkets Livsmedelsdatabas version 2026-07-01. [Open data/CC BY 4.0](https://www.livsmedelsverket.se/en/about-us/open-data/food-composition-data/). Rounded public-display values, not unseen raw API precision.
- The Norwegian Food Composition Table 2026. The Norwegian Food Safety Authority. www.matvaretabellen.no. [Terms/release](https://mattilsynet.no/en/food-and-beverages/matvaretabellen/download-the-norwegian-food-composition-table), CC BY 4.0.

Madlab selects and adapts reference records and computes estimates; source ownership and source-reported/calculated/estimated/zero/trace distinctions remain. Per-source provenance is preserved, rather than treating shared upstream observations as independent measurements.

## Actual official-view spot checks, 11 December 2026

Operator retrieved all five official food pages and checked classification Food ID, per-100g energy and four macro/fibre values against the pinned handoff. No external API is called during meal selection. Pages inspected via web retrieval; not an original Norwegian workbook audit. Values below are source-display precision, not a new independent measurement. Five checks passed.

| Official food / ID | kcal | protein g | fat g | available carbohydrate g | fibre g |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Dry basmati / 05.305](https://www.matvaretabellen.no/en/rice-basmati-uncooked/) | 354 | 9.2 | 1.1 | 76.8 | 0.5 |
| [Dried thyme / 06.172](https://www.matvaretabellen.no/en/thyme-dried/) | 285 | 9.1 | 7.4 | 26.9 | 37 |
| [Canned coconut milk / 06.701](https://www.matvaretabellen.no/en/coconut-milk-canned/) | 209 | 2 | 21.3 | 1.5 | 2 |
| [Reduced-fat canned coconut milk / 06.780](https://www.matvaretabellen.no/en/coconut-milk-light-canned/) | 72 | 0.6 | 7.1 | 0.8 | 1 |
| [Tahini / 06.702](https://www.matvaretabellen.no/en/sesame-paste-tahini/) | 626 | 18.5 | 58.9 | 0.8 | 9 |

Pages also show edible-part basis and source codes; carbohydrate is separate from fibre. Checking tahini's reference does not enable its conditional runtime mapping. DTU and Swedish source-access limitations remain in the pinned handoff; these five checks meet the official-view sample requirement without pretending to re-open every upstream source.

## One input snapshot, honest missing values

`estimateReferenceNutrition(meal, declarations)` reads `meal.inputs`, the exact materialized slot/item/form/unit/basis/quantity list already used to produce stock/shopping needs. It never derives amounts from a second recipe or alters inputs. Each edible declaration is bound to the complete current input row and an exact source-qualified profile. Changed portions, choice or quantities invalidate the UI's view-only selections. No new household event/schema/version is introduced; legacy empty Frida 5.5 index and its old API remain compatible and unchanged.

For matching declared edible grams: quantity × per100g / 100, then divide by positive integer portions. For explicitly selected olive oil only, declared edible ml uses the reviewed FAO INFOODS v2 p11 reference density 0.918 g/ml; this is a reference estimate, not bottle measurement. Other volume, pieces, gross material, unknown edible fraction and inferred drained yield stay unknown. No generic mass conversion, oil retention, cooking yield or citrus/juice/peel equivalence. Drained grams are weighed already-drained material; never reduce twice. Source-reported zeros are not exact-absence claims.

Every nonzero unknown input makes the relevant complete total and portion result null. Known subtotals are returned separately, with missing slot IDs and per-ingredient/portion five-nutrient results; display labels an incomplete known part. Known zero quantity contributes zero. No estimate certifies a hard nutrition constraint. UI rounds only for presentation, whole kcal/grams, with details below the existing recipe view. Three primary tabs unchanged. Choosing a reference is an explicit declaration for this view, not a verified product fact, persisted household preference, nutrition-driven stock correction or automatic default. Unknown remains the initial state.

## Executed fixture port and regression scope

The exact research fixture source blob `af6a049e39c230bd931638d86fc36967b28c6f02` is retained under tests/fixtures. Seventeen of nineteen examples are ported to the actual runtime and check original expected kcal/missing counts and all available macro/fibre outputs. The old generic `conditionConfirmed` fixture flag is translated by the test adapter into specific typed formulation/processing facts; the runtime accepts no such generic boolean. The intentionally missing basil slot remains undeclared to preserve the older fixture's incomplete-coverage question, even though a later reference now exists.

The two positive synthetic measured-gross-fraction and piece-mass examples are deliberately not ported as accepted production conversions: the final handoff approves no generic gross/piece rule. Corresponding runtime tests require unknown instead. Other tests cover exact 628 membership, null mappings, stale declarations, wrong identity/form/unit/basis, wrong conditional facts, two distinct coconut variants, olive-only density, zero/nonfinite/invalid servings, same-input immutability and rounded/incomplete UI. The UI test exercises explicit pasta reference selection, no storage mutation, reset after portion change, 390/1440 layouts and three-tab navigation.

Independent review (037), exact CI and integrated recipe-batch consumer review remain gates. No hosted/physical/private-data test or deployment is claimed by these local tests. View-only input declarations currently do not persist or sync; a future reviewed recipe or explicit household reference workflow can supply the same typed API without changing inventory quantities.
