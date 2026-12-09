# PR2 – versionsstyret teknisk handoff

MADLAB-029 · 2026-12-09.

Gennemgået snapshot: [research/seasonal-foundation@99297b90](https://github.com/pdamkier-del/madlab/tree/99297b90d4fa4799e96403337a686b5dea296c1d/research), [PR2](https://github.com/pdamkier-del/madlab/pull/2). Dette er en afstemt, versionslåst overdragelse efter taskens tilladte alternativ, ikke et merge af den aktive forskningsbranch. Senere commits skal vurderes separat. Vi overtager ikke branchens reservation eller kopierer dens historiske STATUS over den aktuelle status.

## Resultat og konkret fund

`research/handoffs/pr2-99297b9.json` registrerer Git-blob-id, SHA-256 og størrelse for kildeartefakterne samt faktisk udførte strukturelle kontroller og Node-referenceprøver. Ni af ti strukturkontroller består; én stopper direkte katalogimport:

| ID | Aktuel produktionsform | Kandidat/review-form | Konsekvens |
|---|---|---|---|
|spidskommen|stødt|tør|Kildens påstand om bevarede legacy-former holder ikke fuldt. Bevar eksisterende produktform og ID ved031; afklar fintmalet/fysisk tilstand mod tør/behandling i et versionsstyret overlay. Ingen automatisk ændring eller nærings-/substitutionsarv.|

Alle22 aktuelle ID'er, navne og enheder er bevaret.649 kandidat-ID'er og649 reviewrækker er unikke, og reviewets første fem felter er bevaret.21 hold_clarification-poster skal fortsat holdes tilbage. Formkonflikten ovenfor findes ud over de21 hold. Antallet628 redaktionelt egnede poster er derfor ikke en tilladelse til blind import. Semantisk synonymi, butikkers aktuelle udvalg og produkternes deklarationer er ikke verificeret af denne tekniske kontrol.

Kontrolværktøjet er læsende og kan gentages mod et separat checkout på præcis den låste commit:

```sh
node tools/audit_research.mjs PATH_TO_PINNED_CHECKOUT research/handoffs/pr2-99297b9.json
```

Det afviser en anden checkout-commit. Exit2 betyder dokumenterede reviewfund; rapporten skrives stadig. Et andet snapshot skal have et nyt review/manifest, ikke en tavs opdatering af låsen.

## Faktisk udførte referenceprøver

Kørt direkte i Node24 mod de låste, separate forskningsfiler. Ingen af dem er importeret i `src`:

| Reference | Beståede syntetiske tests | Hvad bevises ikke? |
|---|---:|---|
|nutrition_reference.mjs|12|Ingen officiel workbook-mapping, menneskelig ernærings-/basisgodkendelse eller integreret appvisning|
|planning_reference.mjs|23|Ingen fuld produktionsoptimering, autentificeret concurrency eller mobil integration|
|component_reference.mjs|24|Ingen valideret fødevareprocedure eller backendautorisation ud fra booleske flags|
|gastrophysics_reference.mjs|29|Ingen råvarespecifik kalibrering, fødevaresikkerhed, holdbarhed eller faktisk køkkenmåling|

Samlet88 referencetests består. Derudover er JSON/TSV-struktur, månedstal og referencer kontrolleret.40 opskriftsbaser og deres materialiserede komponentalternativer refererer til kendte kandidater/former/enheder og acykliske grafer. Seks nuværende opskrifters behovssummer matcher produktet.44 sæsonprofiler og10 pilotprofiler er strukturelt kontrolleret.18 teknikopslag og6 procesgrafer er alle education-only, approved=false og uden validatedProcedure. Ti smagsregler har score=null og kilde/locator.13 køkkenfamilier/34 regioner har kendte kilder og adaptation/fusion-links til40-korpuset. Dette er teknisk konsistens, ikke en ny claim-level faglig, kulturel, juridisk eller praktisk godkendelse.

## Afstemning med den bindende aktuelle plan

- M01 er stadig først: Masterplanv0.2 og SHARED_HOUSEHOLD vinder over ældre forskningsforslag. Henvisninger til “I dag”, separat opskriftsfane eller globalt portionsantal må ikke genindføre flere primære faner. Sæson/atlas/kogebog skal være under Indkøb, Mit køkken eller Ugeplan. Hvert måltid beholder eget portionsantal/stabilt instance-ID. PR8 leverer den lokale v2-cyklus til faglig accept.
- R03's tidligere downloadblokering er løst i PR9/MADLAB-034. Den nye officielle6.1-kilde er versionslåst; web-pilotens fem værdier har stadig ingen verificeret workbook-tilknytning. Ingen automatisk import af webobservationer, frigivelse af ernæringsdata eller ændring af produktionskontraktens5.5-lås.
- MADLAB-031 skal integrere katalog/review-overlay med backup/migration og rette legacy-formafstemningen ovenfor. MADLAB-033/037 skal håndtere sæsonlicens, datakvalitet og runtime-tests. Null i kalenderen betyder ukendt; kalenderen beviser ikke oprindelse, friskhed, pris eller sikkerhed.
- MADLAB-035/036 skal kontrollere basis, missingness, ID-match og konverteringer før næringsudtræk. Ml/stk og familiemedlemskab giver ingen automatisk masse- eller næringskonvertering.
- MADLAB-042/045/046 skal implementere graf/variantkontrakt og positive/negative runtime-tests. Redaktionelt review og forventede negative cases i JSON er ikke udførte motortests. De40 skabeloner er ikke nye aktive appopskrifter;150+ kræver særskilt arbejde.
- FlavorGraph/GISMo/øvrige upstream-grafer er fortsat på hold efter forskningspakkens egne vilkår. Ingen kode/data/model/embedding importeres ved dette handoff. Eksakte releases og rettigheder skal afklares, før senere brug.
- Teknik/proces/modeller er undervisning og syntetisk regnskab. MADLAB-083/085/086 skal håndtere faktisk procedure-/udstyrs-/sikkerhedsreview. Booleske synthetic gates eller ideelle varme-/diffusionsmodeller er ingen sikkerhedsvalidering. Brugerens faktiske udstyr er ikke antaget.
- Atlaslinks er beskrivende kulturel kontekst. Traditionelle ret-eksempler er ikke validerede opskrifter. Ingen klik må ændre faktisk lager eller love feasibility; brug den faktiske validator senere i071–074.

## Hvad er ikke gennemført?

Ingen produktionsartefakt aktiveret, ingen blind import/merge, ingen ny cloudressource eller privat fil, ingen genpubliceret kildebog/media. Forskningspakkens individuelle kildepåstande er ikke genvalideret her, og denne rapport udvider ikke dens rettigheder eller adgangsniveau. Ingen køkkenforsøg, fuldt historisk/sensorisk review eller risikofyldt procedure er godkendt. STATUS/portfolio registrerer implementeringen som leveret til faglig accept, ikke done.
