# MADLAB-031 — reviewed catalog, search and compatible backups

Implementation candidate stacked on pending MADLAB-024 security work and accepted main029/034. No031 hosted/backend deployment or private release is claimed. Keep the separately pinned024 frontend/backend available for independent review.

## Data contract

628 reviewed choices (610 food,18 nonfood) across18 pinned editorial category batches;21 held identities remain absent. Compiler reads exact clean99297b90 Git objects and verifies SHA256/size against the accepted029 manifest before parsing. It rejects changed schema, duplicates, unknown statuses/axes, identity/unit drift and missing reviews. Runtime generated file and release manifest are deterministic. Repeat:

```
node tools/build_catalog.mjs PINNED_RESEARCH_CHECKOUT --check
```

All22 legacy IDs/names/units/forms/recipe needs and original illustrative pack/price fields are retained. The explicit spidskommen override preserves existing stødt/fine-ground identity; source dry is treatment, not physical grain size. Whole cumin remains distinct. No automatic family, nutrition, seasonal, role, substitution, food-safety, availability or storage inheritance. New choices have null package/price/zone and unreviewed empty culinary roles/methods. Nonfood is excluded from nutrient matching even if supplied with synthetic g/form fields. Market markers are not actual local availability.

## User flow

Exactly Indkøb, Mit køkken, Ugeplan. Item pickers initially show legacy and a small set of custom/used choices; search/aliases and optional category filter reveal more, never a650-row wall. Danish normalization handles æ/ø/å and accent marks; ambiguous aliases yield multiple choices. Daikon/Batat/Katsuobushi alias fixtures pass. Existing stock search also uses aliases. Custom items remain private/local or household-scoped through existing authenticated commands; no names are sent to a new service.

Catalog selection does not create stock, replenishment or consumption. New actual purchases require an explicit storage selection; bulk confirmation cannot silently assign cupboard storage. Checkoff is still not a purchase, partial quantities/retries remain atomic. Existing recipes/lots/events/history remain stable. New ingredient choices alone do not enable new recipe graphs, nutrient values or unsafe processes.

## Migration and backup

Existing v1/v2 snapshots still load. Newly exported application backups annotate catalogRelease; unsupported future release metadata rejects before persistence, while untagged old files remain valid. This is export metadata, not a fabricated original event source. Existing private custom IDs that collide with newly introduced catalog IDs keep their own name/unit and shadow catalog metadata; no automatic renaming, conversion or matching. Old references retain their IDs. No automatic replenishment of inactive catalog choices.

Migration20261210130000 adds catalog contract metadata to owner-only private database exports, retaining membership/owner checks, locks, rate guard, exact state and compact receipt identities. Restore rejects unknown release tags and continues requiring the exact source schema on a separate empty target with a newly verified owner. Old database backups restore to their exact schema first, then migrate; no in-place production restore. No auth session/invitation is restored. This migration has only been exercised locally and is not applied to the hosted024 environment.

## Actual evidence

62 Node tests and3 Python source-ingestion tests pass. Reproducible compiler check passes. Full existing M01/shopping/inventory/security browser suites pass at390/1440px; PWA offline/update/private-cache-exclusion suite passes. New catalog browser flow passes at both widths including aliases, limited options, own/category filtering, refusal of implicit storage, partial purchase, versioned backup and offline reload/search. Layout inspected from actual mobile/desktop screenshots.

Eight additional checks pass in two isolated PostgreSQL/PGlite0.6.3 databases: new-item demand/read/purchase/provenance, latest-state idempotent retry, foreign revision denial, tagged backup and exact isolated restore/replay. This uses SQL auth.uid/users fixtures and real SQL functions/reducer contracts, not actual Supabase Auth/Edge or cross-device deployment for031. Backend quota/replay tests also pass with all8 local migrations. See tests/backend/catalog-sql-report.json.

## Remaining gate

Fresh remoteCI and independent024 review/integration precede any shared031 release. Then deploy031 schema/function/frontend together with matching fingerprint, repeat real HTTPS two-session and recovery checks, and retain later035/036/037 nutrition/data-quality gates. No overwrite of024's currently pinned synthetic review environment. No private data, account, paid service or actual price/nutrient import. Source reservations/044 owner pause remain unchanged.


Security stack reconciliation: R03a/R03b and projected-cap fixes from024@f2a6193f are included locally, preserving catalogue/recurring semantics. No hosted evidence for this combined source;024 review environment remains pinned to its runtime. Nine migrations now include catalogue backup tagging and projected receipt quota; coordinated deployment and actual HTTPS/recovery still gated.

Reconciled local validation:67 Node+3 Python, complete M01/shopping/inventory/security/catalog mobile+desktop and PWA pass;8 isolated catalogue recovery checks plus projected-cap SQL fixtures across9 migrations pass. Compiler regeneration was not rerun: the earlier pinned research checkout is unavailable locally (git spawn cwd ENOENT); generated catalogue inputs/data/compiler are unchanged and structural unit checks pass. No fresh reproducibility or hosted031 claim. Exact remote CI is recorded separately.


## Completed synthetic shared rehearsal

Frontendd9ce5a439e409d17071a028ca3ec727ccf3c754e at the existing isolated Render origin, backend17/fingerprintsha256:31f4af15dac6063d73504d0c8ea77de9eb6d017dfb4d37fe819dbbb2eba7af08 and9 migrations.78 actual HTTPS checks with3 independent synthetic sessions pass, including new catalogue demand/nonfood/partial purchase/replay/household isolation/owner export and authenticated desktop alias-search -> phone purchase -> shared40actual/60remaining. Full R01/R02/R03a/b/R04/shared M01 regressions retained.20 recovery checks pass from that exact actual source to isolated PostgreSQL/PGlite, including new-item lots and catalogue tag; not Supabase Auth service restore/PITR/SLA. Reports:catalog-https-report.json andcatalog-recovery-report.json. No private data.

First HTTPS attempt correctly failed on the test fixture cleanup envelope:confirmation instead ofconfirmName. All new catalogue API checks had passed, but the incomplete run was not recorded as success. The fixture field was corrected and the complete78-check run passed. This changed only test code, not the deployed runtime. Previous9December/024 evidence remains dated, not substituted for this run.

Existing Render branch was switched via the authenticated Dashboard after owner login; autoDeploy remains off, no new service/payment/upgrade. Source67Node+3Python and exactCI48650159497 passed; final evidence/integration CI is recorded inSTATUS. Private auth/cache/logout/headers/origin/physical/onboarding/recovery/long-term gates remain. Generator source/compiler unchanged; no fresh compiler reproduction claimed because its old pinned source checkout was absent locally.
