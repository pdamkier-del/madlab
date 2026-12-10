# DTU FCDB 6.1 – låst kilde og schema

MADLAB-034 · 2026-12-09 · Kildeingestion, ikke produktionsimport.

Den officielle [version1-udgivelse](https://doi.org/10.11583/DTU.32312844.v1) er hentet fra DTU/Figshare. Valget6.1 følger den nyere researchpakke i PR2; den eksisterende5.5-lås i `src/nutrition.js` ændres ikke. Ingen fødevarematch, proxy, portionsværdi eller kcal-felt aktiveres af denne opgave.

## Reproducerbar hentning og kontrol

Kræver kun Python3's standardbibliotek. Kør fra repoets rod:

```sh
python tools/frida_release.py fetch --cache .research-cache/frida --report .research-cache/frida/verified.json
python tools/frida_release.py verify --file .research-cache/frida/FCDB_6.1_Dataset.xlsx
python -m unittest discover -s tests -p '*_test.py'
```

`research/releases/fcdb-6.1.lock.json` låser artikelversion, fil-id, endelig offentlig download-URL, filstørrelse, officiel MD5 og lokalt beregnet SHA-256. En eksisterende forkert fil afvises. Ny download valideres før atomisk omdøbning; delvise filer fjernes ved fejl. Ingen automatisk fallback til et uverificeret datasæt eller ændret release. `verify` kontrollerer filen før ZIP/XML-læsning og sammenligner hele det observerede schema med det versionsspecifikke manifest. Ændrede ark, headers, rækkeformer, celletyper, udvalgte parameter-id'er/enheder eller formler stopper arbejdet. Nye locks kræver eksplicit kilde-/schemareview.

Originalfilen er12591387 bytes, fil-id65016537. SHA-256:

```text
aba52ade9dd75f085954ca5561f001efb58e4b37d412b135622fd34d77f45c09
```

Hentet to gange uafhængigt (PowerShell og Python-CLI); begge matcher SHA-256 og Figshares MD5. Originalen forbliver uændret i lokal cache. Den rå12MB-workbook distribueres ikke i denne PR og indgår ikke i Pages-builden.

## Observeret schema

Fuldstændige cellelocatorer/headerfelter og observerede typer findes i `fcdb-6.1.schema.json`. Rækketallene nedenfor er XML-rækker inklusive headers og eventuelle formaterede blanke rækker; de er ikke påståede antal analyser.

| Ark | XML-rækker | Indgang til senere import |
|---|---:|---|
| Readme |20| Versions-/DOI-/datasetlicensmarkører kontrolleret |
| Data_Table |1394| Fire header-rækker: dansk navn, engelsk navn, enhed, parameter-id. Første fødevare i række5. A/B er navne, C FoodID; D og frem næringsparametre |
| Data_Normalised |144247| FoodID, ParameterID, ResVal, Min/Max/Median, NumberOfDeterminations, Source og SourceFood; komplette headers i manifestet |
| Food |1391| FoodID i C, navne, taksonomi, FoodEx2/LanguaL, fødevaregruppe |
| FoodGroup |169| Kildens stavemåder bevares, herunder ParantFoodGroupID og Hieraky |
| Parameter |231| ParameterID, navne, Unit, EuroFIR- og øvrige identifikatorer |
| Source |503| SourceID, referencefelter, URL og bibliografiske data |

Observeret i `Parameter!A4:K13` og krydshenvisning i `Data_Table!F1:O4`:

| ID | Kildens engelske navn | Unit | Bemærkning |
|---|---|---|---|
|356|Energy (kcal)|kcal/100 g|Adskilt fra deklarationsenergi359|
|218|Protein|g/100g|Adskilt fra protein fra aminosyrer og deklarationsprotein317|
|141|Fat|g/100g|Kildens fedtparameter|
|172|Available carbohydrates|g/100g|Adskilt fra carbohydrate by difference170 og deklarationskulhydrat318|
|168|Dietary fibre|g/100g|Selvstændigt felt|

Parametrenes rå EuroFIR MatrixUnit-værdi erW. Spiselig basis, definitioner, missingness/qualifiers, dræn/rå/tilberedt form og konkrete katalogmatch kræver den separate dokumentations-/matchgennemgang i035. Kildens tekst `NULL` optræder fx i `Data_Normalised!I2:L2`; det er ikke numerisk0. Den strukturelle læser bevarer rå tekst/tom streng/numerisk XML-type og laver ingen automatisk omregning, fuzzy match eller erstatning med nul. En generel næringsnormalisering er ikke leveret her.

## Attribution og adskilte vilkår

Langwagen, M., Jakobsen, J. & Poulsen, A. (2026). *The Danish Food Composition Database, version6.1, May2026*. National Food Institute, Technical University of Denmark. [Versioneret DOI](https://doi.org/10.11583/DTU.32312844.v1).

DTU's landingsside angiver XLSX/ODS som [CC BY4.0](https://creativecommons.org/licenses/by/4.0/); workbookens Readme!A11/B11 angiver også datasetlicensen. Denne PR udtrækker schema-/parametermetadata og registrerer kontrolbeviser; originalfilen er ikke ændret. Dokumentations-PDF'er er særskilt copyright DTU2026, er hverken hentet, gennemgået eller redistribueret i denne opgave. Den generelle licens på landingssiden må ikke bruges til at ophæve de individuelle PDF-vilkår.

## Afgrænsning og næste gate

Tre deterministiske Python-tests dækker byte-/hashændring, ukendt header/enhed og release-/licensgrænser. Faktisk originalfil er kontrolleret ende-til-ende, og en anden download har samme hash. Testen i CI bruger ingen netværksdownload. Der er ikke kørt Excel-/LibreOffice-recalculation eller ændret styling/formler i kildefilen.035 skal gennemgå basis, match og kvalifikatorer, og dernæst kan036 teste et godkendt næringsudtræk. Indtil da er produktionsdata stadig uaktiverede og manglende værdier ukendte.

## Genverifikation og integrationsafstemning10December2026

ChatGPT har afgrænset fagligt accepteret kilde-/schemalåsen påPR9@7b3c2b5a med forbehold om frisk integrationstest og uden godkendelse af senere fødevare-/basis-/proxy-/næringsmapping. Den officielle låste fil er nyhentet10/12 til separat lokal cache og fuldt genverificeret:12591387bytes, SHA256aba52ade9dd75f085954ca5561f001efb58e4b37d412b135622fd34d77f45c09, officieltMD5 og alle7ark/schema/parametermetadata matcher.3 Python-tests består. Ingen dokumentations-PDF hentet/redistribueret eller næringsværdi aktiveret. Produktionslåsen5.5 bevares til035/036. Seneste main-STATUS/øvrige hemmeligheds-/cache-ignorefelter og browserregressioner bevares under afstemning; Python-check tilføjes iCI. Frisk integrations-CI kontrolleres før034 done.035 tilhører ChatGPT.
