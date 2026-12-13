# MADLAB-121: statisk privat gangmatrix

Separat kandidat fra accepteret119, aldrig test-/produktionsdeployment i121. Owner-contract: [OFFERS_WALKING_PLAN.md@0237b0de](https://github.com/pdamkier-del/madlab/blob/0237b0de8b68cd6c88527822f5eb201ecee7008b/docs/OFFERS_WALKING_PLAN.md). Kun gang, ingen netværkskald/GPS/kort/telemetri. Retvalg, tilbudsfeed og kurvoptimering hører til122/063.

Valgfri walking v1 i eksisterende v2-husstand: hjem(label/adresse), op til20 fysiske butikker med stabile ID/kæde/adresse, rettet matrix i hele meter, kilde og valgfri dato for brugerens egen kontrol. Manglende/null kant er ukendt, aldrig nul eller automatisk symmetrisk. Ingen kortafstand eller sikkerhed afledes af adresse/dato. Klienttekst escapes. Nye indstillinger gemmes med én walking-set-kommando gennem eksisterende revision/receipt/outbox/Auth/RLS; må ikke flytte rutineanker, plan, pris, lager eller historik. Clear fjerner aktive indstillinger, ikke historiske receipts/backups. Backup/isolated SQL-restore bevarer værdier; ingen ny SQLmigration.

Ruteenumeration er eksakt for1/2butikker: hjem-A-hjem og hjem-A-B-hjem samt omvendt rækkefølge. Ingen mellemliggende butik/shortest-path-antagelse. Delvist kendte summer vises særskilt fra ukendt samlet tur; komplet brugerbekræftet rute og uafklaret tur holdes adskilt. Ingen tid, bil eller kr/km-score. Bounded20stores =>400rettede ruter. Uafhængigt permutation-oracle, malformed/prototype/future-version checks, reducer/backup/idempotens/stale/sync/SQLrestore og faktisk390/1440/offline-browser. Kun syntetiske adresser i tests; rigtige adresser kommer aldrig i Git eller offentlige beviser.

## Faktisk kandidatverifikation · 2026-12-13

238Node+3Python består. Fire walking-domænecases og én ny sync-case tilføjet oven på233. Bitmask/permutationsoracle sammenligner30syntetiske4butiksprofiler med16ruter hver; ukendte/asymmetriske kanter og eksplicit nul er dækket, ingen falsk returafstand. Højst20butikker og strenge schema-/ID-/typegrænser; ukendt version og ugyldige backupfelter afvises.

Samlet faktisk lokal14browser/PWA-regression ved390/1440 og pinned d637upgrade består. Efter sidste startadressevagt genkørt walking-browser begge størrelser samt Node/Python; eksakt remoteCI afventer ved dette checkpoint. Den nye prøve går gennem rigtig butikskladde, seks rettede afstande, ukendt total,2600/3300mordre, eksplicit gem, backup/parse, anden lokal fane med reload, beskyttet ufærdig formular og stale-saveafvisning, ugyldig import uden datatab, startadresseskift uden gammel kontroldato, escaped HTML, offline PWA og nul eksterne requests. Det er lokale browserfaner, ikke hosted SupabaseAuth. Visuelt set begge størrelser; skærmbilleder med udelukkende syntetiske tekster ligger privat lokalt i121-screenshots.

[walking-sql-report.json](../tests/backend/walking-sql-report.json):9checks på to separate PostgreSQL/PGlite0.6.3instanser med9uændrede produktmigrationer og auth.uid-kompatibilitetsharness. Faktiske RPCs: anden SQL-identitet ser profil; walking ændrer ikke stock/plan/history; authorized replay er idempotent; stale/invalid skriver ikke over; outsider/revoked afvises; krypteret ownerbackup og fuld isoleret restore bevarer matrix, receipts ognullkanter. **Ikke faktisk SupabaseAuth, hosted Edge/HTTPS deployment, providerDR eller releaseaccept**. Ingen private data, adgangsnøgler eller realadresser i fixtures/rapporter. Ny kandidatfingerprint:
`sha256:c8b218e07c23526621ff913b2b02da4bb4c760a6e871c0a8f331dbb42af7625b`.

Reproduktion: almindelige Node/Pythontests og CIbrowserworkflow; walking-browser.cjs kræver eksisterende Playwright/Chromium og lokal MADLAB_URL. walking-sql.mjs kræver den eksisterende isolerede PGlitepakkesti MADLAB_TEST_PGLITE; ingen cloudcredentials eller ekstern forbindelse. Ingen ny runtime-/packageafhængighed. Staticbuild kopierer nye moduler via eksisterende build ogSWshell cache; faktisk offlineimport er prøvet.

Kendte fejl under udvikling er rettet og genprøvet: hidden input name=id clobberede form.id og nulstillede kladde (storeId/getAttribute nu), mobil-native selects/lange labels overflød (scopet CSS), checkbox arvede100%bredde (egen checkboxregel), fejlimport skal bevare tekst, samme lokale fanes eksisterende reload/stale-kontrakt og unik importsummary. En fyldt serverlogpipe bremsede én security-kørsel; fil-logserver og endelig regression bestået. Ingen produktkontrakt lempet.

Kandidaten er fra accepteret1198de3888 og ændrer **ikke** den eksisterende testapp8de/Edge29.121forbliver in_progress indtil uafhængigt ChatGPT-review;122venter121. M01gates og118/119-reservationer/accept bevares. Senere rollout skal binde eksakt klient/Edgefingerprint og afprøve ny schemafunktionalitet; de gamle hosted rapporter må ikke genbruges som121hostedbevis.

Målt12109:39:40–10:02:35UTC1375s, kumulativminimum82298s. Metadata/publicering/CI eftercheckpoint udeladt. Udvidet aktiv kø groft8–24h inkl nytM05scope, overlappendeM01rest1–4h,121review0,5–2h og122ca2–5h; lav sikkerhed plus review/ejer/fysisk/pilotventetid.


### Tværplatforms-CI-opfølgning

Første eksakte CI49097201930@3df34b2c fejlede alene i ny walking-browser-documentbreddeassert på Linux/Chrome;238Node,3Python,compiler/fingerprint og13eksisterende browserpakker bestod. Windows havde bestået. CSS afgrænser nu grid/labels/native controls og eksisterende JSON-filinput til tilgængelig bredde; tilføjet elementdiagnoser uden svækket assert. Lokal walking-browser390/1440 er faktisk genkørt og består. Kodekandidat7e20e1f/fingerprintc8b218e uændret backendfunktionalitet; CI49097641349 kører ved dette checkpoint. Ekstra målt205s (10:19:39–10:23:04UTC),121minimum1580s og kumulativminimum82503s. Tidligere CI-/metadata-interval udeladt, ingen dobbelttælling. Ingen deployment eller privatdata.

## Independent P1 correction

# MADLAB-121 P1 own-property correction · 2026-12-13

Independent ChatGPT review7671406741 requested changes on8b301f3f: permitted prototype-named store IDs could resolve inherited rows/edges. Narrow correction explicitly released; existing claim retained. Both route reads and UI row listing use own-property helpers; UI creates an own row before editing, never writes an inherited function. Valid existing identifiers stay compatible. Missing/null remains unknown, zero stays numeric, directed routes unchanged. Regression covers every Object.prototype name allowed by safeId: absent row/edge, null, zero, numeric own edge and backup; browser imports toString with absent row and edits its return edge without mutating Object.prototype. No deployment/new service/private data/expense.

Actually239Node and3Python pass; compiler/fingerprint/diff checks pass;9isolated PostgreSQL/RPC/encrypted backup/separate restore checks rerun with fingerprint sha256:35415f11838a3c8fd074d21ffce9420e9bd7a3ef23127c52e5189c6fa1011d8e. SQL remains an auth.uid harness, not hosted provider Auth. Full browser regression and final exact CI pending at this checkpoint. Initial test enumerated identifiers excluded by safeId; narrowed to valid IDs. Browser import-open setup refined without weakening assertions; interrupted diagnostic attempts are not full passes.

MADLAB-118 independently accepted on4b845c7 by review7671407360;119 remains technically accepted, physical021 still owner gate.121 is not accepted;122 awaits independent re-review. Existing testapp8de/Edge29 unchanged. Actual conservative rework11:36:50–11:42:01UTC311s;121 minimum1891s (31m31s), cumulative82814s (23h00m14s). Later CI/publication wait excluded. Remaining estimate8–24 active hours incl overlapping M01rest1–4h and122about2–5h, low confidence plus independent review/physical/owner waits.

