# ADR 006 · Privat fælles husholdning

2026-12-08 · MADLAB-012 · **Forslag til ejerbeslutning MADLAB-013**.
Ingen konto, ressource, betaling, deployment eller overførsel af husstandsdata er udført.
Teknisk design er ikke bevis for implementeret isolation eller godkendt drift.

## Grundlag og valg

Kontrolleret mod main `6202eb498dd8a56ac07c9bccd451d2bdda76359c`:
ES-moduler uden runtime-afhængigheder; `src/storage.js` gemmer én version-1 JSON i
`localStorage` under `madlab.household`. Køb og lagerhændelser er lokale. Der er intet
login, server-API, manifest eller outbox. `sw.js` har netværksførst og cachede appfiler.
`parseBackup` nulstiller arbejdsplan/checkoffs og validerer ikke indholdet af events.
En lokal JSON må derfor ikke importeres direkte som betroede serverhændelser.
De ni eksisterende Node-tests bestod i denne session. Ingen cloudtest er kørt.

Anbefaling: behold den statiske kogebog og det rene domæne; tilføj **Supabase
Postgres + Auth, RLS-beskyttede læsninger og snævre transaktionelle command-RPC'er**.
Undgå en ekstra generel API-server i første fælles version. Delte writes må ikke
være vilkårlige tabelopdateringer. Supabase Realtime er kun ændringssignal;
en autoriseret cursor-baseret catch-up er sandheden.

Firebase Auth + Firestore er et realistisk alternativ. Det passer godt til
browserklienter, men SQL-transaktioner, revisionskontrol og vores eksplicitte
købsbogføring vejer tungere end automatisk dokumentcache. Firestores sidste-write-
vinder løser ikke vores konfliktkrav; også dette valg kræver command-/eventmodel.
Den eksisterende lokale version forbliver fallback, men opfylder ikke fælles brug.

## Sammenligning og driftsøkonomi

Officielle priser/grænser aflæst 8. december 2026; USD, før eventuel skat og ekstra
forbrug. Ingen garanti om uændrede priser eller konkret kontoegnethed.

| Emne | Supabase | Firebase / Firestore Standard |
|---|---|---|
| Gratis udvikling | $0; 500 MB database, 50.000 MAU, 5 GB egress, højst to aktive gratisprojekter; pause ved lav aktivitet i syv dage [S1,S2] | Spark med gratis kvote: 1 GiB, 50.000 reads/dag, 20.000 writes/dag, 20.000 deletes/dag og 10 GiB egress/måned, én gratis database [F1] |
| Betalt drift | Pro fra $25/måned; syv dages daglige backups inkluderet. Ekstra projekter, SMTP og ekstern backup kan koste yderligere [S1,S3] | Blaze er forbrugsafregnet. Functions og betalte backup/restore kræver billing; intet fast samlet beløb kan loves uden valgt region og trafikprofil [F1,F2] |
| Login | Auth og brugersessioner; særskilt valg af provider og redirects. Indbygget email har kun to mails/time; leverings- og invitationsflow skal afklares før brug [S4] | Firebase Auth og regler med request.auth; providerkvoter/SMS og eventuel Identity Platform kontrolleres ved konkret valg [F2,F4] |
| Atomiske køb | Én Postgres-transaktion for receipt, event, lager, liste og revision; constraints og medlemslås | Dokumenttransaktioner er atomiske, kan genkøres og fejler offline; forretningshandlinger må først kvitteres efter servercommit [F3] |
| Isolation | RLS på alle læsetabeller; ingen direkte klientwrites; definer-funktion kræver selvstændig medlemskontrol [S5,S6] | Security Rules ved klientadgang; administrative serverbiblioteker omgår regler og kræver separat IAM/autorisation [F4] |
| Offline | Egen IndexedDB-outbox og kontrolleret genafspilning | SDK-cache findes, men samme dokument bruger sidste-write-vinder; kræver stadig særskilt konfliktløsning [F5] |
| Recovery | Gratisplan kræver egen eksport/off-site backup og restore-test; udbyderbackup er ikke en testet recoveryplan [S3] | Backup, PITR og restore er ikke omfattet af gratiskvoten [F1] |

**Konsekvens:** Gratisplan kan afprøves med syntetiske data efter adgangsgodkendelse.
Den anbefales ikke som ubetinget stabil husholdningsdrift: pauser, email og backup
skal løses. Pro er et tilbud til vurdering, ikke en godkendt udgift. For to medlemmer
er MAU ikke en væsentlig forventet begrænsning; lager, eventvækst, forbindelser og
backupdrift skal måles. Daglig komprimering/arkivering må ikke fjerne idempotencybevis.
Vælg EU-region hvis tilgængelig; verificér region, datavilkår, underleverandører,
SMTP, retention og samlet loft i MADLAB-013. Ingen implicit EU-only-påstand.

## Dataflow og tillidsgrænser

```text
Offentlige statiske appfiler → browser/PWA
                              ├─ lokal tilstand / privat IndexedDB-outbox
                              ├─ HTTPS Auth → kortlivet brugersession
                              └─ HTTPS command/query → medlemskontrol + RLS
                                                       └─ Postgres-transaktion
                                                            ├─ events + receipt
                                                            ├─ projektioner
                                                            └─ husholdningsrevision
Autoriseret catch-up ← cursor/revision ← ændringssignal (kan mistes)
Privat backupjob → krypteret separat backup → isoleret restore-miljø
```

Browser, lokal backup, outbox, netværksinput og realtimebeskeder er ubetroede.
GitHub/Pages indeholder kun kode og syntetiske fixtures. Auth-provider, database og
backupoperatør er privilegerede databehandlere, der skal omfattes af ejerbeslutningen.
Offentlig kode er acceptabel; offentlige indkøb, noter, profiler og kvitteringer er ikke.

Foreslåede entiteter: households; memberships(user_id, household_id, role, revoked_at);
invitations(token_hash, expires_at, consumed_at); household_revisions;
commands/receipts; immutable events; stock_lots; stock_statuses; shopping_entries.
Alle private rækker og sammensatte foreign keys bærer household_id. Tillad ikke at
flytte en række mellem husstande. Personlige præferencer er medlemsspecifikke;
husstandsrolle giver ikke automatisk adgang til alle personlige noter.
Generiske katalogdata ligger separat fra private custom varer.

## Login, medlemskab og secrets

- Start med afgrænset login for inviterede medlemmer. Ingen anonym delt write.
  Auth-uid kommer fra verificeret token, aldrig request-body. Afvis ugyldig issuer,
  audience og udløb. En kendt household-ID er ikke adgangskontrol.
- Owner inviterer via en servergenereret engangstoken med mindst 256 bits entropy,
  hashed lagring, kort udløb og atomisk consume. Token bindes til husstand og tiltænkt
  verificeret identitet; klienten kan ikke selv indsætte memberships eller owner-rolle.
  Invitationsindløsning kræver online adgang. Del ikke token i logs eller GitHub.
- Hver query, command, eksport, catch-up og realtime-subscription kontrollerer aktivt
  medlemskab. Revocation og mutationskontrol skal serialiseres med samme husstandslås;
  et allerede udstedt JWT må ikke holde medlemskab kunstigt i live. Luk subscription
  og afvis næste kald; en allerede committed handling tilbageføres kun via ny handling.
- Læsninger bruger RLS og least-privilege grants. Mutation-RPC med definer-rettigheder
  kræver fast search_path, fuldt kvalificerede relationer, eksplicit aktør/medlemskontrol,
  ingen execute til public/anon og ingen klientadgang til interne write-tabeller [S5,S6].
  Gennemgå views, funktioner, exports og storage, ikke kun tabeller.
- Kun projekt-URL og dokumenteret offentlig publishable key må ligge i frontend.
  Databasepassword, service-/secret keys, SMTP og backupnøgler er server-/CI-secrets.
  Undgå service-key i normale brugerflows. Separate dev/staging/prod-identiteter.
- Hostet Auth-UI/PKCE og godkendte HTTPS redirects skal afprøves; ingen cookies i denne
  SPA-API-model betyder ikke, at XSS er løst. Kortlivede access tokens i hukommelse;
  vedvarende refresh-session er eksplicit trusted-device-valg og stadig XSS-udsat.
  Hvis cookie/BFF vælges senere, kræves ny ADR med CSRF og cookieflagtests.

## Persistens, migration og konfliktregler

Command v1: event_id (UUID), household_id, kind, schema_version, expected_revision,
payload og klienttid som information. Server sætter aktør, committed_at og monotont
husstandscursor; klienturet afgør hverken rækkefølge eller adgang.

I én transaktion: valider token samt request-størrelse/skema → lås husstand/revision →
kontrollér aktivt medlemskab **under låsen**, også på retry og før et eksisterende
receipt må returneres → slå receipt op → samme event_id og canonical payload giver samme receipt (også efter
timeout); ændret payload på samme ID afvises → kontrollér expected_revision → valider
enheder, referencer og domæneregler → skriv event og projektioner → increment revision
→ receipt. Fejl ruller alt tilbage. Unik (household_id,event_id) gælder også på retry.
Revocation bruger samme husstandslås. En tidlig medlemskontrol kan kun være en
hurtig afvisning; den må ikke erstatte kontrollen efter lock. Obligatoriske tests i
017: revoke mellem tidlig kontrol og lock, samt receipt-retry efter revocation;
begge afvises uden privat receipt og uden write. Ingen backendtest er kørt her.
Eksempelvis forårsager et genindsendt køb ikke ekstra lager. Delkøb angiver faktisk
mængde og reducerer restbehov; checkoff alene ændrer aldrig lager.

M01 kan serialisere pr. husstand: enklere korrekte konflikter frem for høj throughput.
Revision mismatch giver conflict med ny autoriseret snapshot; ingen tavs overskrivning.
Outbox gemmes varigt før UI siger Afventer; den markeres kun Synkroniseret ved receipt.
Realtime kan mistes/duplikeres; ved genforbindelse hentes alle events efter cursor og
projektionen kontrolleres. Mistet historik giver snapshot + ny cursor i ét konsistent
read. Ingen genafspilning på tværs af bruger/husstand efter skift eller logout.

| Samtidighed | Regel |
|---|---|
| To checkoffs | Første commit vinder revision; anden kan tilbydes sikker genanvendelse efter re-read; køb er fortsat separat |
| To køb | Hvert køb har stabil command-ID; samme køb retryes med samme ID. To forskellige faktiske køb er to hændelser; vis potentiel dublet frem for at gætte |
| Edit mod delete | Tombstone + revision; ingen automatisk genoplivning; bruger vælger genskab som ny post |
| Lagerrettelse mod forbrug | Afvis stale absolut rettelse; vis ny mængde og kræv bekræftet ny command |
| Replan mod manuel liste | Bevar manuelle IDs/noter og quantity override; fjern kun planens egne afledte behov |
| Revoked mens offline | Afvis upload; vis lokal ikke-synkroniseret eksportmulighed uden at sende data til anden husstand |

Migration: tag privat original v1-backup; valider og forhåndsvis mængder, custom-ID'er,
indstillinger og historik. Ukendte eventformer bevares som arkiveret legacyhistorik,
ikke genafspillet lagerdelta. Commit et enkelt idempotent import-command med stabilt
import-ID; behold lokal original indtil round-trip og tællinger er godkendt.
Versionsstyrede rene migratorer må aldrig overskrive eneste kopi. Afvis fremtidigt skema.
IndexedDB/outbox og gammel localStorage adskilles; hver migrationsversion kan retryes.

## Trusselsregister og obligatoriske negative tests

| Trussel | Kontrol / test før release | Restbegrænsning |
|---|---|---|
| Anonym/anden husstand læser eller ændrer IDs (kritisk) | Direkte API/RPC/exports/catch-up med anonym, A, B, revoked; SELECT/INSERT/UPDATE/DELETE og foreign-key-ID'er afvises | RLS/SQL er endnu ikke implementeret |
| Medlem opgraderer rolle/inviterer til fremmed husstand | Serverejede roller; invitation replay/expiry/recipient/race testes | Kompromitteret owner kan legitimt invitere |
| Mistet token eller ondsindet lokal kode | CSP uden inline/eval, ingen tredjepartsscripts, escaped tekster, auth-redirect allowlist; scriptpayload i custom navn/note/backup | XSS kan læse aktive sessioner; offlinekopi kan ikke fjernslettes sikkert |
| Service worker lækker private API-svar | Cache kun eksplicitte versionerede appassets; aldrig auth/API/eksport; logout/brugerskift rydder private caches/outbox efter eksportvalg | Allerede downloadede data kan beholdes af et medlem |
| Retry/parallelitet skaber dobbeltkøb eller tab | Unik receipt + transaktion; timeout efter commit, ændret ID-payload, samtidige partial buys og rollback ved fejl | To forskellige bekræftede køb er ikke nødvendigvis en dublet |
| Corrupt backup/forgery/skema-pollution | Strikt allowlist, bounds, prototype-nøgler afvises, preview og isoleret import; ukendt version afvises uden mutation | Legacy v1-historik er ikke autoritativ serverledger |
| Misbrug/ressourceudgift | Per-user og husstands-rate limit, payload/paging-grænser, backoff, quotaalarm og stop af jobs; ingen følsomme logpayloads | Budgetalarm er ikke nødvendigvis hårdt forbrugsloft |
| Tab af udbyder/backup eller fejlmigration | Krypteret separat backup, restore og migration/rollback i isoleret miljø | Ikke testet endnu; ingen recoverygaranti |

Prioritet: alle kritiske/høje fund lukkes før privat husholdningsbrug. Tests skal bruge
to syntetiske medlemmer i A og et i B, plus revoked og anonym. Mock-tests alene er
ikke databaseisolationstest. Tilføj faktisk RLS/API-test og to uafhængige browsersessioner.

## Backup, rollback og release

Mål til ejeraccept: daglig krypteret backup (RPO ≤24 timer), restore ≤4 timer,
syv daglige og fire ugentlige kopier. Dette er forslag, ikke målte egenskaber.
Backup omfatter schema, ledger, receipts, projektioner og medlemsbindinger; ingen
email-/inviteklartekst i almindelige exports. Auth-identiteter og sessioner har separat
restoreprocedure: genskab/verificér mapping og kræv nyt login; bevar ikke gamle sessions
eller genåbn tilbagekaldt medlemskab blindt. Backups er adskilt fra offentlige CI-artifacts.

Restore-test til separat tomt miljø: event-/lot-/listetælling, mængdebevarelse,
receipt-replay, isolation og login/membership efter restore; dokumentér faktisk RPO/RTO.
Afklar medlemsdataeksport, sletning og backupretention i ejerbeslutningen.
Publicér ingen private testbackups som PR-evidens.

Rollback: skriv freeze + eksport, deploy tidligere kompatible frontend/backend-version,
bevar nye events. Brug expand/contract-migrationer; ingen destruktiv down-migration
over aktiv database. Hvis ny schema ikke læses af gammel klient, vis read-only og
eksport frem for at skrive legacyformat. Ved datakorruption restore til separat miljø,
afstem siden-backup-events og skift først efter verifikation. Genåbning kræver owner-go.

Releasegates: 013 provider/region/loft/adgang → 015 lager/liste → 016 kontrakt/migration →
017 auth/atomiske API → 018 offline/tosessioners synk → 019 restore/revocation →
023 faktisk HTTPS-staging efter 010/011 og 014 PWA → 020 uafhængig QA → 024 luk fund →
021 to fysiske telefoner og ejeraccept → 025 release. Den 18. december er et betinget
mål, ikke tilladelse til at springe en gate over. 014 og 015 kan udvikles lokalt,
mens 013 afventer. Ingen ændring af Smertelab/FPL-automatiseringer.

## Beslutningskort til MADLAB-013

Ejer skal vælge Supabase eller alternativ, konto/projekt og EU-region, loginmetode og
invitation/emailtransport, privat backupdestination/retention og samlet månedligt loft
(inklusive skat, SMTP, backup og ekstra miljø). Et $0 syntetisk forsøg kan vælges
separat; det autoriserer ikke private produktionsdata. Godkend først konkret opsætning,
derefter oprettes ressourcer. Denne ADR har ingen credentials eller personlige rådata.

## Kilder (officielle; kontrolleret 2026-12-08)

- S1: [Supabase priser](https://supabase.com/pricing).
- S2: [Billing og projektgrænse](https://supabase.com/docs/guides/platform/billing-on-supabase).
- S3: [Backup og gratis eksportansvar](https://supabase.com/docs/guides/platform/backups).
- S4: [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits).
- S5: [RLS og privilegerede nøgler](https://supabase.com/docs/guides/database/postgres/row-level-security).
- S6: [Funktioners rettigheder](https://supabase.com/docs/guides/database/functions).
- F1: [Firestore-kvoter og fakturerede recoveryfunktioner](https://firebase.google.com/docs/firestore/quotas).
- F2: [Firebase priser](https://firebase.google.com/pricing).
- F3: [Transaktioner og offlinebegrænsning](https://firebase.google.com/docs/firestore/manage-data/transactions).
- F4: [Security Rules og serverbiblioteker](https://firebase.google.com/docs/firestore/security/rules-conditions).
- F5: [Offlinecache og konfliktsemantik](https://firebase.google.com/docs/firestore/manage-data/enable-offline).
