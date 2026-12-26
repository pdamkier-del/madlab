# MADLAB-126: syntetisk Goma-integration

Kun offline-/mockkandidat. Ingen leverandørkald, OAuth, produktionsdata,
hosted databaseændringer, deployment eller nye udgifter. Feedet er fra som
standard. Det kan kun konfigureres som `synthetic-only`; appens sammensætning
indeholder kun den lokale mocktransport, ingen live-adapter. En injiceret
testfunktion er stadig betroet kode; mode-markøren er ikke en netværkssandbox.
062/063/123 og de eksisterende
fysiske/releasegates er uændrede. Uafhængigt ChatGPT ACCEPT kræves før Done.

## Udgangspunkt og lag

Basis er PR53 `93e21fe5d2b4709ebbffe9cd54a192732f1e4321`, accepteret
offline samling efter125. Adapter, katalogbro og kvotepolitik er kopieret
uændret fra de reviewede moduler til publicerbare `src/`-moduler; en test
kontrollerer byteindhold efter normalisering af linjeskift. Ingen ny solver.

- `goma-evidence.js`: separat versionsstyret provider-evidens og reducer.
- `goma-runner.js`: reserver → varig bekræftelse → frisk adgangskontrol → ét
  mockkald → frisk medlemskontrol → atomisk afslutning. Ingen automatisk retry.
- `goma-planning.js`: særskilt, ikke-bekræfteligt kædeforslag med eksisterende
  ugevalidator. Én eksakt matchet SKU pr. råvare vælges efter indikativ
  enhedspris inden for højst to kæder; ikke en komplet mixed-SKU-optimering.
- Eksisterende `joint-basket.js`: faktiske syntetiske lokale kvalifikationer
  kan supplere manuel evidens i samme heltalspakke-/butiks-/rutemotor.
- `goma-ui.js`: kompakt detaljevisning ved Ugeplan. Ingen fjerde fane.

## Persistens, migration og tilbageførsel

Den eksisterende husstandsprojektion får et valgfrit `goma`-felt, schema v1.
Ældre v1/v2-husstandsbackups uden feltet migrerer uændret og er deaktiverede.
Setup kræver eksplicit syntetisk grant, gennemgået registry, politik og evt.
separat fysisk mockevidens. Setup aktiverer ikke feedet. Ukendt version og
fremmede felter afvises. Normaliserede batches gemmes med stabile
indlæsnings-/request-/sekvens-ID'er; rå transportpayloads gemmes ikke.

Ingen ny SQL-tabel eller hosted migration er nødvendig: eksisterende JSONB,
`madlab_commit`, husstandslås, revisions-CAS og receipts anvendes. Identiske
kommandoer genafspilles uden ny kvote. To klienter med samme revision kan
ikke begge vinde reservationen. Kvote og lease gemmes før mockkaldet. En
genstartet worker genafsender ikke en uafsluttet lease, heller ikke ved nyt
kvotevindue; den kræver afklaring. Opsætning kan ikke nulstille kvote eller
udskifte immutable politik/registry; ændringer kræver senere eksplicit migration.
Edge-grænsen bestemmer klokkeslæt/dato server-side og genbruger den gemte
tid ved receipt-replay. UI udsender aldrig mockkald fra en optimistisk/offline kø.

Syntetisk grant og kvote er husstandsbundet i denne prøve. Et virkeligt
OAuth-grants deling, globale kvoter og rettigheder er ikke verificeret og skal
afklares i063; der påstås ikke provider-kvotebeskyttelse på tværs af virkelige konti.

Fire normaliserede batches er en eksplicit testgrænse, ikke leverandørens
opbevaringstilladelse. Når grænsen nås, afvises nye kald uden at slette historik.
Konflikter bevares, og aggregerede afvisninger behandles konservativt, fordi
adapteren ikke identificerer alle afviste produkter. Ved uafklarede afvisninger
bruges ingen tidligere tilsyneladende sikker pris som fallback. Nyeste
mislykkede eller uafsluttede refresh spærrer også nye provider-forslag, uden
at slette tidligere indlæst historik. Manuel fallback er stadig adskilt. Nyeste
fetch-dag vælges uden at genoplive ældre data. Fremtidige batches bruges
ikke ved en historisk plan. Fysisk kvalifikation genkontrolleres mod katalog,
pakning, kæde, fysisk butik, pris/dato, friskhed, vilkår og multibuy.

Tilbageførsel: slå syntetisk prøve fra; en pending lease forbliver usikker og
allerede opkrævet. Bevar eksport/receipts og brug den nye parser til backups
med provider-feltet. En ældre klient er ikke godkendt til at fortolke den nye
projektion. Den accepterede app er ikke opdateret; der udføres ingen faktisk
rollback eller anden ændring af testappen. Ved fremtidigt kode-rollback skal
operatøren først eksportere og afstemme schema, aldrig slette `goma` lydløst.

## Autorisation og fejl

Samme medlemskontrol før læsning og under husstandslås før commit/replay
som resten af appen. Klienter kan ikke skrive private tabeller eller kalde
service-only commit direkte. Fremmed/revokeret husstand kan ikke læse eller
afslutte kald. Afbrydelse efter dispatch kan koste en kvote uden evidens; det er
tilsigtet konservativt. Leaseudløb, timeout, schemafejl og ukendt kvote stopper
videre kald. 401 stopper autorisation; 429 med eksplicit Retry-After og 503
gemmer begrænset backoff/retry-budget. Fejltekst og credentials gemmes ikke.
Retry er en ny eksplicit handling efter backoff, ikke en baggrundsproces.

## Plan, indkøb og ukendt grundlag

Manuel PriceBook og provider-sporet er adskilt. Kædepris ommærkes aldrig til
manuel eller lokal observation. Kædevisningen viser kun indikative pakkepriser;
samlet bekræftet pris, lokal dækning, afstand, freshness og vilkår forbliver
ukendte. Ukendt er ikke nul. Forslaget har ingen bekræftelsesknap og kan
ikke passere den eksisterende lokale bekræftelsesgrænse.

Kun eksplicitte, selvstændige `synthetic:true` fysiske fixtures kvalificerer en
mockobservation til den lokale kurv. De er ikke bevis for Gomas lokale dækning.
Kvalifikation kræver samme præcise kildeidentitet, nettopakke, pris og datoer,
valgt fysisk butik med rigtig kæde, eksplicit freshness/entitlement/multibuy,
opbevaring og volumen. Ukendt eller konflikt afvises. Resultater og gemt
indkøbsfordeling mærkes Syntetisk Goma-prøve, ikke live.

Eksisterende motor anvender tilbud til faktisk valg af godkendte retter og
individuelle portioner, respekterer låse, stock/stapler, budget og kapacitet,
og enumererer SKU-pakker/butikspar/gangretninger med max to fysiske butikker.
Højst tre forskellige lokale alternativer. Pris, gang og spild forbliver
særskilte; ingen kr/km-vægt eller global optimalitetsclaim. Refresh/forslag
ændrer ikke manuel historik, indkøb, den bekræftede plan eller faktisk lager.
Plan og senere køb/madlavning bruger eksisterende eksplicitte bekræftelser.

## Reproducerbare kontroller

```text
node --test tests/*.test.js
python -m unittest discover -s tests -p '*_test.py'
node review/goma-coverage-oracle.mjs
node scripts/fingerprint-backend.mjs --check
node tools/build_recipe_fixtures.mjs --check
node tools/build_recipe_batch.mjs --check
node tools/build_nutrition_reference.mjs --check
MADLAB_TEST_PGLITE=/path/to/@electric-sql/pglite node tests/backend/goma-sql.mjs
node tests/goma-browser.cjs
node tests/pwa.cjs
```

Browser kræver eksisterende Playwright og evt. CHROMIUM. Windows kan bruge
`scripts/test-browser-local.cjs` med de eksisterende browserfilers stier;
scriptet starter en isoleret lokal server i samme proces. Der installeres
ingen systemsoftware. CI tilføjer låst PGlite0.6.3 som midlertidig testafhængighed
og kører oracle, SQL, alle eksisterende browserpakker og Goma-browserpakken.
Build/deploy er fortsat kun main; denne opgave må ikke merges/deployes.

SQL-kontrollen bruger rigtige eksisterende migrationer/RPC/roller og en
`auth.uid`-testshim, ikke hosted Supabase Auth. Den efterprøver to medlemmer,
fremmed husstand, servicegrænse, konkurrerende CAS, reel database dump/genåbning,
revocation efter dispatch, krypteret eksport og separat gendannelse. Node
udvider den eksisterende pakkeoracle med integreret multibuy/portioner og
validatorchecks. Det beviser ikke global optimalitet eller leverandørdrift.

Ingen hosted/provider/OAuth-test, fysiske telefonprøver, uafhængig accept,
live-freshness, faktiske priser eller driftsvilkår påstås. Se eksakt PR/CI og
`review/MADLAB_126_HANDOFF.md` for de faktisk afsluttede kørsler.
