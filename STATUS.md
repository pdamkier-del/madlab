# Status

## 2026-12-09 · Sidste reviewfund PR #4 lukket

Manuelle restmængder har en særskilt fulfilledBaseline. En note-/mængderettelse
nulstiller ikke planens registrerede købskredit. Legacy-manualfelter bruger baseline0;
ny baseline valideres i backup og nulstilles korrekt ved replan. Regressionen plan500g,
køb200g, noteændring med300g rest, køb300g efterlader ingen falsk mangel. Removal/replan
med delkøb testes også. 21 Node-tests og alle tre browser-/PWA-testflows består;
UI-reproduktionen køres ved både 390×844 og 1440×1000. Ingen private data anvendt.


## 2026-12-09 · MADLAB-015 reviewfund rettet, klar til re-review

R1: gamle partier forbliver uafklarede efter statusændring og køb; kun eksplicit
lagerrettelse frigiver et bestemt lot-ID. Legacy-backup migrerer disse markeringer.
R2: undertrykkelse gælder kun genkøbskilden; nye beregnede planbehov er altid synlige.
R3: opfyldelse og beregnet behov bevares separat; 200g køb af 500g efterlader 300g.
R4: faktisk checkbox-state og to delkøb testes; R1 testes også i UI med lagerrettelse.
19 Node-tests og to browserflows ved to størrelser består. PWA-testen består efter
integration med aktuelle main: offline, private-cache-eksklusion, fejlet installation,
opdatering og bevaret lager/formular. PWA-cache indeholder nu også shopping-modulet.
Ingen backend eller private rådata; dette er ikke deployed og afventer re-review.
Tidligere arbejdstidskvitteringer bevares i historikken og canonical portfolio.


## 2026-12-08 · MADLAB-012 til review

- [ADR 006](docs/BACKEND_THREAT_MODEL.md): Supabase og Firebase sammenlignet med
  officielle aktuelle priser/grænser, auth, transaktioner, backup og driftsrisiko.
  Anbefaling: Supabase, men provider/adgang/budget er ikke godkendt eller oprettet.
- Trusselsmodel, dataflow, medlemsrevocation, invitation, RLS/RPC-grænser, idempotency,
  offlinekonflikter, legacyimport og restore/rollback er specificeret. Det er design,
  ikke implementeret eller sikkerhedstestet backend.
- Frisk main kontrolleret før ændring; baseline `6202eb49`. Eksisterende research-PR #2
  er bevaret. Smertelab/FPL-automatiseringer er ikke ændret.
- Test: `node --test tests/domain.test.js tests/research.test.js`: 9/9 bestod;
  `git diff --check` bestod. npm findes ikke i denne shells PATH; samme Node-testfiler
  er kørt direkte. Ingen browser-, cloud- eller RLS-tests påstås for dokumentændringen.
- Måling: første checkpoint 16:08:40–16:14:03 UTC, 323 sekunders faktisk sessionstid
  inklusive research, værktøjsventetid og worktreeopsætning; ikke estimerede CPU-timer.
  Der findes endnu ikke tilstrækkelig implementeringsevidens til at omregne alle
  planens effort_sessions til timer. Dokumentopgaven må ikke kalibrere sikker backend
  alene. Det betingede mål 18/12 afhænger især af 010, 013, uafhængig QA og fysisk test.
- Næste: review/accept af 012; ejerbeslutning 013; uafhængigt kan 015 udvikles lokalt.
  017 og senere fælles drift må vente på gates. Ingen live-data eller betalt ressource.


## 2026-12-09 · ADR-review PR #3

Medlemskab kontrolleres under husstandslåsen og før receipt returneres, også på
retry. Revocation bruger samme lås. Negative race-/retry-tests er specificeret til
017; de er ikke påstået udført på en backend. Reviewfundet er præciseret i ADR 006.
013 kræver stadig ejerbeslutning; ingen udbyder, konto, udgift eller live-data er aktiveret.


## Implementeret første milepæl

- Dansk kogebog med fem primære menupunkter, seks originale opskrifter, 22 katalogvarer og genereret rigatonifoto.
- Lokale partier, rettelser, faste varer, kapacitet, udstyrsvalg, favoritter og JSON-sikkerhedskopi.
- To retningsbestemte substitutioner, portionsskalering, låste retter og dage ude.
- Flere menuer per lager og mulighed for to forskellige menuer på én fælles kurv. Butiksopdelt indkøb og bekræftet køb, tilberedning og kassation.
- Manuel prisregistrering, tre introduktioner til køkkener, køkkenjournal, idealiseret diffusionsmodel og portionsscenario i Model Lab.

## Kontrol

Domænet testes deterministisk for substitutioner, FEFO og lagerbevarelse, kapacitet, datoreservation, pakkestørrelser, gennemførlighed, fælles kurv og bruteforce på et lille eksempel, låse og versionsstyret husstandsbackup. Browserflowet er i `tests/browser.cjs`.

## Begrænsninger og næste faser

- Kataloget og retterne er en lille første udgave. Målene på 500 varer og 150 opskriftsskabeloner, verificerede næringsdata, kødgrænser, individuelle portioner, redigerbare holdbarheds- og udbyttemodeller og komponentproduktion mangler.
- Modellen vurderer kendt volumen ved køb og reducerer lager ved opskriftsforbrug. Produktion, optøning, rester, containerplads og husholdningspersoners faktiske brug kræver yderligere hændelsesmodeller. Købsdatoer og brug-senest-datoer afhænger af brugerens registrering.
- Prisregistreringen vælger senest registrerede gyldige tilbud for varen. Der er endnu ingen kvitteringsimport, prisoptimering mellem butikker, rullende lagersimulering eller automatisk tilbudsfeed.
- Køkkenatlas skal udvides med kildebelagte regioner, historik, ingrediens-unlocks og udforskningstemaer. Private noter er klar til præferencer og referencer. Bogudtræk og præferencebaseret rangering mangler.
- Gastro Lab dækker et enkelt smagsforsøg, journal og en legetøjsmodel. Der er ingen proceskalender, komponentproduktion eller validerede risikoprocesser. Model Lab sammenligner kun portionsstørrelser.
- Husstanden gemmes lokalt. Fælles autentificeret lager er et bindende M01-krav, men endnu ikke implementeret.
- GitHub Pages er aktiveret af ejeren og verificeret på HTTPS efter MADLAB-011; se releasebeviset nedenfor.

## Seneste faglige udvidelse

Kilde-, regel- og teknikregistre dækker udvalgte emner fra `research/SOURCES.md`. Katalogvarer har form, roller, smags- og teksturbeskrivelser og tilberedningsmetoder. Motoren kontrollerer form, rolle, enhed, teknik og regel-id ved udskiftning. Regelmærkning vises i opskriften. Frida har normaliseringskontrol, beregning med eksplicit manglende dækning og en licenseret importprocedure. Ingen forskningsdata er importeret. FlavorGraph og GISMo afventer licens- og upstreamkontrol.

Ni lokale tests bestod, inklusive syntetiske testdata for næringsberegning og dækning. Chromium bestod ved 1440 × 1000 og 390 × 844, inklusive udskiftningens faglige mærkning, indkøb, tilberedning, lagerrettelse, eksport/import og offline genindlæsning.

## 2026-12-09 · MADLAB-011 verificeret

- Ejerens MADLAB-010 er færdig. Den gamle deploy-retry (run 47060886716,
  attempt 2) manglede en github-pages-artifact; derfor frisk build i PR #6.
- PR #6 merged efter grøn test-CI. Main release f9d7ad0ff062a4150c02863a951f73998c091295:
  https://github.com/pdamkier-del/madlab/actions/runs/48279206665 — test, build og deploy success.
- https://pdamkier-del.github.io/madlab/ svarer HTTPS 200. version.json returnerede
  præcis release-SHA. Begge live Chrome-flows bestod ved 1440×1000 og 390×844:
  billede, menu, køb, tilberedning, lagerrettelse, eksport/import, reload og offline.
  Isolerede syntetiske browserprofiler; ingen private husholdningsdata uploadet.
- Alle sider viser Lokal tilstand / kun denne browser / ingen fælles synkronisering.
  Dette er ikke en fælles husholdningsrelease eller bevis for PWA-installation.
- Review #3: dokumentrettelse publiceret c2f0df39; medlemskontrol efter lock og før
  receipt-return, plus negative cases for revocation-race og retry efter revocation.
  Ingen backend implementeret. #4's tre integritetsfund rettes separat og er ikke deployed.
- Målepunkt: 09:39:07–10:17:29 UTC = 38m22s samlet for 011 + reviewarbejde, inklusive
  research, tooling, test og publicering; ikke separat CPU-tid. Review #4 er endnu under
  afsluttende test/publicering. Opgaver må ikke tælles dobbelt ved tidskalibrering.
- Næste: 014 PWA/mobil kan udføres uafhængigt. 012/015 afventer reviewaccept;
  backend/adgang/omkostningsramme i 013 er fortsat ejerbeslutning.

## 2026-12-09 · MADLAB-014 PWA-kandidat

- Relativ manifest/scope/startsti til Pages-projektet; 192/512 PNG-ikoner med maskable
  variant samt Apple-touch-ikon. Eksisterende Madlab-farver og wordmark, ingen ekstern font.
- Versionsstyret offentlig app-cache v4; kun allowlistede appfiler, ikke API/auth/exports.
  Offline hash-ruter, fejl under installation og eksplicit brugerinitieret update testes.
  To åbne faner: opdatering bevarer lagret syntetisk lager og genindlæser ikke en anden
  fanes ufærdige formular. Ingen brugerdatasletning ved cacheoprydning.
- Manifest-parser, projektsti og billedstørrelser kontrolleret. PWA-testserver under
  /madlab/ dækker offline, private-cache-eksklusion, fejlet installation og update.
  Den eksisterende browserregression består ved 1440×1000 og 390×844; 9 Node-tests består.
- Fysisk iOS/Android-installation er ikke udført. Appens installationsvejledning
  beskriver Safari/Chrome og at data ikke flyttes mellem enheder ved installation.
- Kandidaten afventer CI og HTTPS-verifikation. Det er stadig lokal tilstand, ikke
  den fælles husholdningsrelease. PR #4's indkøbsændring afventer separat re-review.
