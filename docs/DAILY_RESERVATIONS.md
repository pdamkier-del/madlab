# Personvaner og daglig reservation · MADLAB-052

Grundlag: accepteret050@d8d6b08a og051's lager-/kapacitetskerne. Ingen person, portionsvane, forbrugsmængde, kapacitet eller målsætning lægges ind som personlig standard. Eksisterende lokale data bevares. Kun syntetisk0kr Frankfurt-test er godkendt til fælles data.

## Konfiguration og kalender

Husstand har en underordnet sektion “Personer og daglige behov”. Tilføj personer og vaner med stabilt id, kendt vare/enhed, positiv daglig mængde, ugedage, morgen/frokost/aften og fra-/til-dato. Ingen vane oprettes før bekræftelse. Undtagelser kan markere en person væk hele dagen eller ændre en bestemt vanes mængde (0 springer over). Samme behov skal kun stå ét sted: de tidligere ugentlige fællesreserver er bevaret og ligger **ud over** personvaner.

Kalenderdatoer følger eksplicit Europe/Copenhagen på både server og browser, inklusive midnat og sommertid. Planens/personvanernes periode er synlig. En forældet periode giver en synlig advarsel på alle sider; “Opdatér syvdagesperioden” ruller kun reservationerne og ændrer ikke fysisk stock. En faktisk ny dags handling genberegner også fra sin eksplicitte dato. Ingen cron, reminders, automatisk forbrug eller baggrundsregistrering er indført.

## Planlagt behov er ikke faktisk forbrug

En dags efterspørgsel har stabilt id `habitId@YYYY-MM-DD`. Dens rest er planlagt mængde minus registreret faktisk mængde, aldrig negativ. Reservation fordeles én gang pr. demand-id på kompatible, afstemte partier med dateret FEFO. Daglige behov behandles på deres egne anvendelsesdatoer; derefter holdes den udaterede ugentlige fællesreserve konservativt til periodens slutning. Middage allokeres fra det resterende lager. Samme mængde kan derfor ikke både reserveres til morgenmad og bruges til aftensmad.

Et nær-udløbs-parti kan bruges til en faktisk tidlig behovsdag, selv om det ikke er anvendeligt på dag7. Langtidsholdbart lager bevares i terminal stock og tvinges ikke ind i syv dages forbrug eller forventet spild. FEFO er en deterministisk policy, ikke et bevis for globalt optimal allokering. Der er fortsat ingen automatisk fødevaresikkerhed eller ubekræftet forlængelse af datoer.

Uden valgt plan viser indkøb de præcise ekstra nettomængder for vaner og mål; delkøb reducerer netbehovet ud fra faktisk stock. Prisen er ukendt i denne visning, frem for opdigtet pris på en delpakke. En bekræftet middagsplan materialiserer fortsat hele foreslåede pakker efter den eksisterende kontrakt; dens kvitterings-/restbehovsregler og manuelle noter bevares. Fuld multi-SKU/tilbudsoptimering ligger senere.

## Minimum og ønsket lager

Minimum/target er et separat terminalt lagerbehov, ikke mad som allerede er spist. Når projected stock efter vaner, fællesreserver og middage falder under minimum, aktiveres opfyldning til target. Anmodningen bliver stående gennem delkøb, også hvis et delkøb passerer minimum, og lukkes først ved det ønskede niveau. Det afledte `active`-flag gemmes sammen med state; det er ikke en ny fysisk lagerhændelse. Konfiguration/undtagelser kan ændre projektionen, men kan ikke slette faktiske forbrugsregistreringer.

Minimum og target må ikke være negative, target skal være mindst minimum, og mængder følger051's mikroenheder og eksplicitte katalogenhed. Beregningen lægger kun den manglende buffer til én gang efter de andre reserver; indkøbsrækker samler kompatible behov med kildeangivelse.

## Faktisk dagligt forbrug og fortryd

“Registrér faktisk forbrug” kræver bekræftelse. `habit-consume` kontrollerer dagens person/vane/restmængde og tilgængelige partier, trækker den faktiske mængde og opdaterer fulfilment i samme atomiske command som event/receipt/revision. Partier gemmes før/efter med allokeringer. Gentaget command-id anvendes én gang; to enheder kan ikke bruge samme rest to gange. Mere end rest eller manglende stock afvises uden delvis ændring.

Fortryd er en knyttet modpostering, som gendanner partier og restbehov, hvis berørte partier stadig er uændrede. Den originale forbrugshændelse redigeres ikke. Senere rettelser eller dobbelt-undo afvises. Historik bevares ved fjernelse af en vane/person; et tidligere brugt id må ikke genbruges til en anden historisk identitet. Ændret dato, dag væk eller fremtidig regel er aldrig automatisk fysisk forbrug eller en sletning af tidligere forbrug.

## Husholdningsvarer, næring og privatliv

Egne varer kan klassificeres madvare, husholdningsvare eller ukendt. Alle kan indgå i indkøb og stock. Non-food holdes udenfor food-nutritionklassifikationen; ukendt klassifikation er ukendt og aldrig nul næring. Der beregnes endnu ikke komplette næringstal for personvaner. Verificerede ernæringsdata og hele husstandens næringsmodel er særskilte senere leverancer; der opfindes ingen makroer eller personlige kostmål.

Personer/vaner er fælles husstandsindstillinger, ikke separate private loginidentiteter. Kun autentificerede medlemmer af husstanden kan se/ændre dem; fremmed husstand og anonym adgang afvises server-side. Privat eksport er ejerbeskyttet og bevarer regler, undtagelser, fulfilment og historik inde i den krypterede backup. Ingen virkelige persondata eller credentials lægges i Git.

## Persistens og test

`routines` og `custom.food` er valgfrie v2-felter. Eksisterende v1/v2-data migreres som hidtil uden personlige defaults. Parse/backup validerer profilrelationer, kalender, mængder, varer og historik; gamle faktisk brugte identiteter genfortolkes ikke. Backend anvender de samme rene funktioner som frontend og den eksisterende medlemslås/CAS/receipt-grænse. Ingen ny SQL-migration eller betalt tjeneste kræves.

`recurring.test.js` tester individuelle mængder/undtagelser, dateret FEFO/fremtidig reservation, minimum/target gennem delkøb, faktisk delvist forbrug/idempotency/undo, konkurrence, non-food/ukendt, backup/historik og Europe/Copenhagen. `recurring-browser.cjs` tester reelle formularer ved1440/390px og indgår i CI. `recurring-api.mjs` tester den faktiske private syntetiske HTTPS-backend med to medlemmer, fremmed husstand og race om samme dagsbehov. Se daterede rapporter/STATUS for faktisk resultat; testkode alene er ikke bevis.

020's uafhængige M01-sikkerhedsreview,056's matematiske QA og fysisk ejeraccept er stadig gates. Ingen privat produktionsrelease eller komplet individuel ernæringsrådgivning påstås.

## Afstemning10December2026 — endnu ingen ny hosted release

Den eksisterende052-reservation/draftPR21 er bevaret og afstemt på024-sikkerhed og031-katalog. Personer, vaner, undtagelser, mål, kalender, forbrug og undo har nu samme strenge envelope/nested-allowlists som M01. Person-/vane-ID og habit@dato-koder valideres på server/reducer/import; ukendte fremtidige profilversioner afvises uden overskrivning. Personprofiler er logiske husstandsprofiler, ikke Auth-identiteter eller roller. Alle rettigheder afgøres stadig af verificeret login og SQL-medlemskab; profilnavne giver ingen loginadgang.

Ingen person, mængde eller ugedag er oprettet/valgt som personlig standard. Bruger vælger mindst én ugedag. Kalender følger Europe/Copenhagen. Registrerede tællere skal stemme med uforanderlige forbrugshændelser og modposteringer; historiske snapshots valideres mod faktiske mikroenheder og ID'er. Ændrede snapshots/tællere eller ukorrekte undtagelsesnøgler afvises ved import. Husholdningskatalogets18nonfood og private vare-overlays kan ikke automatisk blive fødevarebehov; ukendt klassifikation forbliver ukendt, ikke0næring.

Aktuel lokal evidens:76Node-tests,3Python-tests, fuld M01/shopping/inventory/security/catalog/daily-profile browser ved390/1440px samtPWAoffline/update.12 kontroller i2isolerede PostgreSQL/PGlite-databaser bekræfter delt profiledit, reservering uden lagertræk, atomisk faktisk forbrug/proveniens, idempotent retry/undo og exact tagged backup/restore. SQLauth.uid/users-fixtures, ikke ny SupabaseAuth/HTTPS-kørsel. Se recurring-sql-report.json. Gamle67/19 er daterede9/12-beviser, ikke genbrugt som ny052-accept; oprindelig recoveryrapport er bevaret separat som recurring-recovery-report-20261209.json. Den tidligere uafsluttede69-kørsel påstås stadig ikke bestået.

Ingen ny052-deployment, schemaændring på den hostede database eller privat release.024's frontend4826c853/backend15/fingerprintb3114a26 er bevaret til uafhængigt review. Efter024/031-integration kræves samlet schema/Edge/frontendudgivelse, opdatering af begge klienter og frisk faktisk HTTPS-/recoveryregression med syntetiske profiler.056's uafhængige matematiske QA og øvrige private/fysiske gates bevares. Ingen nye udgifter, Auth-konti, rigtige navne eller personlige defaults.


Reconciled with024 re-review fixes:81 Node+3 Python, all M01/shopping/inventory/security/catalog/recurring mobile+desktop and PWA pass locally;12 isolated recurring SQL/recovery checks plus projected-cap fixtures apply9 migrations. Recurring API/UI hooks remain preserved. No new hosted052/Auth claim, no shared deployment while024 review is pending. Catalogue compiler regeneration was not repeated because the pinned source checkout is absent locally; generated inputs/compiler unchanged, unit structural gates pass. Exact CI recorded separately.


## Completed actual synthetic shared rehearsal · 11 December2026

Runtimea91617eeb14c43726799fd6d948113148367c373 is deployed on the existing isolated Render origin, backend18/fingerprintsha256:301a0927725981342a9ac5b9ed77af822bd743496da425d95e5c534f0a4628ce with9migrations.94 completed actual HTTPS checks/3 independent synthetic sessions pass, including no personal defaults, profiles/habits/dated reservation, minimum/target, partial purchase/consumption, race/idempotency/linked undo, away day, nonfood classification and retained long-life stock. Authenticated desktop/phone profile and partial daily consumption are shared. M01, catalogue and R01/R02/R03a/b/R04 regressions remain covered.

21 new actual-source/isolated-target recovery checks pass on the same frontend/backend, including new catalogue tag/lot and daily profile/habit/consumed counter/immutable event, exact projection/ledger restore and retry. This is not a Supabase Auth service restore, scheduled backup, PITR or SLA. See daily-https-report.json and daily-recovery-report.json. No private data used.

Two incomplete HTTPS attempts stopped on the harness's global ready predicate: active account connection/create/join/household selectors are intentionally disabled. The profile had saved. The predicate now checks the daily form outside the account panel and a separate assertion verifies that the shared household selector stays locked. Full94-check run passed after this test-only correction. No application controls were unlocked or security weakened; runtime is unchanged. The UI fixture derives its weekday from the application's Europe/Copenhagen calendar.

81Node+3Python and12isolated PostgreSQL/PGlite tests pass; sourceCI48653639430/48653641057success. Final evidence/integration CI is recorded inSTATUS. Old9December67/19 and later024/031 reports remain dated evidence for their own sources, not substituted for this run. Both clients must use the current build before using new daily features. Independent056 mathematical QA, private cache/auth/logout/origin/headers/physical/onboarding/recovery and long-term R06 gates remain separate. Existing free workspace/autoDeployoff/synthetic-only0kr; no private release or full-product acceptance.
