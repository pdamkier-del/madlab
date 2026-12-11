# Review correction · 2026-12-11

ChatGPT review7617012117 requires changes and holds publication; it is not acceptance.
Quick status now uses the SAME matching lot for simultaneous season/zone/query/status
predicates. An explicit stock status cannot bypass a frozen or mixed-lot mismatch.
Status-only items have unknown actual form/storage, never inherit documented seasonal
potential, and are excluded by a selected storage zone. Their unknown form is visible.
New browser regressions assert both quick rows and actual lot rows for explicit status,
frozen-only, mixed fresh/frozen, joint zones, status-only and unchanged stored JSON.
The regression fails on9dc639ab before the fix and passes after it at390/1440.

Publication remains BLOCKED: all44 profiles cite Tænk and29 use Grøntsager.dk; no
compatible redistribution basis is established. Generic-to-specific bindings such
as Hokkaido remain unaccepted group estimates, not variant evidence. No legal
infringement finding or rights acceptance is claimed. Keep draft/no deployment until
permission/compatible sources or an independently accepted original dataset exists;
alternatively use link-only public runtime.037 remains a separate data-quality gate.

Actual local pinned-source a91617ee -> candidate PWA upgrade, failed-install recovery,
two-tab unsaved-form preservation and new seasonal modules offline pass. This uses a
local synthetic HTTP harness with exact old Git bytes, NOT a new actual HTTPS release.
The candidate source fingerprint is39ab5cf0; hosted frontend/backend18/301a0927 stays
unchanged. Coordinated actual frontend/backend fingerprint validation is still required
if this candidate is ever approved for deployment.

---

# MADLAB-033 · season calendar candidate

## Behavior

Secondary, collapsed calendar within Mit køkken. Exactly Indkøb / Mit køkken /
Ugeplan remain primary navigation. I dag uses Europe/Copenhagen. Previous/next
month crosses years explicitly. The selected month also controls an independent
kitchen filter: all goods, documented potential, or unknown/other form. Existing
query, zone and stock-status filters still apply. A filter never excludes a good
from planning, records consumption, changes stock or writes household data.

Fresh harvest, storage availability, greenhouse harvest and unclassified season
remain separate facets. Missing months remain unknown, never false or a claim
of unavailability. Generic fresh harvest does not imply outdoor cultivation.
Calendar context is not actual origin, price, freshness, climate or safety data.
No origin field exists in the current lot contract; this implementation says
origin is unregistered rather than reinterpreting a provenance/source string.

## Provenance and review gate

Source: research/SEASON_REVIEW.json at pinned research commit
99297b90d4fa4799e96403337a686b5dea296c1d, blob
422c1660d22a8410b0ed4e315fec84d4c6f0e4cb. Original evidence, locators, license
limitations and editorial status are retained. The source is not an openly
licensed complete seasonal dataset. No source calendar/table, image or protected
instructions were imported. This is a bounded editorial review candidate.

**Do not merge or deploy before independent ChatGPT publication/data review.**
Review must assess source rights/scope, group estimates, cultivation distinctions
and explicit form bindings. Codex technical tests are not scientific acceptance.
The current public household test runtime remains unchanged.

## Reproducibility and boundaries

`node tools/build_seasons.mjs PINNED_CHECKOUT [--check]` requires the exact clean
source checkout, checks the Git blob and writes a source hash plus 49 explicit
ID/family/form/treatment bindings for 44 groups. Fresh herbs retain their explicit
fresh_unspecified treatment; no unsupported raw assumption is added. A changed
family/form/treatment, new family member, custom shadow, frozen/thawed/cooked lot,
processed or nonfood item cannot inherit a fresh profile automatically.

Generated outputs: src/season-data.js and research/releases/season-candidate.manifest.json.
The compiler also validates all months, independent true/null facets and sources.
Existing catalog regeneration from the pinned checkout passes unchanged (628
choices, 18 batches, 21 held). Calendar navigation/filter state is view-only.
No migration, RPC, event, receipt, stock, price, nutrition or optimizer change.
The source fingerprint changes because the existing fingerprint covers all src
modules; this does not assert an applied backend deployment.

## Actual local verification · 2026-12-11

- 86 Node tests and 3 Python tests pass; 5 Node tests cover the new contract.
- Compiler generation and --check pass; existing catalog --check passes.
- Phone 390 and desktop 1440: calendar, Dec→Jan→Dec, I dag, seasonal plus zone
  filters, raw/frozen/unknown lots, unchanged persisted JSON and offline reload pass.
- Existing M01, shopping, inventory, security, catalog, recurring and PWA browser
  suites pass, including their mobile/desktop flows where defined.
- Backend fingerprint --check and static build pass. No new SQL is required;
  actual hosted HTTPS, provider Auth recovery and physical phones are not retested
  for this undeployed candidate.
- One stronger browser fixture initially omitted required empty acquired/useBy
  fields and correctly failed to load. Fixture now validates with parseBackup
  before storage; the complete stronger mobile/desktop run passes. No storage
  validation was weakened to accept it.

Rollback: decline this candidate; no deployed settings/data changed. If later
accepted, revert its commit and rebuild the versioned service-worker shell.
