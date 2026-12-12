# MADLAB-118 · teknisk syntetisk testudrulning

12. december 2026. **Kandidat til ChatGPTs uafhængige review; ikke endelig release eller fysisk accept.**

## Version og miljø

Ejer har udtrykkeligt frigivet dette tekniske trin i chatten. Privat portfolio-reservation bcd3d868 oprettet før ændringer. Accepteret058-kilde: `13a2ae1ccfec6719b07d5b5c1ed8998ef79e9d3d`, review [7654615067](https://github.com/pdamkier-del/madlab/pull/41#issuecomment-7654615067). Ingen runtime-kode ændret i118.

Eksisterende statiske [testapp](https://madlab-household-test.onrender.com/) er manuelt udrullet til præcis denne commit, ikke seneste commit fra den gamle tilknyttede integrationsbranch. Render-deploy `dep-dcemtdqfngtc73dk7hvg` er faktisk live, afsluttet15:56:47UTC. AutoDeploy er fortsat off. Tidligere frontend var `d637343a9bccb20043d65f83f628e2fff760c3fb`; den gamle branch-reference er bevaret, så næste operatør skal igen vælge eksakt godkendt commit og aldrig blindt Deploy latest.

Eksisterende gratis Frankfurt Supabase er ACTIVE_HEALTHY, region eu-central-1. Edge household er opdateret fra version21 til22 fra samme accepterede kilde. Frontend/Edge-fingerprint:
`sha256:25aa29fe72257299bddf17fd9353f177ddb4e9d58c58422abeec5c98a12f8ec8`.
Ni migrationer anvendes i restore; ingen SQLændring eller ny migration udrullet. Public signup lukket, anonym Auth slået fra, præcise tilladte origins og eksisterende funktionens manuelle JWT-verifikation bevaret. Provider verify_jwt=false er den tidligere etablerede funktionopsætning, ikke fjernet adgangskontrol: faktiske ugyldige/udløbne JWTs og medlemskabstjek prøves.

Ingen nye tjenester, betalt plan, betalingsmiddel eller private husholdningsdata. Eksisterende My Workspace og tidligere bekræftet fravær af betalingsmiddel genbrugt; Supabase free-plan genkontrolleret før hver privilegeret prøvekørsel. Ingen billing-faktura eller produktion-SLA påstås.

## Faktisk testbevis

| Prøve | Bestået | Bevis |
|---|---:|---|
| HTTPS Auth/API og desktop1440 + mobil390 UI |112|[118-https-report.json](../tests/backend/118-https-report.json)|
| Krypteret HTTPS-export/browserdownload og isoleret restore |22|[118-recovery-report.json](../tests/backend/118-recovery-report.json)|
| Egne opskrifter gennem faktisk Auth/Edge, versionshistorik, approval, lock, cook/replay/undo, separat restore |13|[118-private-https-report.json](../tests/backend/118-private-https-report.json)|
| Kontrolleret kurv, delkøb, manuel rest, nulpakke-regression, anden identitet, separat restore |13|[118-basket-https-report.json](../tests/backend/118-basket-https-report.json)|
| Egne opskrifter i to uafhængige faktiske HTTPS-browsersessioner |4|[118-private-ui-report.json](../tests/backend/118-private-ui-report.json)|
| Faktiske HTTPS-headere, versionscache og offline shell/køkken |4|[118-static-report.json](../tests/backend/118-static-report.json)|
| Skrivefri kompatibilitetsprøve mod tidligere kode |3|[118-rollback-report.json](../tests/backend/118-rollback-report.json)|

171 navngivne kontroller i alt; de er kontrolpunkter, ikke171 uafhængige scenarier. Dertil faktisk233 Node +3 Python og pinned d637→kandidat PWA-upgrade: projektsti/ikoner/offline/private-cache exclusion/failed install/to-tab preservation bestået. Fingerprint og diffcheck består. CI på denne evidensbranch afventer ved dette checkpoint; accepteret runtime har allerede eksakt grøn CI48992279163.

HTTPS112 inkluderer lukkede signup/anon/forfalsket JWT/origin, isolerede husholdninger, invite identity binding/one-use, samtidige cook og købt receipt-replay, kilde-serverens actor/tid, offline kø over reload/fresh login, beskyttet ufærdig formular, aktiv konflikt og faktisk tilbagekaldt medlemskab uden ny login. Ingen lokal snapshot upload som synk.

Den nye private UI-prøve har reelle formularer og polling: opret/preview/eksplicit gem/godkend på desktop, vis på anden session, manuel ack og3portioner på mobilstørrelse, redigér til version2, approval tilbage pending og behold allerede valgt version1 efter reload og eksplicit genåbning af fælles tilstand. Første to testforsøg fik timeout, fordi testen ikke respekterede beskyttet ufærdig formular/frisk revision og lokal default efter reload. Testens forudsætninger blev rettet; ingen runtimeændring eller tilsidesættelse af konfliktkontrol. Den endelige4-check rapport er faktisk kørt og bestået.

Hosted SW-cache har præcis commitnavn, inkluderer den rettede purchase-needs.js og ingen backend/Auth-respons. Faktisk CSP uden unsafe-inline/eval, frame-ancestors none, DENY, nosniff og no-referrer genkontrolleret.

## Gendannelse og rollback-grænse

Krypteret backup er hentet fra faktisk HTTPS med ejertjek; forkert password og inkonsistent restore afvises. Gendannelse bruger en separat tom PGlite0.6.3/PostgreSQL med alle9 produktmigrationer og en eksplicit auth.uid/users-kompatibilitetsharness. Eksakt lager, events, revision, receipt-ledger, egne immutable opskriftsversioner, approvals, pinned plan og kontrolleret kurv bevares. Gamle tilbagekaldte medlemmer genåbnes ikke. Dette er **ikke gendannelse af Supabase Auth-tjenesten eller provider-failover**.

Målt restoreMs2443 og backupAgeMs9488 fra den konkrete korte syntetiske prøve er ikke drifts-RTO/RPO. Automatisk backup, ekstern retention/nøgledeponering, PITR og SLA er ikke verificeret. Krypterede testfiler/DPAPI/credentials forbliver udenfor Git; ingen test-passwords eller tokens i rapporterne.

Den faktisk tidligere deployede d637-parser **afviser** den nye private opskriftsplan i en disponibel kopi. Derfor er d637 ingen kompatibel rollback for nyere state. Ingen nedgradering er udført. Nyere autoritativ state blev læst igen uændret, og accepteret parser samt isoleret restore bevarer den eksakt. Ved hændelse: stop skrivninger, behold krypteret eksport/original uændret, behold22 eller udrul kompatibel fremadrettet rettelse efter review; ingen trimning af recipeBook/weekly, down-migration eller erstatning med gammel backup. En faktisk provider-/Auth-restore og komplet alternativ kompatibel deployment kræver særskilt øvelse; det er en åben begrænsning, ikke skjult bestået rollback.

Efter alle prøver16:08:16UTC:0 Auth-brugere og0 husholdninger i testprojektet, funktion22 ACTIVE, free eu-central-1. Testfixtures slettet via egne admin-/owner-cleanupflows, ingen private data berørt.

## Reproduktion uden hemmeligheder i Git

De eksisterende operator-wrappere indlæser lokalt DPAPI-beskyttet management-token, verificerer navngivet free/Frankfurt-testprojekt og leverer URL/anon/service credentials udelukkende som processmiljø. Almindelig offentlig CI må ikke få disse credentials.

Kør existing acceptance.mjs og recovery.mjs samt118-private-https.mjs,118-basket-https.mjs,118-private-ui.mjs,118-static.mjs og118-rollback.mjs under den eksisterende synthetic-only-free-eu-central-1 guard. Angiv exact frontend13a2ae1, fingerprint25aa29..., function22, faktisk HTTPS-origin og lokal PGlite-sti; rollback-proben kræver separat lokalt arkiv af præcis d637. Ny hosted-fixture opretter egne tilfældige example.invalid testkonti og oprydder dem. Ingen passwords/sessioner/backup plaintext committes. De rigtige testwrappere ligger privat lokalt og er ikke del af browserbuild.

## Næste gate og tid

MADLAB-118 forbliver in_progress/afventer uafhængig ChatGPT-review.021 er fortsat ejerens fysiske to-telefonstest efter118accept; browser390 er ingen fysisk telefon.025 afventer021,022 afventer025+058,057 afventer058+022. Den friske plan har ingen anden klar ureserveret Codex-opgave: alle øvrige Madlab-opgaver er parkeret eller afventer ejer/review. Ingen automatiseringsopgave eller anden ejers claim overtaget.

Målt arbejdsinterval15:47:48–16:11:29UTC=1421s (23m41s), kumulativminimum79577s (22t06m17s), inkl teknisk test/rework og værktøjsventetid, ingen CPU-/tastaturmåling. Efterfølgende metadata/publicering/CI afventer og indgår ikke i dette minimum. Tidligere uobserverede pauser og FPL ikke medregnet. Revideret groft restskøn for aktiv hverdagsafslutning6–20timer, inkl overlappende M01rest2–6timer plus review/rework, fysisk021, ejeronboarding og pilotventetid; lav sikkerhed, ingen ubetinget18/12-leveringsgaranti.
