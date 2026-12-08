# Status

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
- Husstanden gemmes lokalt. Privat fælleslager er en senere fase og kræver autentificering og sikkerhedsdesign.
- GitHub Pages-workflowet ligger i repositoryet. API-aktivering returnerede HTTP 403 (integrationens rettigheder). Først efter aktivering og en vellykket deploy kan den offentlige adresse verificeres.

## Seneste faglige udvidelse

Kilde-, regel- og teknikregistre dækker udvalgte emner fra `research/SOURCES.md`. Katalogvarer har form, roller, smags- og teksturbeskrivelser og tilberedningsmetoder. Motoren kontrollerer form, rolle, enhed, teknik og regel-id ved udskiftning. Regelmærkning vises i opskriften. Frida har normaliseringskontrol, beregning med eksplicit manglende dækning og en licenseret importprocedure. Ingen forskningsdata er importeret. FlavorGraph og GISMo afventer licens- og upstreamkontrol.

Ni lokale tests bestod, inklusive syntetiske testdata for næringsberegning og dækning. Chromium bestod ved 1440 × 1000 og 390 × 844, inklusive udskiftningens faglige mærkning, indkøb, tilberedning, lagerrettelse, eksport/import og offline genindlæsning.

## 2026-12-08 · Forskningsbranch (ikke integreret i main)

- **MADLAB-030 færdig som katalogreview**: [INGREDIENT_REVIEW.tsv](research/INGREDIENT_REVIEW.tsv) og [reviewrapport](research/INGREDIENT_REVIEW.md). Alle 649 kandidater i 18 kategorier gennemgået; 610 fødevareposter og 18 husholdningsposter redaktionelt egnede, 21 poster holdt til afklaring. 22 legacy-ID'er og enheder uændrede. Genhentet resultat kontrolleret for 649 unikke ID'er, identiske oprindelige felter, gyldige familiekoder/status, 13 kolonner, non-food-basis og nøjagtige aliaskollisioner (0). Katalogegnethed er ikke verificeret butikstilgængelighed, næringsmatch eller substitutionsgodkendelse. Ingen produktionskode ændret. Commits e8012a78 og 838ac617; draft PR #2. Codex-opgave MADLAB-031 afventer fortsat MADLAB-029/016; ernæringsmatch MADLAB-035 afventer MADLAB-034. Næste uafhængige researchopgave MADLAB-032 eller 040.
