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

- **MADLAB-032 færdig som afgrænset researchkalender**: [SEASON_REVIEW.json](research/SEASON_REVIEW.json), commit bc638c66. 44 redaktionelle DK-profiler (29 grøntsager, 11 frugt/bær inkl. rabarber, 4 urter) og 49 eksplicitte variantlinks, dvs. 49/141 (34,8 %) af katalogets rå/friske kandidater i de tre kategorier. Grønt 34/80, frugt 11/42, urter 4/19; øvrige 92 ID'er er eksplicit ukendte/ikke dækket. Alle 12 måneder har mindst ét dokumenteret sæsonsignal; april har i det konservative udvalg kun lagersignaler, ikke bevis for fravær af friskhøst. Høst, drivhus, lager og uklassificeret sæson er separate felter, øvrige null. SZN02/03 og nye frugt-/urtekilder med konkrete afsnits-/måneds-locatorer og licensstatus pr profil; de afgrænsede selvstændigt sammenholdte faktuelle estimater er ikke en kopieret kildedatabase. Ingen åben licens til systematisk udtræk er dokumenteret, så fuld kalenderimport/redistribution er ikke godkendt; afklar kilde- og brugsrettigheder før bredere produktion. Genhentning bestod kontrol af 44 unikke profiler, 49 unikke gyldige råvarelinks, 12 gyldige månedstilstande pr profil, kilde/locator/licensstatus, dækningsopgørelse og signaler i alle måneder. Faktisk oprindelse, priser, holdbarhed og sikkerhed kan ikke udledes. Ingen produktionskode ændret; MADLAB-033 afhænger fortsat af MADLAB-031, og MADLAB-037 er datakvalitetsgate. Se draft PR #2.

- **MADLAB-040 færdig som forskningskontrakt**: [RECIPE_CONTRACT.md](research/RECIPE_CONTRACT.md) og [RECIPE_VARIANT_REVIEW.json](research/RECIPE_VARIANT_REVIEW.json), commits 6e2c91df og b81c3cf3. Formål, krævede/valgfrie roller, intervaller, ratioer, komponentgraf, udstyr, identitet, dynamiske trin og evidenskontrakt dokumenteret. Ti redaktionelt gennemgåede helretseksempler (seks eksisterende baselines og fire originale udkast), ti konkrete komponentalternativer og ti negative acceptfixtures. Genhentning bestod strukturkontrol af 20 base-/variantgrafer, seks eksakte legacy-behovssummer, enheds-/form-/ID-kontrol, ratio/intervaller, fire valgfrie slots og sæsonreferencer. Negative fixtures er forventede afvisninger, ikke udførte motortests. Ikke køkkentestet eller produktionsgodkendt; ingen valideret sikkerhedstid/-temperatur opfundet. Codex MADLAB-042 afventer 031; forskning MADLAB-043 og 050 er frigivet, når øvrige planforudsætninger er opfyldt. Ingen produktionskode ændret; draft PR #2.

- **MADLAB-041 færdig som smags- og licensreview**: [FLAVOR_RULES.json](research/FLAVOR_RULES.json) og [audit](research/FLAVOR_EVIDENCE_AND_LICENSES.md), commits d1dd6cff/e6f6412f. 10 originale claim-level regler, 7 faglige kilder, fire dimensioner (umami, aroma, tekstur, kontekst), konkrete læste locatorer og afgrænsninger, negative cases; ingen numeriske smagsgarantier. Genhentet kontrol af unikke ID'er, kildereferencer, dimensioner, begrænsninger og score=null bestod. FlavorGraph Apache-2.0, men Recipe1M-adgang begrænset, FlavorDB CC BY-NC-SA, FooDB CC BY-NC, GISMo hoveddel CC BY-NC, uafklarede upstream-rettigheder; HyperFoods udelukket som irrelevant sensorisk evidens. Ingen eksterne grafer, weights eller data importeret. Valgt fallback er originale regler og gennemgåede helretter; fuld juridisk clearance er ikke gennemført, og den er ikke nødvendig for fallback. Ingen produktionskode ændret, ingen app-tests kørt i denne faglige kontrol. MADLAB-044 afventer 043, 045 afventer 042/043, 080 kan nu vælges ifølge øvrige planforudsætninger.
