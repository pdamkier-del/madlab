# Status

## 2026-12-08 · MADLAB-015 lokal lagerstatus og liste til review

- Fire statusser, automatisk genkøbsbehov ved Løbet tør og ét-trins fortrydelse.
  Status opfinder ingen mængder; tomme/fraværende varer udelukkes fra planlægning
  uden at slette historiske partier. Kun bekræftede køb tilfører faktisk lager.
- Manuel liste uden madplan; egne varer inklusive non-food, mængdeoverride, noter,
  butik, deduplikering, checkoff og delkøb. Samme købs-ID kan ikke tilføre lager to gange.
  Manuelle poster og noter overlever replan. Gamle v1-backups får tomme standardfelter;
  nye shopping-felter valideres og bevares i backup. Arbejdsplaner nulstilles ved import.
- 16/16 Node-tests bestod. Eksisterende browserflow og nye status-/listeflow bestod
  begge ved 1440×1000 og 390×844 uden JS-fejl/horisontalt overløb. Offline regression,
  køb, tilberedning og JSON-import indgår i det eksisterende browserflow.
- Shell-cache er v3 og indeholder det nye domænemodul. Ingen backend, login,
  tværenhedssynkronisering eller deployment påstås; dette er en lokal forbedring.
- Faktisk implementation/test: 16:17:38–16:27:39 UTC = 601 sekunders sessionstid.
  Research/reservation/ADR og publicering måles særskilt; ikke CPU-timer.
- Revideret foreløbigt M01-restskøn: 4–10 timers agentarbejde til implementation,
  integration og teknisk test plus review, adgangsopsætning og fysisk test. Lav
  sikkerhed: kun én dokument- og én lokal UI-opgave er målt, og sessions er ikke
  timer. Auth/RLS, konflikt- og restoretest kan udvide skønnet. 18/12 er fortsat
  betinget af 010/013 og uafhængig QA/fysisk accept, ikke en leveringsgaranti.
- Næste tekniske gren: 014 PWA/mobil. 016 afhænger af accepteret 012 og 015.
  Opgaven er til review, ikke markeret done eller frigivet til fælles brug.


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
- Husstanden gemmes lokalt. Privat fælleslager er et bindende M01-releasekrav efter
  docs/SHARED_HOUSEHOLD.md; det kræver stadig implementeret autentificering og
  sikkerhedstest. ADR 006 er kun beslutningsgrundlaget.
- GitHub Pages-workflowet ligger i repositoryet. API-aktivering returnerede HTTP 403 (integrationens rettigheder). Først efter aktivering og en vellykket deploy kan den offentlige adresse verificeres.

## Seneste faglige udvidelse

Kilde-, regel- og teknikregistre dækker udvalgte emner fra `research/SOURCES.md`. Katalogvarer har form, roller, smags- og teksturbeskrivelser og tilberedningsmetoder. Motoren kontrollerer form, rolle, enhed, teknik og regel-id ved udskiftning. Regelmærkning vises i opskriften. Frida har normaliseringskontrol, beregning med eksplicit manglende dækning og en licenseret importprocedure. Ingen forskningsdata er importeret. FlavorGraph og GISMo afventer licens- og upstreamkontrol.

Ni lokale tests bestod, inklusive syntetiske testdata for næringsberegning og dækning. Chromium bestod ved 1440 × 1000 og 390 × 844, inklusive udskiftningens faglige mærkning, indkøb, tilberedning, lagerrettelse, eksport/import og offline genindlæsning.


## Sessionsmåling ved 2026-12-08 16:48:25 UTC

- Samlet observeret forløb siden 16:08:40 UTC: 2.385 sekunder = 39 min. 45 sek.
  Inkluderer research, opsætning, fejlretning, lokal test, koordinering og publicering.
  Afsluttende status-/planopdatering ligger efter dette checkpoint.
- 012/koordinering: 16:08:40–16:17:38 (538 s). 015 inklusive publiceringsarbejde:
  16:17:38–16:48:25 (1.847 s). De tidligere korte checkpoints er delmålinger,
  ikke den samlede opgavetid. Ventetid er inkluderet; CPU-tid er ikke målt.
- Leverancer: ADR-review PR #3 og lokal lager/liste PR #4 (oven på #3).
  Formelt accepterede/merged opgaver i sessionen: 0. Begge afventer accept.
- PR #3 CI test success. PR #4 CI kørte ved sidste aflæsning; lokal validering
  består af 16 Node-tests og fire viewport-flowkørsler (to flows × to størrelser).
- Restskøn 4–10 timers agentarbejde fastholdes foreløbigt, eksklusive ejer-/reviewventetid
  og fysisk telefonprøve; mål 18/12 er fortsat betinget. Kalibrér igen efter 014/016
  og første faktiske RLS-/synkroniseringstest. Næste afgrænsede M01-opgave er 014.

Afsluttende målepunkt 16:55:15 UTC: samlet 2.795 s (46 min. 35 sek.) siden
16:08:40; inklusive planvalidering, reservation-formatrettelse og remote readback.
Begge PR'ers CI-test er nu success; build/deploy er korrekt skipped på PR-grene.
Planens 232 opgaver validerer med seneste engine.validate efter ændringen.
Metadataopdateringer efter dette målepunkt er ikke medregnet. 0 opgaver er formelt
accepteret/merged; 012 og 015 leveret til review. Ingen ændring af øvrige projekters
reservationer eller automatiseringer. Resterende M01-skøn fastholdes på 4–10 timers
agentarbejde med lav sikkerhed, plus godkendelser og fysisk test.

## 2026-12-09 · Reviewfund PR #4 rettet, afventer re-review

- R1: uafklarede lot-ID'er holdes uden for planlægning efter Løbet tør/Ikke på lager.
  Køb eller skift til På lager genaktiverer ikke gamle partier. Kun eksplicit
  bekræftet lagerrettelse frigiver det enkelte parti. Historikken slettes ikke.
  Ældre shopping-backups migreres konservativt, og UI mærker uafklarede partier.
- R2: suppression gælder kun et genkøbsbehov fra lagerstatus; beregnede planbehov
  skjules aldrig. Test både fjernet genkøb og køb med tidligere ukendt mængde.
- R3: køb ændrer fulfilled adskilt fra planens basket. Et 200g køb mod beregnede
  500g bevarer synligt behov på 300g; mindre override forklares i UI og testes ved replan.
- R4: browseren kontrollerer faktisk isChecked() efter to successive delkøb,
  og tester R1 gennem rigtig UI inklusive individuel lagerrettelse.
- 19/19 Node-tests; begge nye Chrome-flows ved 1440×1000/390×844 bestod.
  Eksisterende madplan/køb/tilberedning/backup/offline-flow bestod begge størrelser.
  Ingen backend eller migration af private produktionsdata. Alle fixtures syntetiske.
- Main har nu separat verificeret MADLAB-011-release; denne PR er ikke deployed og
  skal re-reviewes før merge. Aktuel main-STATUS har releasebeviset fra PR #6.
