# Status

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
