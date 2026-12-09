# Optagelse af forskningsdata

[Researchregisteret](SOURCES.md) underbygger arbejdets retning. Henvisningerne siger, hvad der er identificeret. Kun gennemgåede resultater med kendt locator må bruges til nye konkrete faglige påstande. Madlabs praktiske opskriftsvalg står som egne kulinariske hypoteser. En idé bliver først en retningsbestemt substitutionsregel efter redaktionel gennemgang af hele retten.

## Versionslåst FCDB6.1-kilde (MADLAB-034)

[Frida-releasekontrol](FRIDA_RELEASE.md) beskriver officiel6.1/v1-workbook, SHA-256, metadata, komplet schema og gentagelig hentning. Dette er kildeingestion;5.5-låsen i produktionen, katalogmatch og næringsvisning ændres ikke. Dokumentations-PDF er ikke redistribueret. Basis/missingness og godkendte fødevarematch afventer035; ukendt schema stopper.

## Frida5.5 (eksisterende produktionskontrakt, ingen aktive datarækker)

1. Hent det licenserede XLSX- eller ODS-dataark fra [DTU's dataudgivelse](https://doi.org/10.11583/DTU.29500682). Registrér filens SHA-256 og den anvendte udgave. Dokumentations-PDF'en har særskilte vilkår.
2. Kontrollér enhed, råvareform, spiselig basis og næringskolonner mod udgivelsens dokumentation. Map kun de fødevare-id'er, der matcher Madlabs katalog. Fortynding, dræn, fordampning og volumen kræver særskilte kildebelagte konverteringer.
3. Normalisér til rækker med `item`, `form`, `foodId`, `release`, `basis: "edible-100g"` og `per100g: { kcal, protein, fat, carbs }`. Brug eksplicit null for manglende værdier. Makroer opgives i gram pr. 100 g spiselig råvare. Energi opgives i kcal pr. 100 g spiselig råvare.
4. Kør `fridaIndex(rows, catalog)`. Den afviser tvetydige maps, ml/stk uden konvertering, uventet udgave og ugyldige værdier. Tilføj eksplicit attribution, ændringsbeskrivelse og link til [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) sammen med hvert offentliggjort udtræk. Test de konkrete rækkers kilde, ingrediensmatch og sum pr. portion, før et udtræk tilføjes i `nutritionIndex`.
5. Kør næringsberegningen og vis kun det næringsfelt, der har komplet dækning. Manglende dækning er ukendt. Repoet har endnu ingen Frida-rækker.

 Den lokale formmodel er redaktionel. Forbedr katalogets formbeskrivelser ved tvetydighed, før et Frida-match godkendes.

## FlavorGraph og andre grafer

Registrér udgave eller commit, artefakt-hash, oprindelige datafiler, hjemmel til brug og redistribution, kilde-id og attribution. Auditér hver upstream-kildes vilkår særskilt fra kode- og artikellicenser. FlavorGraph og GISMo står som afventende. Ingen grafdata redistribueres eller indlæses.

Et godkendt kandidatformat skal have kilderelease, node-id'er, Madlab-id'er, relationens oprindelige type og eventuel original score med dokumenteret betydning. Behold rå og afledte felter separate, og log afviste eller tvetydige joins. Kandidaten vises som observation og kan inspirere en ny afprøvning. Motoren accepterer kun Madlabs gennemgåede opskriftsbundne udskiftninger med form, rolle, enhed, teknik, tilpasningsforhold og faglig mærkning. Hver grafkilde behandles separat under sin egen licens.

## Teknik og sikkerhed

Teknikregisteret har versionerbare id'er, input- og outputtilstand, udstyr, mekanisme, kilderegel og anvendelsesniveau. Forskningsregler har kategori, evidensniveau, kilder, scope og begrænsninger. Uden gennemgang af en primærkildes konkrete påstand oplyses adgangsniveauet eksplicit. Sous vide og fermentering har kun undervisningsopslag. Ingen faglig ny kilde, grafscore eller idealiseret model kan gøre en højrisikoteknik handlingsklar.
