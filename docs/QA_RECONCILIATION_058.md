# MADLAB-058 — QA-korrektion af kurv og egne opskriftsdetaljer

Kandidat fra accepteret055a0be476, frigivet af056-evalueringen. Ingen release, hosted-verifikation eller private data. Den kopierede review/QA056_REPORT.md bevarer den uafhængige evaluering og dens scope.

## QA-058-A: én bekræftet pakningskurv

Ugeforslagets konstruktion og materialiseret kontrolleret plan bruger samme rene combinedShoppingNeeds: faktisk lager og faste reservationer/targets først; tilbageværende manuelt ønske kombineres med beregnet mangel via max, aldrig sum. Mængder afrundes med heltals-mikroenheder til hele købspakker. Den uafhængige validator er fortsat separat og genkontrollerer hele den indsendte plan: godkendelser/teknisk udvalg, inputs, budget, opbevaring, kapacitet, datoer, mål og tilstrækkelig forsyning. Ændrer ikke objektiv, tidspris, kildefakta eller eligibility.

Efter genvalidering skal week-confirm bevise eksakt lighed af item/pack/count/priceOre mellem forslag og materialiseret kurv. Enhver afvigelse afvises atomisk. Faktisk lager ændres ikke. Den valgfri plan.weekly version1 gemmer original kurv, requests/constraints med de bekræftede instance-ID'er, bekræftelsesrevision og changed-flag i eksisterende version2 JSONB-projektion. Ingen SQLmigration. Schema, pris/kvantum, requestrevision og uændret kurvparitet kontrolleres ved backup-import. Dette er konsistenskontrol, ikke kryptografisk attest af en brugerredigeret backup.

Indkøbslisten for denne kontrollerede plan bruger den samlede pakningskurv som standard, ikke et mindre manuelt override. Det oprindelige ønske, note og butik bevares og vises særskilt; ikke-food medtages i indkøb, aldrig i madens næring. Ukendt manuel mængde er ukendt, ikke nul eller automatisk certificeret. Ældre/eksplicit manuelle planer uden weekly-metadata beholder deres eksisterende overridepolitik og advarsel; de promoveres ikke til kontrollerede kurve.

## Faktiske køb og ændrede antagelser

Delkøbsformularen er fortsat eksplicit registrering af faktisk mængde/opbevaring/pris. Et køb på250g af en bekræftet1000g-kurv giver750g tilbage, uden automatisk nyt helt-pakke-køb og uden opfundet prorateret pris. Fulfilment tælles én gang, samme event-ID kan replayes uden nyt lager. Oprindelig wish/notes er bevaret, indtil ønsket er opfyldt/fjernet efter eksisterende semantik.

Ved lager-/label-/pris-/offer-/manual-/kapacitets-/udstyrs-/periodeændringer genberegnes restbehov fra aktuelt faktisk lager og tilbageværende manuelt ønske. Fulfilment normaliseres én gang, så køb ikke både fratrækkes lager og listen igen. Original bekræftelseskurv bevares. changed bliver true; faktisk køb markerer også ændrede forudsætninger. UI siger udtrykkeligt, at tidligere budget-, kapacitets- og datokontrol ikke certificerer den reviderede liste. Nyt ugeforslag kræves for en ny planvalidering; genåbning bevarer tidligere hårde constraints og købsfakta. Default batch-køb efter ændring kræver en særskilt, tydelig bekræftelse af faktisk gennemført køb uden ny planvalidering. Faktisk registreret lager kan have ukendt pris/volumen; det må ikke blive en skjult certificering.

Eksempel: beregnet500g og manuelt750g i500g-pakker giver1000g i forslag, gemt kurv og standardliste,40kr i det syntetiske priseksempel. Efter faktisk250g-delindkøb står750g tilbage. Efter eksplicit label-/lageropdatering genberegnes med250g faktisk lager og500g tilbageværende manuelt ønske: ny standard500g, ændret estimat. Ny uafhængigt valideret ugeplan kan derefter bekræfte500g/20kr. Kvitteringens faktiske pris og forbrugsværdi er ikke automatisk de foreløbige tilbudspriser.

## QA-058-B: egne versioner er tydelige

Egen opskriftsdetalje viser eksplicit ukendt næringsestimat for den valgte version og portionsstørrelse. Ingen nye profiler, infereret spiselig vægt/densitet, nulværdier eller teknisk frigivelse. Validerede brugerangivne årstider vises gennem eksisterende seasonBadge med den konkrete pinned versions tags; manglende tags forbliver 'Ikke årstidsmærket'. Efter edit kan en ny version have sommer og dobbelt mængde, mens en aktiv gammel vinterversion beholder sine ingredienser og markering. Offentlig ernærings-/licenslogik bevares.

## Regression og begrænsninger

Før ændring fejlede fire af fem nye fulde reducer-scenarier: manuelt100/750g ved500g beregnet mangel og rent manuelle100/750g. Kun fraværende override bestod. Nu har controlled-shopping.test.js11scenarier, inkl unknown, nonfood, delkøb/refresh/replay, allerede fulfilled, target/anchor, hard budget/capacity/expiry, ændrede observationer og backup-tampering. Den nye browserpakke tester reel UI-confirmation/default-list/dele af køb ved390/1440; private browser viser ernæringsstatus og forskellige gamle/nye versionstags.

controlled-shopping-sql.mjs bruger eksisterende ni migrationer og faktisk RPC/reducer i to isolerede PGlite-databaser med syntetisk auth.uid.10 nye checks dækker to autoriserede identiteter,1000g/40kr-paritet, noter, stale writer, delkøb/replay, refresh, nyt valideret500g/20kr-køb, outsider og separat restore. Det er ikke faktisk Supabase Auth/HTTPS, providerdrift eller fysisk prøve. Se STATUS for øvrige faktiske suiter, fingerprint og måling. Eksakt remote-CI og ChatGPT-review kræves før accept.

Runtime edibleGrams:false, ukendt spiseligt spild og mange tids-/nærings-/udstyrsdata er bevaret. Syntetisk11-portion/216-kombinationsreference er ikke en reel privat husholdningsbenchmark. Legacy common-basket-UI er fortsat lukket; rene constraints/tests bevares. Ingen main/Pages/Render/Edge-deploy, ny service, migration, udgift eller privat produktion. Senere godkendt sammenhængende klient/server/hosted/session/recovery/rollback-test og fysisk021 er stadig releasegates.058 er teknisk rettelses-/reviewkandidat, ikke privat pilotaccept.

## Review7654123503 — fuldt opfyldt manuelt ønske efter del af pakke

Rettelse til det ene resterende P1-fund på29f0e935. Den fælles helper indsatte missing[item]=0, når et kendt manuelt ønske var opfyldt og beregnet behov var fraværende. Forslagets konstruktion sprang nul over, mens materialiseringen kunne gemme count:0 eller pack:0. Nu fjernes kun eksakt nul centralt efter kombinationen; materialisering har samme defensive nulfilter. Positive værdier/mikro-mængder, ikke-nul ugyldige værdier til eksisterende guards og eksplicit ukendt manuel mængde ændres ikke. Ingen valideringsregel lempet.

To nye fulde reducer-regressioner fejlede før ændring: kendt pakke med fuldt opfyldt wish, og oprindelig kendt pakke der bliver valgt som ukendt pakningsgrundlag efter delkøb. Nu fjernes både nulkurv og phantom row, faktisk lager bevares, backup roundtripper og et nyt ugeforslag med tom kurv kan bekræftes. Tredje test bevarer en reel positiv middagsmangel; eksplicit unknown manual intent forbliver quantity:null. Lagerets eksisterende eligibility-regler bevares: ændring af sidste anvendelsesdato gør det købte parti unverified; der er ikke givet automatisk sikkerhedsaccept. I den manuelle-only fixture dækkes retten af det oprindelige eligible500g-lager, mens det yderligere faktiske100g forbliver særskilt registreret.

Den reelle Chrome390/1440-test udvides med faktisk100g-delindkøb af bekræftet500g-kurv, lagerformularens label-/volumenrettelse, ingen passata-linje efter refresh, backup-kontrol, faktisk600g totalstock og ny tom-kurv-confirmation. SQL-testen udvides med to autoriserede syntetiske identiteter, ingen phantom/zero, replay uden yderligere100g og ny tom-kurv-confirmation før separat restore. Alle tidligere P1-paritetseksempler og accepteret P2 bevares. Ingen produktændring ud over nulbehov; hosted/physical/private/deploymentgates uændrede. Se nyeste STATUS for faktisk suiteantal/fingerprint/CI/målt vindue.
