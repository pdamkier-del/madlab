# 2026-12-11 - First40 recipe integration remains held pending batch review

Compile pinned original editorial data through explicit adapters; validate all80
component graphs before emitting runtime data. Preserve quantities/unknown yield,
source forms and all review holds. Merge library identities with the existing six,
allow favorite/detail/filter/variant previews, but reject held drafts in plan/cook.
Do not turn structural validation or flavor similarity into safety/activation.
Use existing primary navigation and command/backup flow. Details: docs/RECIPE_BATCH.md.

---

# 2026-12-11 · Deterministic component ordering and independent guards

Use the smallest ready component ID in code-unit order to break topological ties.
Keep generator indegree traversal and validator source/ready-set reconstruction
independent. Explicit null/undefined choices reject; enforce the same finite1e9,
six-decimal quantity contract independently and never silently lose a positive
selected input below the quantum. Known means reproducible baseline, not cultural
authenticity. This is a technical review correction; no production promotion or
history rewrite. See docs/RECIPE_ENGINE.md and review7620041833.

---

# 2026-12-11 · Versioned recipe inputs and isolated research previews

Keep one declared ingredient input list for existing recipe demand; preserve six baseline recipes and legacy rounding. Validate versioned snapshot metadata without rewriting old history; future baseline changes need an explicit version adapter. Actual confirmed use stays in event actual quantities. Component/family/cuisine research is test-only and non-actionable until independent review; structural validation does not establish safety, edible basis, taste, nutrition or full stock feasibility. No new UI tabs, runtime recipe batch, numeric nutrient mappings or hidden family equivalence. Retain the ground cumin identity with explicit pinned-source fixture overrides. Details, rollback and tests: docs/RECIPE_ENGINE.md.

---

# 2026-12-11 · Explicit manual package basis and immutable price observations

Keep product/package identity separate from ingredient variant identity. Use an
optional versioned price book, integer DKK cents, explicit net/drained/unknown basis
and append-only observations linked to event snapshots. No inferred density, edible
fraction or nutrition. Selected unknown/expired prices suppress silent illustrative
fallback; clearing selection is explicit. Price edits reprice plans, never actual
stock or historical purchases. Preserve old backups without inventing observations.
Keep current state/receipt quotas plus100-product/1000-observation limits and no
silent cleanup. No live providers, new service, expense or private-data rollout.
Details and release/rollback gates: docs/MANUAL_PRICES.md.

---

# Arkitekturbeslutninger

## 012 · Lagerhændelser med mikroenheder og eksplicit peak-plads

2026-12-09 · MADLAB-051 efter accepteret050@d8d6b08a. Fysiske mængder bruger hele milliontedele af katalogets enhed; ingen implicit basis-/enhedskonvertering. Private commands og rene simuleringer bruger samme metadata-/kapacitetskerne. Persistent delt beholder tælles én gang også tom; events gemmer før/efter-plads, og transient kendt overskridelse kan ikke gemmes som et gennemførligt forløb. Ukendt volumen/profil er ikke godkendelse. Best-before og use-by adskilles; åbning/transition/datomærke fjernet giver uafklaret allokering, ingen ny sikker holdbarhed. Kun en betroet kodeleveret procedure må godkende i simulatoren; ingen virkelig procedure eller offentlig assessment-API er indført. Metadata bevares som valgfrie v2-felter uden SQL-ændring.051 viderefører atomisk cook/undo, receipt/revocation og planlåse;052 har daglige individuelle reservationer. Se docs/INVENTORY_EVENTS.md.

## 011 · Ejerbeskyttet krypteret backup og isoleret operator-restore

2026-12-09 · MADLAB-019. Servereksport under shared husstandslås omfatter schema/state/receipts/medlemsbindinger uden Auth-secrets, emails eller invitationer. Browser krypterer med AES-256-GCM og PBKDF2-SHA256600.000; ingen gemt nøgle. Sletning kræver ejerrolle, præcist navn og brugerbekræftelse. Operatorrestore er kun til en tom isoleret SQL-database med præcis migrationsversion og ny verificeret ejer; én transaktion, ingen genåbning af gamle sessions/invites eller øvrige medlemskaber. PGlite0.6.3 er en separat PostgreSQL-testinstans, ikke frontendafhængighed; Auth-harness erstatter ikke Supabase Auth-restore. Ingen produktions-RPO/RTO eller automatisk retention påstås. Se [procedure, evidens og begrænsninger](docs/PRIVATE_RECOVERY.md).

## 010 · Eksplicit cloudmode og durable command-outbox

2026-12-09 · MADLAB-018. Lokale data uploades aldrig af login. Fælles syntetisk mode er et særskilt valg, og eksisterende lokal storage bevares. Alle delte mutationer er afgrænsede serverberegnede commands; ingen generisk snapshot-write. IndexedDB-record pr. verificeret identitet/projekt/husstand gemmes før request under Web Locks. Mistede svar genoptages med samme ID. Revisionskonflikter bevarer køen; ingen automatisk rebase/last-write-wins. Bruger kan eksportere og udtrykkeligt kassere afventende handlinger. Polling bevarer usendte formularer; eget commit kan ikke gentegne formularen midt i gemning. Revokeret adgang skjuler fælles state. Genindlæsning starter lokalt og kræver nyt login/modevalg. Se [synkronisering, test og grænser](docs/HOUSEHOLD_SYNC.md).019/023/020 og fysisk ejeraccept er særskilte gates.

## 006 · Privat fælles backend (forslag, afventer ejerbeslutning)

[Backendvalg og trusselsmodel](docs/BACKEND_THREAT_MODEL.md) sammenligner Supabase
og Firebase. Anbefalingen er Supabase Auth/Postgres med RLS-læsninger og atomiske,
husstandsautoriserede command-RPC'er; egen outbox og eksplicit revisionskonflikt.
MADLAB-013 skal godkende provider, adgang, region og samlet omkostningsloft før
ressourcer oprettes. Lokal fallback bevares. Ingen cloudressource eller live-data
er aktiveret ved denne dokumentbeslutning. Se dokumentets release- og restoregates.

## 001 · Statisk kogebog og private lokale data

Vanilla ES-moduler med relative stier kører både fra roden og under en GitHub Pages-projektsti. Domænefunktioner er uafhængige af DOM og storage. Ingen eksterne runtime-afhængigheder. Lokal dataindlæsning og backup validerer version og kernedata. Import gendanner lager, indstillinger og historik og nulstiller arbejdsmadplanen. Der var ingen tidligere prototype at migrere.

## 002 · Råvarer, lager og hændelser

Katalogposter har stabile id'er, én eksplicit enhed og valgfri illustrativ pakning. Lagerpartier har eget id, råvare, mængde, lokation, anskaffelsesdato, oplyst sidste anvendelsesdato og valgfri enhedspris og volumen. Lager og hændelseslog gemmes sammen. Ændringer ved køb, tilberedning, rettelse, flytning og kassation logges efter handlingen. Varer fra kurven får ingen estimeret holdbarhed. Ukendte volumener markeres ved begrænset kapacitet.

## 003 · Kulinariske erstatninger

Opskrifter skaleres fra to portioner. Udskiftninger er retningsbestemte, bundet til opskriften og ændrer mængde, navn og relevante trin. Varianter dannes ved forespørgsel. Hver version af en ret deler id med udgangspunktet, så en udskiftning alene ikke tæller som en ny middag i diversitetsberegningen.

## 004 · Plan og fælles indkøbskurv

Kandidater er kombinationer af forskellige retter og kendte varianter. Planlæggeren tildeler ledige datoer i katalogrækkefølge og bevarer låste datoer. Pakker rundes op efter et konservativt lagerestimat på den seneste brugsdag. En separat simulator genberegner reservation, kapacitet ved køb og FEFO-forbrug pr. maddag. Faste varer reserveres som én ugentlig mængde ved periodens afslutning.

For to forskellige kandidatmenuer bygges en fælles kurv med maksimum af hver vares pakkebehov. Vi viser den billigste gennemførlige kurv blandt de undersøgte par. Datoordninger og øvrige pakkevalg udforskes kun begrænset, så søgningen kan overse løsninger. Tid indgår kun i opskriftens oplysninger.

Cash er hele pakkekøbet. Råvareforbrug beregnes ud fra de forbrugte mængder med kendt pris. Lagerrester er beholdning. Resterende partier med en udløbsdato i perioden er en risikoindikator. De lægges aldrig oven i cash som en ekstra udgift.

## 005 · Proveniens og afgrænsede forskningsdata

Teknik, forskningsregel og kilde har hver sit id. En regel angiver art, evidensniveau, anvendelsesområde og begrænsninger. Kulinariske hypoteser får redaktionel begrundelse, og kildeopslag viser registreret adgangsniveau. Opskriftsmotoren kræver en eksplicit opskriftsregel og kompatibel råvareform. Forskning kan åbne en idé, mens Madlabs gennemgang er nødvendig før automatisk brug. Se [indlæsning af forskningsdata](research/INGESTION.md).

## 007 · Lokal kontrakt v2 og tre-siders hverdagscyklus

2026-12-09 · MADLAB-014/016. Erstatter nulstilling af arbejdsplanen ved import i001.

`household.js` er en ren command/migrationsmodel. Hver plan og måltidsinstans har stabilt ID; portionsantal gemmes individuelt. Kun bekræftet plan materialiserer ét samlet indkøbsbehov inklusive faste varer. Uden maddato tælles konservativt kun lager, som kan bruges gennem syv dage. Manuel restmængde/noter bevares, og lager tæller én gang. Den tidligere menu-/fælleskurvberegning er en sekundær visning.

Command-kontrakten er `{id, kind, date, expectedRevision, payload}`. En receipt gemmer en kanonisk indholdsfingerprint; samme ID/indhold returnerer eksisterende resultat, andet indhold afvises. Nye command-events har schemaVersion1 og revision. Køb og faktisk tilberedning ændrer ét samlet valideret snapshot. Tilberedning gemmer faktiske mængder, FEFO-allokering, før/efter-partier og færdigmarkering/historik atomisk. Skip forbruger intet. Undo er en modpostering og afvises ved ændrede berørte partier, brugte/ændrede rester eller en erstattet plan. Rester kræver eksplicit lagerafstemning, før de kan bruges; ingen holdbarhed tildeles.

`storage.js` bruger Web Locks til revisionskontrol og én localStorage-skrivning under samme lås på denne origin. Samtidige faner får en synlig konflikt; en usendt formular bevares. Uden Web Locks afvises skrivning frem for en usikker fallback. Dette er **ikke** fælles cloudlagring eller to-enhedssync;017 skal implementere autorisation, serverlås, private receipts og revocation før tilbagelevering af retry-resultat. Hele snapshot valideres før lagring. v1 migreres tilv2 med eksisterende plan, cooked-markører, hændelser og historik bevaret. Import er eksplicit erstatning; ugyldige eksisterende data kan først eksporteres og derefter erstattes med en gyldig backup. Gamle tilberedninger får ikke opdigtede undo-allokeringer.

Rollback: eksportér først v2. En ældre frontend må ikke skrive i v2-lageret; v1-læseren afviser det. Gendan den eksporterede oprindelige v1-backup ved behov for egentlig nedgradering. Versionscache for publicerede assets ændres fortsat med release-SHA; private data caches ikke af service worker.


## 008 · Supabase Frankfurt – syntetisk0kr-test godkendt og oprettet

2026-12-09. Ejer har valgt Supabase,0DKK loft, præcis eu-central-1 og kun syntetiske data. Supabase CLIv3.5.0 oprettede et separat Frankfurt-testprojekt; Management API bekræftede ACTIVE_HEALTHY og organisationens free-plan. London-testen er bevaret. Provider/adgang er godkendt til test, ikke privat produktionsdrift.013 kan afsluttes i dette scope;017 kræver fortsat accepteret016. Se [opsætning og grænser](docs/SUPABASE_TEST_SETUP.md). Ingen kontoid, projektref, adgangstoken, databasekodeord eller privilegeret nøgle i repo. Lokale credentials er Windows-DPAPI-krypterede uden for Git-checkouts. Ingen betalt tjeneste eller private husstandsdata godkendt.

## 009 · Verificeret Edge-identitet og privat atomisk commandgrænse

2026-12-09 · MADLAB-017. Browseren kan ikke skrive snapshots eller kalde den privilegerede commit-RPC. Edge verificerer identitet hos Auth, anvender den rene reducer på autoriseret serverstate og sender kun sit eget validerede resultat til databasen. Medlemskontrol, receipt-return og revision er under samme husstandslås som revocation. Nye events får server actor/tid. Invitationer er email-bundne, tidsbegrænsede og engangsbrug også efter sletning/genoprettelse af Auth-identitet. Private tabeller har RLS og ingen browsergrants. Kun den godkendte syntetiske Frankfurt-test er aktiveret. Password-testlogin og session kun i hukommelsen er afgrænset; ingen produktion/PKCE eller fuld synkronisering påstås. Se [dataflow, test og rollback](docs/PRIVATE_BACKEND.md).018 forbinder appens øvrige mutationshandlinger og outbox; eksisterende lokale data må ikke automatisk uploades.


## 2026-12-10 · 024 sikkerhed og031 katalog

024: særskilt Render-origin valgt med ejerens godkendelse af eksisterende workspace/gratisstaticsite/kun syntetiske data og bekræftet fravær af betalingsmetode. AutoDeployoff. GitHub Pages-projektsti giver ikke privat browserisolation. Kompakte receipts bevarer request/ID/revision/proveniens; replay autoriseres under lock og returnerer aktuel state plusoriginalrevision. Ingen automatiskhistoriksletning. Konservative kvoter/rates ogrevisionsprobe begrænser syntetiskpilot; lokal10kvækst viser fortsat ledger-skalering. Ubegrænset/privatdrift samtresponseheaders/owner-/reviewgates erikkeaccepteret. Detaljer: docs/M01_024_REMEDIATION.md.

031: selvstændigt versionslåst redaktionelt katalogoverlay med18batches,628valg og21hold, ingen blind candidateimport eller arvet næring/price/safety/season/substitution. Bevar22legacyID/form/enhed ogprivatecustomshadow; spidskommen tør erbehandling, stødt erbevaret fysiskidentitet. Nye pakke/pris/zonefelter ernull; faktiskopbevaring vælges eksplicit. Versionmetadata i backups, ikke omskrivning afhistoriske events. CompilerpinnedGitobjekter+hash ogsource31releasemetadata erikke en nyfaglig sikkerheds-/næringsaccept. Ingen deploymentaf031før024reviewmiljøgaten.


## 2026-12-10 · R03 adgangsgate og projiceret kvote

En aktiv konflikt er ikke bevis for fortsat medlemskab: online refresh kontrollerer adgang uden at sende eller rebase køen. Ved401/403 skjules fælles projection, payloads, counts og management; durable data bevares internt til en ny autoriseret aktivering. Offline konflikt vises som en ubekræftet kopi og tillader ikke eksport/discard. Snapshot eksponerer aldrig rå kommandoer. Afventende eksport bruger eksisterende password-beskyttede PBKDF2/AES-GCM-envelope, med frisk medlemskontrol før og efter kryptering; hverken en synlig eller stale knap er en adgangsgate. En allerede udleveret fil kan ikke tilbagekaldes. IndexedDB-at-rest/private cache-politik forbliver en særskilt releasegate.

Ny migration20261210160000 bevarer historiske migrationsfiler og afviser projected receipt bytes inklusive indkommende request og det faktiske kompakte resultat under household lock før atomisk state/receipt-opdatering. Ingen bounded overshoot accepteres. Bevar history/idempotency/actor og øvrige kvoter. Se PR22 runtimef2a6193f, evidens8b3cb1bc og remediationdokumentet; ændringen er testet syntetisk, ikke privat/langvarig drift eller faglig selvaccept.


## 2026-12-11 · Hosted response hardening

Existing Render site now serves current meta-CSP plus header-only frame-ancestors none, X-Frame-OptionsDENY and Referrer-Policyno-referrer on/*, configured through normal UI after existing owner login. Actual response values and fresh94 authenticated HTTPS checks pass. Preserve remaining private cache/auth/origin/physical/long-term gates; no private-release inference. Exact configuration and reversible rollback: docs/HTTP_HEADERS.md.

## 2026-12-11 — immutable bounded base eligibility

Keep raw80 previews held and separate a three-ID ordinary-base-v1 registry after pinned whole-dish review. Reuse dish/materialized snapshots through manual plan, purchase, cook, undo/history/backup; require actual equipment and raw/drained stock basis confirmation. Pin revised procedure metadata and retain old materializers for future versions. Integrate accepted036 with a small explicit scaled edible-reference preset subset; unknown full totals stay null. Exact40 source membership/provenance replaces structural-only release claims. No new automatic solver, production safety certification or deployment. See docs/RECIPE_ELIGIBILITY.md.

## 2026-12-12 — bounded weekly search and independent simulation (MADLAB-053 candidate)

Integrate accepted115/116 additive code without their branch fingerprints. Separate proposal construction from independent integer-quantity allocation/package/capacity/constraint validation; explicit trusted eligible set and shared base-ID approval, no held fallback. Use evaluated-set waste/cash Pareto, never a global/time-price claim. Keep raw/edible/unit, unknown objective/constraint and manual/fixed-demand boundaries explicit. One aggregate start purchase and provisional model dates, not mandatory weekday UX. Return current-revision confirmation inputs only;055 retains authenticated persistence/UI and final preview workflow. No actual stock mutation or deployment. See docs/WEEK_PLANNER.md.

## 2026-12-12 — versioned household recipe book and proposal confirmation (MADLAB-055 candidate)

Reuse the paused054/117 UI candidate in the separately reserved055 branch. Keep private user-authored recipes in an optional versioned recipeBook inside the existing v2 JSONB projection; new commands use unchanged authenticated reducer/RPC/idempotency/revision semantics. Reparse raw drafts server-side; never trust technical flags from imports. Editing/archive preserves immutable pinned active/history versions and actual stock. Household approval is independent of technical eligibility: own recipes remain unreviewed and manual-only with explicit acknowledgement; held public recipes remain held. Persist shared approvals without implicit replan. Revalidate exact weekly proposals against current shared approval/revision, assign new meal-instance IDs and preserve aggregate reservations/manual shopping. Full scope and limitations: docs/HOUSEHOLD_WEEK_FLOW.md. No deployment, SQL migration or private-release inference.

## 2026-12-12 — authoritative persistent meal locks and one automatic entry point

Retire the reachable legacy automatic/common-basket and model-menu selectors until they can use the accepted authoritative approval/validation boundary. Keep explicit manual selection separate and pure common-basket helpers tested. Persist locks by meal-instance ID in existing plan.locked; read legacy recipe IDs conservatively, enforce immutable recipe/variant/portion/date/source/inputs on both plan-confirm paths, and restore locks in the weekly editor. Unlock is an explicit Ugeplan action. Block automatic replacement of locked private snapshots rather than promoting unreviewed content. No SQL migration or deployment; see HOUSEHOLD_WEEK_FLOW and scoped RECIPE_WORKSPACE_REVIEW.

## 2026-12-12 — authoritative controlled basket with explicit actual-purchase deviations

For independently validated week-confirm, retain immutable original basket/request/revision in optional v1 plan.weekly inside existing statev2 JSONB. Shared pure demand construction combines calculated and remaining manual demand by max, then whole packs; server verifies exact normalized preview/stored parity. Controlled shopping defaults to that basket, preserving manual wishes/notes and explicit partial purchases without double counting. Refresh uses actual stock/remaining intent once; flag changes and require a new proposal for renewed budget/date/capacity validation, distinguish actual-purchase acknowledgement and actual unknown prices. Keep legacy manual policy explicit and unpromoted. Show unknown nutrition and pinned user-season tags on own recipes, without new evidence or activation. See docs/QA_RECONCILIATION_058.md.


## 2026-12-13 — static private walking graph, isolated from purchases and plan scoring

Keep optional walking v1 in existing household statev2 with a strict walking-set command, existing revision/receipt/outbox/RLS and backup gates. Store stable physical shop IDs and directed nonnegative integer metres; missing/null edges never imply zero, symmetry or shortest path. Enumerate exactly one/two shops in both orders, at most20shops/400routes. User-confirmed source/date is self-declared, never provider verification, and the UI clears the date on home-address/shop/distance changes. No GPS/routing/network/telemetry, car/time or monetary distance weight. Put draft/explicit save/import under existing Husstand; no fourth primary destination. Preserve inventory, active plan, immutable basket and routine anchor; clear affects active config only, historical receipts/backups remain.121 is a separate synthetic candidate, not an M01 gate or permission to deploy;122owns basket/offer integration. See docs/WALKING_MATRIX.md and owner-approved OFFERS_WALKING_PLAN0237b0de.

## ADR: MADLAB-122 optional local observation and independently rebuilt bundle

Extend immutable manual observations additively with explicit physical-store/source package facts, rather than infer local coverage from chain names. Keep a SKU-level source proof and separate proposed lots under the existing independent dated validator; aggregate rows are only purchasing/UI projection. Persist via existing authenticated CAS/outbox/backup; no new service/SQL schema. Bounded search, minimum measurable waste then transparent price/walk alternatives, no money/time/distance weight. No deployment; independent review required.
