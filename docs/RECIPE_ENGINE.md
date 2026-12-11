# Review corrections · 2026-12-11

Review7620041833 was reproduced by four initially failing targeted regressions.
The graph contract now uses a deterministic topological order: choose the smallest
ready component ID in JavaScript code-unit order (ASCII IDs), independently of source
array order or OS locale. The generator uses indegrees/adjacency; the independent
validator checks source validity and reconstructs the canonical order with its own
ready-set algorithm. Per-component step ordering and dependency precedence remain
mandatory. All six permutations of the review example produce the same candidate;
invalid order, cycle and missing references reject.

The validator has independent source/options/schema checks: explicit null/undefined
is not an omitted choice; unknown option keys, duplicate disabled slots, malformed
food/role/slot declarations, nonfinite/oversized/overprecision quantities, excess
slots and aggregate overflow reject. Neither module calls the other's validation.
Both require quantities representable at the six-decimal quantum and cap individual
and aggregate ingredient amounts at1e9 catalog units. A positive selected ingredient
that would round to zero under portion scaling rejects instead of disappearing.
This also applies to cuisine previews. No automatic rounding-up, invented conversion,
new actionable permission or rewriting of stored meal history is introduced.

Classification vocabulary: `known` means an existing reproducible Madlab baseline,
not canonical national cuisine or cultural authenticity; `adapted` means a directed
variation retaining base identity; `experimental` means a new editorial draft.
All research variants remain preview-only, non-actionable and uncertified. Existing
versioned snapshots and actual cooking quantities retain the earlier contract.

---

# MADLAB-042 · recipe engine candidate

## Existing household behavior

`dish()` now produces one explicit, versioned list of ingredient inputs. Each row
has a stable slot/component ID, ingredient variant, form, unit, declared catalog
basis and quantity. `need` is derived from these rows and continues to feed stock,
shopping, price and the existing nutrition display. No second nutrition ingredient
list or numeric mapping is introduced. All six existing recipes, their two existing
directed swaps and legacy rounding are preserved at 1–20 portions. Prices, nutrition,
edible mass, density and yield are never inferred from an ingredient family.

New snapshots have `sourceVersion=legacy-recipes-v1`, `materializationVersion=1`,
base identity, classification and inputs. Import validates these together against
the supported recipe version, including history snapshots; stale or forged derived
metadata rejects without overwriting the original. Old snapshots without these
fields remain recoverable. Future changes to these six baseline recipes require an
explicit version adapter/migration; changing the current recipe in place would make
old versioned snapshots fail validation. Actual cooking still uses confirmed event
quantities (`actual`), which may differ from the planned materialized inputs.

Three primary tabs and the existing cookbook flows are unchanged. No new recipe,
research variation, screen, preference or automatic stock action is activated.

## Component graph and independent validation

`materializeRecipe()` processes the R04 component contract: directed alternatives,
unchanged components, dependency ordering, declared forms/units/basis, quantity
intervals, optional omission, per-slot scaling, equipment, component output and
steps. Process water remains separate from ingredient demand. Unknown component
yield remains unknown; batch production is outside this immediate-serving slice.

Research graphs are always `preview-only`, non-actionable and uncertified. Draft
steps are retained as research metadata, not executable cooking instructions.
Equipment can be satisfied or blocked; review, allergens and safety remain
unverified, stock is not checked and unknown yield is explicit. Choosing equipment
cannot upgrade an editorial proposal to a safe recipe. Culinary balance, modified
optional instructions, allergens, food preparation and actual lot eligibility need
their concrete downstream reviews; independent structural checks are not a tasting
test or a complete shopping/stock feasibility certificate.

`recipe-validator.js` independently reconstructs the expected selected graph and
ingredient totals. It does not call the generator or materializer. It checks ratio
direction, IDs/versions, component/ingredient roles, exact quantities/basis, steps,
labels, equipment, process water, yield and unresolved review/safety gates.

## Lazy family and cuisine previews

Lazy bounded generators enumerate directed recipe alternatives and narrow family
members matching explicit role, form, unit and method. Broad adaptation/function
groups do not become automatic substitutions. No transitive family equivalence,
ingredient nationality filter, numeric taste score or sensory guarantee is added.

The cuisine registry preserves existing base IDs, fixed ingredient slots and sauce
anchors. Candidates are retrieved from overlapping narrow families within the
explicit context choices. Shared jasmine rice is possible in Korean-inspired and
Thai-inspired dishes while gochujang and curry-paste anchors remain separate.
Missing anchors reject before any Cartesian search. Variations never count as
different base dishes. No full-catalog profiling requirement is introduced.

## Pinned research fixtures and source conflict

The ten R04 cases are pinned to commit99297b9; profiles/families/cuisine contexts
to6e328c8. `tools/build_recipe_fixtures.mjs [--check]` reads exact Git objects and
records input blobs/SHA256s. Generated fixtures live under tests only and are
excluded from the public static build. Their editorial status is preserved.

The R04/registry sources contain the already-known `spidskommen` dry-versus-ground
conflict. The explicit test adapter retains `sourceForm=tør` and uses the existing
catalog's `stødt` identity, with every override recorded in the source manifest.
It does not reclassify the legacy item as whole seed or change quantity/nutrition.
The first strict test run rejected those inconsistent source slots; no form check
was relaxed. These fixtures are not newly approved production recipes.

## Actual verification and remaining release gates

- 109 Node tests pass, including 28 new engine tests: ten positive and ten negative
  reviewed R04 cases; required/optional slots, intervals, graph cycles/references,
  directional ratios, declared units/basis, legacy rounding, tampered backups,
  unresolved equipment/safety gates and bounded lazy generation.
- Source fixtures exercise 103 profiles, 43 families, 36+6 family combinations and
  46 cuisine previews over 12 existing base identities. These are structural checks,
  not 46 approved recipes or measured sensory observations.
- Three Python tests pass. Existing M01, shopping, inventory, security, catalog,
  recurring and PWA browser suites pass, including phone390/desktop1440 as defined.
  M01 additionally checks versioned inputs and independent2/3/4/2 servings.
- A local exact deployed a916 Git-source → candidate PWA upgrade passes, including
  failed-install recovery, a second tab's unsaved form and new modules offline.
  This is a local HTTP harness, not a new actual HTTPS release or physical phone.
- Twelve isolated PostgreSQL/PGlite checks pass with nine migrations, two household
  identities, replay, actual cooking, undo, backup and isolated restore. A500g
  illustrative package supplies300g planned passata and leaves200g usable stock;
  surplus is not silently discarded or labeled waste. The report binds the tested
  source fingerprint and explicitly excludes hosted Auth/Edge/PITR claims.
- Early SQL harness runs incorrectly assumed an exact300g purchase instead of the
  existing500g package, omitted required `leftover:null`, then used the wrong export
  path. Those fixture errors were corrected; the complete12-check run passes.

No hosted frontend/backend change, schema migration, private data, expense or
scientific/production promotion was performed. Independent ChatGPT review is
required.045 integrates the reviewed recipe batch and actionable variant rules;
036 requires accepted035 nutrient/basis mappings, and053 performs full household
planning with stock, recurring demand, time/capacity and waste-first feasibility.
Do not mark042 done or deploy this candidate on structural tests alone.

Rollback before release: decline the candidate. A later release must coordinate
frontend/backend fingerprints and preserve/export existing versioned state before
any downgrade; do not strip snapshot metadata or silently rewrite history.
