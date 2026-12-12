# Fælles ugeflow og egne opskrifter — MADLAB-055

Kandidat til ChatGPT-review. Ingen release, deployment eller faglig selvaccept.

## Udgangspunkt og ejerskab

- Accepteret053: `6a59f20a5eaecec3cb962d8a1bb1bf67fcb295e9`.
- Ejerens frigivelse: PR38 kommentar7650666143.055 har remote-verificeret egen claim;054/117 er fortsat ChatGPTs pausede opgaver.117 er final-QA-afhængighed i056, ikke055-startgate.
- Genbrug af den pausede kandidat `b99c3258a4586b06424915f1b81153bc61506913`: editor/import/approval-controller, sæsonmodul, batchvisning, redaktionel sæsonadapter, styles og tilhørende tests. Ingen skrivning til ChatGPTs branch; kandidatens Edge-fingerprint er ikke kopieret. Consumer wiring og review dokumenteres her, ingen117-accept påstås.
- Tre primære sider er fortsat Indkøb, Mit køkken, Ugeplan; Ugeplan er standard. Kogebog, egne opskrifter og forslag er underordnede ruter.

## Fælles kontrakt og persistens

Valgfri `recipeBook.version=1` i eksisterende version2-husholdningsprojektion. Eksisterende migrationer og JSONB-RPC bevarer feltet uden SQL-migration. Ældre backup uden feltet er gyldig. `recipe-save`, `recipe-archive`, `recipe-approval` og `week-confirm` går gennem samme autentificerede serverreducer, revisionskontrol, receipts, autorisationskontrol og atomiske commit som køb/madlavning. Klienten sender kommandoer, ikke en ny fuld autoritativ projektion. Ingen klientprivilegier, origin-allowlist eller credentials ændret.

Egne opskrifter har serverafledt stabilt `private-<commandId>-<index>`-ID, append-only indholdsversioner, dato/event-ID og egne tidsangivelser. Redigering kræver aktuel husholdningsrevision og opskriftsversion, nulstiller fælles valg til afventer og ændrer ikke lager/aktiv plan/historik. Arkivering fjerner muligheden for nye valg og bevarer versioner. Grænser:200 opskrifter,30 versioner pr. opskrift,500000 JSON-tegn i kogebogen; import højst200000 tegn/50 opskrifter/100 ingredienser pr. ret, inden for eksisterende request/state/receipt-kvoter. Ingen påstand om ubegrænset historik eller ny retentionpolitik.

Gem bruger115-validatoren igen på serveren: katalog-ID, food/nonfood, deklareret form, enhed, kendt positiv mængde med højst seks decimaler, portioner, trin, dubletnavne og ukendte felter. Ukendte ingredienser kan ses i preview men ikke gemmes som brugbare retter. Ingen rå/drænet/spiselig omregning, URL-fetch, scripts, OCR, PDF-import, offentlig upload eller direkte ChatGPT-adgang. Importformatet er et lille version1-JSON-objekt med `recipes`-liste; én opskrift er en liste med ét element. Tider er valgfri brugeroplysninger, ikke teknisk validerede procesmodeller.

Materialiserede egne retter skalerer samme matchede inputs og gemmer `private-recipes-v1:N`. Alle aktive og historiske snapshots materialiseres fra den fastlåste version ved refresh, køb, cook, undo og backup-validering. Senere redigering og arkivering omskriver dem ikke. Gemte hændelser indeholder ændrede ID'er/versioner/status; delte valg har revisions-/event-/datoproveniens. Backup-validering er strukturel/konsistensmæssig, ikke en kryptografisk attest af brugerforfattede opskrifter.

## Godkendelser og sikkerhedsgrænse

Godkend/fravælg/afventer er delt privat status pr. base-ID. Nye/importerede retter afventer; manuel oprettelse kan eksplicit godkendes ved Gem. Opskriftsdetaljer kan læses før valg. Status ændrer ikke lager/historik og udløser ikke automatisk replan.

Automatiske forslag kræver både uændret kodebaseret teknisk eligibility og gemt fælles godkendelse.053s ni accepterede baser og to legacy-varianter er hele runtime-puljen; ingen øvrige hold aktiveret. Redaktionssæson er opskriftsmetadata, ikke verificeret råvaresæson. Manglende metadata forbliver ukendte.

Egne opskrifter er altid `technicalEligible:false`: de er brugerforfattede og ikke fagligt kontrollerede. Efter fælles godkendelse kan de vælges manuelt med eksplicit bekræftelse af egen kontrol af indhold/tilberedning og tilgængeligt deklareret udstyr. Faktisk lagertræk kræver yderligere basisbekræftelse. Dette er ingen automatisk frigivelse, sikkerhedscertificering eller genvej for holdte offentlige retter. ChatGPT skal selvstændigt reviewe denne afgrænsning før accept. Appen kan ikke fagligt kontrollere vilkårlig privat fritekst.

## Ugevisning

-1–7 retter med uafhængige portioner, valgfri dato og fold-ud ønsker: køkken, udstyr, teknik, aktiv/samlet/lead-tid, lagerråvare, årstid, måltidstype, ambition, kcal-interval, favorit/nyhed; tydeligt hårdt eller blødt.
- Fælles budget i heltalsøre, valgfrit kødloft/kcal-minimum, fraværsdage. Ingen skjult tidspris eller automatisk lempelse.
- Per-slot muligheder genberegnes med øvrige valgte retter; låse bevares ved nye forslag. Når alle er valgt, genberegnes den samlede kurv. Alternativer viser kontantpris/portion, forbrugsværdi, restlager, spild/ukendt, kød, næringsdækning og separat aktiv/elapsed/lead-tid. Bløde match og gentagne køkkener forklares, ikke omregnet til en skjult score.
- Op til10 viste alternativer, når den godkendte/dataunderstøttede pulje rækker. Mindre pulje/ukendte fakta forklares. Afgrænset søgning, ingen global-optimum-påstand.
- Ændrede formularfelter fjerner straks gamle forslag/confirmation. Revisionsændring kræver ny beregning. Serveren erstatter klientens approvals med lagret fælles status og genvaliderer hele planen før commit. Hver bekræftet plan får nye måltidsinstanser, så gammel undo ikke genbruges på nye retter.
- Planvalg ændrer ikke faktisk lager. Eksisterende manuelle indkøb, reservations- og ledgersemantik er bevaret. Faktiske køb/cook/undo bruger eksisterende atomiske kommandoer; historik og tom-plan restart bevares.

## Begrænsninger og næste gate

Seks legacy-baser har endnu ukendt teknisk udstyrsmetadata; automatiske forslag med dem er uverificerede, og055-visningen forklarer dette. Indhent gennemgåede fakta før privat pilot frem for at opfinde dem. Flere aktuelle tids-/teknik-/ambitions-/ernæringsfelter er ukendte; hårde krav kan derfor ikke certificeres. Illustrative priser er ikke verificerede budgetfakta. Ukendte volumener/opbevaring for planlagte køb kræver afklaring; manuel eksisterende planlægning er tilgængelig med tydelig afgrænsning. Katalogets masse er ikke automatisk spiseligt spild; ukendt konvertering forbliver ukendt. Usikkerhed er en praktisk begrænsning, ikke nul eller automatisk fallback.

Ingen ny hosted klient/Edge er publiceret. Den eksisterende klient/server-fingerprintgate kræver en senere godkendt sammenhængende testudrulning; isolerede SQL-identiteter er ikke to faktiske Supabase-login. Fysiske telefon-/madlavningsprøver, langvarig privat brug, provider-/kvoteadfærd og endelig056-QA er ikke udført her.021 er udskudt af ejer. Ingen nye tjenester, betaling eller private produktionsdata.

## Beviser

Se STATUS.md for faktisk målt vindue, endelig fingerprint, suiteantal, begrænsninger og efterfølgende eksakt PR/CI. Nye kontroller: `private-recipes.test.js`, `weekly-household.test.js`, privat sync-regression i `sync.test.js`, `private-recipes-browser.cjs` og `backend/private-recipes-sql.mjs`. SQL-rapporterne er bundet til den aktuelle kildefingerprint og bruger kun syntetiske identiteter/data. De er ikke hosted releasebeviser. Lokale screenshots390/1440 er fremstillet af browsertesten, ikke billeder af privat indhold.

## PR40-reviewrettelser · 2026-12-12

ChatGPT7651300416 bad om to P1-rettelser. Den gamle reachable automatiske advanced/common-basket-vælger og Model Labs gamle menugenerering er lukket; #optimering henviser til053-baserede Ugens forslag. Der findes ingen gammel choose/automatic-commit-rute i UI. Det er en udtrykkelig midlertidig begrænsning for fælles-kurv-UI, indtil tilsvarende servervaliderede godkendelser kan opfyldes; den rene commonWeekBasket-kerne og dens tests bevares. Eksplicit manuel planlægning er fortsat en anden handling.

Låse gemmes som måltidsinstans-ID'er i eksisterende plan.locked. Ældre recipe-ID-låse læses konservativt og normaliseres til de tilsvarende instanser ved replan. Ved enhver ny planbekræftelse genkontrolleres eksisterende aktive låses instance/recipe/variant/portion/date/source/inputs/need på serveren; ingen skjult erstatning. Nye ugevalg med lås persisterer den valgte instance. Refresh/backup/sync bevarer lås og snapshot, og ny ugevisning gendanner aktive valg, låse, portioner og datoer. Gemte låse er readonly dér og ophæves eksplicit i Ugeplan. Låste egne opskrifter blokerer automatisk replan indtil eksplicit oplåsning; gamle private versioner ændres ikke. Cook/skip er fortsat eksplicitte faktiske handlinger. Manuel ny-plan-form giver tydelig forklaring ved låse frem for at skjule erstatning.

To nye fulde reducer-regressioner fejlede på91aeee80 før rettelsen (tom locked efter confirmation og manglende afvisning af replacement). Nu består tre locktests inkl legacy-variant/3portioner/dato/backup/refresh samt approvaltests for blank/pending/rejected, revocation og held/common-basket. Browserkontrollen dækker lukket gammel rute, vedvarende låse ved genåbning/genindlæsning og beskyttelse af egne retter. Ingen SQLmigration eller ændring af faktiske lager-/historikdata fra replan. Se også docs/RECIPE_WORKSPACE_REVIEW.md for den særskilte uafhængige054/117-accept.
