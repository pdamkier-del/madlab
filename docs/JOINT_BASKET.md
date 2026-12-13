# Samlet ugevalg, manuelle butikskurve og gangafstand

MADLAB-122, separat kandidat fra accepteret121@ace2d442. Ingen deployment.

## Kontrakt og datagrundlag

Kun allerede teknisk og husstandsgodkendte opskrifter, med særskilte portioner og eksisterende låse/ønsker. Opsæt private fysiske butikker/matrix i Husstand. I Økonomi registreres normal SKU og manuel observation; den valgfrie local-struktur angiver storeId, zone, useBy, litresPerPack og eventuelt multibuy {count,priceCents}. Tomme værdier for pris/volumen/udløb er ukendte; ingen adresse eller privatindhold i repo. Kildeoplysningerne er brugerens manuelle kontrol, ingen feed/GPS/netværksverifikation.

Priser pr fysisk butik/SKU vælges kun blandt observerede og datogyldige priser under faktisk medlemsstatus. Nyeste gyldige explicit unknown erstatter ældre kendt pris inden for samme fysiske scope. Kædeobservationer uden lokal bekræftelse medtages ikke. Form og enheder kommer fra accepteret061 SKU-kontrakt; GTIN/kildeintegration opfindes ikke. Mængdetilbud gentages for hele grupper; resten til enkeltprisen, og den billigste af gruppetilbud og tilsvarende antal enkeltpakker bruges. Ukendt enkeltpris bliver ikke nul.

## Søgning og uafhængig kontrol

Bounded DFS over opskriftskombinationer, hver en/tobutikssubset, SKU-heltal og begge turretninger. Normalt max1000komplette valideringer/20000besøgte noder fra eksisterende request; grænser vises, ingen global optimalitet. Pakningsfeltet er begrænset til behov plus største pakke/hel mængdetilbudsgruppe;0–1e6af hver SKU,100købslinjer, eksisterende100SKU/1000observationer/20butikker. Dette er en eksplicit afgrænset søgning, ikke certificeret fuld prisoptimering i store instanser. Rute og exact SKUs reconstrueres uafhængigt af gemte klienttotaler før confirmation.

Ugevalidatoren simulerer alle faste behov først, FEFO, manuelle maxbehov/targets og hver dateret kapacitetspeak. En aggregeret indkøbsrække er kun projektion: separate proposedLots bevarer hver SKU's udløb, zone, pakningsvolumen og pris. Ingen blanding skjuler tidlig udløbsdato eller taber kildepartier. Eventuelle modstridende request-købsfakta afvises, ikke lempes. Fysisk sikkerhed bliver aldrig certificeret af solver.

Målt projected edible waste minimeres først i det undersøgte felt; ukendt datadækning holdes særskilt fra målt0. Inden for samme klasse vises Pareto cash/distance, højst3distinctalternativer. Kompromis er midterste gangafstandsrang i Pareto-listen, ikke skjult monetarisering. Besparelse vises kun relativt til korteste faktisk validerede, viste alternativ under samme krav/dataklasse. Identiske menuer/kurve deduplikeres og rute vælges ved faktisk directed distance. Ufuldstændig/ikke egenkontrolleret matrix og ukendt pris ligger kun under afklaring, kan ikke blive kontrolleret confirmation.

## Persistence og actual flow

joint-week-confirm bruger eksisterende household reducer og authorization/CAS/receipt/outbox, serverafledt approvals og runtime context. Gemmer whole-package projection og privat SKU/ruteproof i optional weekly.joint uden SQLschemaændring. Backup validerer datoer/legs/status/pakningssummer mod confirmedBasket. Beskytter gamle backups uden joint/localfelter. Planvalg ændrer aldrig actualstock. Indkøb grupperes i eksisterende side; køb registreres fortsat eksplicit som faktiske mængder/priser/opbevaring, ikke automatisk fra forslag. Planens historiske proof bevares efter partialpurchase/cooking/undo/repricing/matrixændring; ændringsnotice kræver en ny beregning for aktuelle budget/distance/kapacitetsclaims.

## Beviser og begrænsninger

250Node/3Python,12små uafhængige pris-oracles plus målrettet multibuy/rute/unknown/hardgate/backup/inventory-purchase-cook-undo. Isoleret sync lostresponse/restart/conflict.9isolerede PostgreSQL checks i tests/backend/joint-basket-sql-report.json; auth.uid-harness, ikke ægte SupabaseAuth/hosted122. Browser390/1440 faktiske prisformularer, preview/confirmation/groupedshopping/offline uden eksterne kald. Eksakt CI supplement i PR. Ingen livefeeds/nyprovider,063afventer062; ingen hosted/private/telefonaccept,123uafhængigQA bevares.

Se STATUS.md for faktisk tidsmåling og målehul; nedre grænse er ikke fuld arbejdstid.

## Dated assignment review correction

# MADLAB-122 P1 dated assignment correction · 2026-12-13

ChatGPT review7676098670 requested changes on a8f2ccaf. Reproduced exact dated two-meal fixture in the actual runtime module: exhaustive2 candidates, equal200ore/200m, old implementation returns100g waste while swapped dated assignment is feasible0g. Regression failed before correction (100 !== 0), passed afterward.

Candidate and search-dedup identity now retain slotId, model date, exact candidateId and portions in request order, plus source SKU basket. Different dated allocations, variants or slot preferences cannot merge by sorted base recipe set. Opposite walking orders may still merge only for this identical assignment and basket, retaining the shorter known tour. No ranking/schema/authorization/stock/UI or deployment change.

Actually252Node+3Python, source compilers/fingerprint/diff checks,9isolated PostgreSQL/RPC/encryptedbackup/separate9migrationrestore checks rerun at fingerprint ed69f290161ffa7b0e82f84d742fd108030aa198de41ebe504a2ab68b3a7d4bd. Targeted real browser price/choice/preview/confirmation/groupedshopping/offline/no-external-requests passed390/1440. New regressions cover exact counterexample, reversed dated slot order, reversed candidate search order, measured-vs-unknown edible waste at identical cash/walk (8 cases), and both asymmetric tour choices with no identical dated-plan duplicates. SQL remains auth.uid harness, not hostedSupabaseAuth. Full exact remoteCI pending at this checkpoint.

Measured continuous work/test window16:38:59–16:42:18UTC=199s;122documented minimum now562s, cumulative minimum83376s. Earlier measurement gap remains excluded; later metadata/CI wait excluded. Remaining estimate6–20activeh incl overlapping M01rest1–4h and122review/rework1–4h, low confidence plusQA/owner/physical/pilotwait.

122in_progress pending independent re-review,123/063/062 and physical021 gates unchanged. Existing testapp8de/Edge29 unchanged; no deployment/mainmerge/newprovider/feed/private data/expense.

