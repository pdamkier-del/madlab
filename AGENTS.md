# AGENTS.md

Read MASTERPLAN.md before any implementation. It is the product contract. Work autonomously through phases with a usable vertical slice first. Do not silently drop requirements. Maintain STATUS.md with completed work, test evidence, open limitations and next steps; maintain a decision log for material architectural choices.

## Design
Danish, welcoming, cookbook-like, mobile-first. Primary navigation: I dag, Madplan, Mit køkken, Opskrifter & køkkener, Indkøb. Secondary sections include Gastro Lab, Økonomi, Model Lab, Husstand. Use warm neutrals, sage and terracotta, generous whitespace, natural food imagery where licensed, human text and accessible controls. No robot-style interface, math wall, unnecessary cards or fake buttons. Keep advanced metrics behind details. Demonstrate layout in a real browser at phone and desktop sizes and check actual workflows.

## Correctness
Separate pure domain, data, persistence, UI and optimizer. Use explicit units, stable IDs, lot/event ledger, reservations for staple demand, use-before constraints and capacity at every event. Validate every generated plan independently; label approximations and infeasibility. Time is scheduling/info only, never monetized or included in scoring. Distinguish cash, consumed value and waste; never count waste twice. Distinct recipes rather than reordered lists. Actual stock changes only on confirmation. Preserve storage with migrations, backup/import/export and tests. No personal data in public repo, no credentials client-side. No fabricated current prices or nutrition; clear provenance and missing data. No unlicensed copyrighted cookbook content.

## Safety
Use documented official food safety procedures for vacuum, fermentation, sous vide, storage and flame. Educational physics must never be treated as a safety model. pH alone is insufficient. Unsupported equipment/unsafe or unvalidated processes cannot become actionable suggestions. Clearly distinguish illustrative vs measured data. Do not fabricate sources.

## Work
Start with architecture, schemas, fixtures and tests; then implement end-to-end catalog → stock → recipes → plan → shopping → actual cooking. Use deterministic tests and small commits. Validate package sizing, stock conservation, capacity, reserved demand, expiry, substitutions, nutrition, common basket, locks, backup/migration and mobile flows. Compare optimizer with brute force on tiny instances. Set up CI and GitHub Pages; verify live deployment before claiming it. Document blockers. Keep public defaults synthetic or generic. User will enter recurring staples, preferences and capacity later. Existing standalone HTML prototype is optional migration reference; do not block development on obtaining it. 

## Required shared household release
Read docs/SHARED_HOUSEHOLD.md as a binding product addendum; it supersedes earlier optional/later sync wording in MASTERPLAN.md. Prioritize installable PWA, quick stock statuses, shared shopping list and genuine authenticated household sync. Keep local mode clearly labelled until backend configuration; do not claim cross-device sync until verified in two independent sessions. Read research/SOURCES.md for the scientific source registry.
