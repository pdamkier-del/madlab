# Lagerhændelser og peak-plads · MADLAB-051

Grundlag: accepteret MADLAB-050, `research/PLANNING_FOUNDATION.md` påd8d6b08a (identisk med researchhead99297b90). Forskningsbranch ændres ikke. Dette implementerer lager-/kapacitetsdelen;052 har daglige individuelle faste behov,053 planlægningsoptimering og064 fulde procesgrafer. Ingen personlige behov, kapaciteter eller holdbarhedstider antages.

## Faktiske hændelser

Eksisterende command-id/revision/receipt-grænse og server actor/tid bevares. Køb og delkøb, faktisk tilberedning med individuelt portionsantal, kompensations-undo, kassation og lagerrettelse opdaterer fortsat ét atomisk snapshot. Lagerrettelser bevarer ekstra metadata og planlåse; de nye events gemmer før/efter-parti og kapacitetsgrundlag. Afkrydsning og planvalg ændrer fortsat intet faktisk lager. Genbrug af et command-id anvender ikke effekten igen.

`lot-open` registrerer faktisk åbning. `lot-transfer` registrerer flytning/frysning/optøning; en delt beholder flyttes samlet med `container-set`. Mængde, kostbasis og eksisterende datomærker bevares ved flytning. Ingen handling beregner ny sikker holdbarhed. Åbning, frysning og optøning efterlader tilstanden uafklaret og udelukket fra automatisk allokering. Almindelig mængderettelse kan ikke ophæve dette. Fjernes en tidligere kendt datomærkning, kræves også afklaring. Faktiske oplysninger kan registreres uden at modellen påstår, at processen var sikker.

En særskilt ren `assess`-operation i simulatoren kræver en **serverkodeleveret**, gennemgået og anvendelig procedureregistrering. Event-payload kan ikke levere en betroet procedure. Der er endnu ingen virkelige godkendte åbne/frys/optø-/restprocedurer i den nye registry; denne operation er ikke åbnet som browser-API eller UI-knap. Kun tydeligt syntetiske testprocedurer bruges i tests. Uafklarede partier kan derfor ikke godkendes til automatisk brug gennem denne leverance. Verificerede praktiske procedurer hører til de relevante fødevaresikkerhedsopgaver; der påstås ingen generel fødevaresikkerhedsgodkendelse.

Rester fra faktisk tilberedning er særskilte partier med eget ID, bevaret måltidsinstans/historie og uafklaret eligibility. De bliver ikke automatisk sikkert spiselige ved mængderettelse. Simulatorens produktionshændelse bevarer input-parent-id'er, afviser dobbelt udtag/enhedsmismatch og efterlader output med uafklaret sikkerhed og værdi. Den tildeler ikke ukendt udbytte en opfundet kost/næring. Fuld masse-/udbytte-/værdiallokering og operationelle procesgrafer er senere opgaver; ingen ny automatisk produktionsfunktion påstås i UI.

## Mængder, datoer og FEFO

Fysiske mængder regnes i hele milliontedele af katalogets g/ml/stk (højst seks decimaler og1e9 i basisenheden). Input med højere præcision afvises frem for at afrundes tavst. Udtag kan ikke skabe negative partier, og gentagen decimal-subtraktion kan ikke efterlade binære støvrester. En eksplicit lot-enhed/basis skal matche det registrerede produkt; ingen implicit ml↔g eller rå↔tilberedt konvertering.

`useBy` er en hård sidste anvendelsesdato. `bestBefore` er en separat kvalitetsdato; efter den kræver automatisk allokering en dateret egen kvalitetsvurdering. Den vurdering kan ikke tilsidesætte sidste anvendelse eller uafklaret processtatus og er ikke en videnskabelig sikkerhedstest. Åbningsdato ligger ikke før anskaffelse. FEFO bruger relevant kendt dato, dernæst anskaffelse og stabilt id. Ukendt datomærke er ikke en sikkerhedsberegning. Legacy råvarepartier bevares; ingen automatisk omklassificering af gamle brugeroplysninger til verificerede sikkerhedsdata.

## Plads ved hvert eventpunkt

`volumeAt` adskiller kendt plads, ukendte volumener, manglende zonegrænser og kendte overskridelser. Summen kan ikke kapacitetsgodkendes med ukendt volumen eller manglende relevante grænser. Kendt del alene kan afvise ved overskridelse. Dette er alene en kapacitetsvurdering, aldrig fødevaresikkerhed eller samlet plan-feasibility.

Et almindeligt parti kan have lineær indholdsvolumen og særskilt fast emballage med kilde/estimat. `containers` er et valgfrit v2-felt med beholder-id, zone, ydre liter, navn og oplyst grundlag. Partier i samme beholder tæller den ydre plads én gang; beholderen fylder fortsat, når den er tom. Fjernelse kræver, at ingen partier stadig er knyttet til den. Flytning flytter hele beholderen og dens partier. Delte beholdere kan ikke være i flere zoner samtidig.

Alle faktiske commands får kapacitet før/efter som eventproveniens; nye kendte overskridelser afvises før commit. En korrektion/kassation kan reducere en allerede registreret overskridelse uden at den fejlagtigt erklæres løst. Simulatoren behandler planlagte lagerhændelser deterministisk efter lokal dato, sekvens og stabilt id og kontrollerer både start og hvert eventpunkt. Et køb kan ikke accepteres alene fordi senere forbrug får slutlageret til at passe. Produktion beholder pladsen for tomme inputbeholdere sammen med outputbeholdere. Ved fejl returneres den uændrede starttilstand, afvist event og observeret kendt peak; ingen delvis simulering må committes.

## Visning og persistens

Mit køkken har underordnet “Plads og beholdere”, kilde-/estimatfelter, separate datomærker og registrering af faktisk åbning. Ingen ekstra primær fane. Ukendte volumener og manglende grænser vises uden falsk godkendelse. Feltudvidelserne er valgfrie i v2; eksisterende backupdata og serverens tomme v2-state bevares. Ingen SQL-tabeller eller schema-migration er nødvendig. `parseBackup` validerer ekstra metadata, enheder, datoer og beholderbindinger; eksport/import og privat backup bevarer dem. Gamle receipts genanvendes uændret.

## Testafgrænsning

`inventory.test.js` har ni syntetiske testgrupper for decimalbevarelse, transient købstop, delte/tomme beholdere, produktionspeak, transitions/ugyldig godkendelse, bedst-før kontra use-by, ukendt volumen, parent-/enhedskontrol, replay, før/efter-historie, låse og backupmetadata. `inventory-browser.cjs` tester reelle formularer ved1440/390px og indgår i CI. `inventory-api.mjs` tester nye commands mod rigtig godkendt syntetisk HTTPS-backend med to medlemmer og fremmed husstand. Se daterede rapporter/STATUS for faktisk beståede kørsler; kode alene er ikke bevis.

Kun syntetisk0kr Frankfurt-test. Ingen private data, betalt drift, fysisk fødevaresikkerhedstest eller uafhængig056/020-accept påstås. M01's tidligere konkrete HTTPS-evidens bevares i sin egen rapport; inventory-report er særskilt udviklingsbevis.
