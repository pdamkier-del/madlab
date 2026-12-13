# Kompatibel testudrulning og UX-review · MADLAB-118/119

## Beslutning og præcis kilde
13. december2026. **119 teknisk accepteret af uafhængig Codex;118 nye beviser til ChatGPT-review. Ingen fysisk eller endelig releaseaccept.**

Owner frigav syntetisk testudrulning og senere119-handoff i den fælles plan. Claims118 og119 er bevaret. [PR43@8de3888](https://github.com/pdamkier-del/madlab/pull/43) er uændret ChatGPT-kode, uafhængigt gennemgået i [review7655972580](https://github.com/pdamkier-del/madlab/pull/43#issuecomment-7655972580). [CI48997498940](https://github.com/pdamkier-del/madlab/actions/runs/48997498940) test success, build/deploy skipped. Ingen Codex-runtimeændringer. Reducer/storage/planner/validator/migrationer er blob-uændrede fra accepteret13a; Edgeændring kun genereret kildefingerprint. UI/CSSændringer inkluderer direkte godkendte valg, mixed explicit+auto, uafhængige portioner, count, skjulte ekstra ønsker, kompakte lager-/indkøbsrækker og bevarede detaljer.

Faktisk lokalt genkørt233Node+3Python, alle13browser/PWA-pakker390/1440 samt pinned d637→kandidat upgrade. Begge viewport-layouts visuelt gennemset for Ugeplan, retvalg, Indkøb og køkken; to partier samlet300g, begge edit-actions og status-only vare verificeret. Ingen overflow/pageerrors. Screenshots er syntetiske, lokalt under119-screenshots; ingen personlige billeder. Første lokalserverkørsel fik loopbacktimeout, genkørt på eskaleret localhostserver. Ekstra locator ramte skjult option, præciseret til synligt summary og begge størrelser bestået. Ingen productfix nødvendig.

## Faktisk hosted B→A→B
Tidligere118-review accepterede eksisterende171beviser inden for deres scope men krævede faktisk kompatibel rollback: [7655518846](https://github.com/pdamkier-del/madlab/pull/42#issuecomment-7655518846). Dette er nu udført i det **eksisterende** gratis syntetiske Render/Frankfurtmiljø. Ingen ny cloudressource eller schema-/datagendannelse under versionsskiftet.

| Trin | Frontend | Edge | Fingerprint | Render-deploy |
|---|---|---:|---|---|
| B udgangspunkt |8de3888a5e9de8e3f887f84ecfeebdca58c1d31c|27|c18a12aad7f4cb23efaf0c9612bee778b8ecceee0f8408be1d0efb8c6c12a27b|dep-dcf6b77f3r2c73fsb7t0|
| A faktisk fallback |13a2ae1ccfec6719b07d5b5c1ed8998ef79e9d3d|28|25aa29fe72257299bddf17fd9353f177ddb4e9d58c58422abeec5c98a12f8ec8|dep-dcf6br56e07s73bnkmcg|
| B faktisk roll-forward |8de3888a5e9de8e3f887f84ecfeebdca58c1d31c|29|c18a12aad7f4cb23efaf0c9612bee778b8ecceee0f8408be1d0efb8c6c12a27b|dep-dcf6cbutlv9c73chomo0|

Render genaktiverer tidligere artifacts via sin Rollback-funktion; tredje trin er semantisk roll-forward til nyere kilde, selvom Render kalder triggeren rollback. Dashboard viste ingen konfigurationsændringer. AutoDeploy er fortsat off; den gamle linked branch må aldrig bruges blindt som seneste godkendte kandidat. Supabase CLI's generiske environment-label beskriver providerprojektets standardgren, ikke private produktionsdata: guard kontrollerer altid navngivet madlab-synthetic-frankfurt/free/eu-central-1 før deployment.

[118-compatible-rollout-report.json](../tests/backend/118-compatible-rollout-report.json) har8faktiske kontrolpunkter:
- Samme husholdning har private recipeBook og kontrolleret plan.weekly samt lots/revision/receipts.
- To uafhængige autentificerede browsercontext390/1440, en tredje fremmed Auth-identitet afvises.
- Én rigtig manuel321g-offlinehandling ligger i IndexedDB før fallback; serversnapshot er uændret.
- Efter faktisk fallback er samme revision15, alle receipts, opskrifter/plan/lager og Auth bevaret; pending kommando uændret.
- Genforbindelse giver præcis én revision16. Oprindelige receipts/lots/history/recipeBook/meals/confirmedBasket bevares. Den afledte kurv genberegnes lovligt for manuel ris; sammenlignes med forventet reducerprojektion. Retry returnerer replayed uden yderligere revision/lagerændring.
- Faktisk SWupdate, brugerknap, aktivering, reload og frisk UI-login viser fallbackdata. Ufærdig formular i anden session bevares.
- Roll-forward tester præcis frontend/fingerprint, ny SWcache og samme autoritative state; oprindelig Auth og ufærdig andenformular bevares.
- Slutexport og parser bevarer samme komplette state; isolation fortsat afvist for fremmed identitet.

Hash efter fallback = slutstate:
`9cc0264b56148434a0f2239350d5c169e2c5f571f94b93005d80bd3e97a944fc`.
Baselinehash er forskellig netop pga den tilsigtede manuelle kommando; rapporten viser15→16. Samme state eksisterede på serveren gennem skiftene; ingen klient-snapshot-write, gammel backup, tab af nyere data, down-migration eller nulstilling. **d637 forbliver inkompatibel og blev aldrig deployet i øvelsen.**

## Samlet hosted efterkontrol
På den endelige8de/Edge29:
- [119-https-report.json](../tests/backend/119-https-report.json):92faktiske API/Auth-kontrolpunkter med tre uafhængige password-sessioner. Lukket signup/anon, origin, RLS/private tables, invite/revocation, samtidige cook, køb/replay/undo, kapacitet/frysning/unknown, daglige behov, materialiserede opskrifter og priser. API-only-run bevarer præcis frontend-versionstest; den gamle112rapport tælles ikke som ny119UI-evidens.
- [119-recovery-report.json](../tests/backend/119-recovery-report.json):22krypteret HTTPS-export/browserdownload og separat PostgreSQL/PGlite restorekontroller,9ægte migrationer, transaction rollback, receipts/replay, isolation og ingen genoplivet revoked member.
- [119-private-ui-report.json](../tests/backend/119-private-ui-report.json):4faktiske390/1440to-sessioners UI-kontroller for eksplicit preview/save/approval, godkendt manuel3portioners egen opskrift, version2pending og beholdt pinned version1 efter reload. Den nye fold-ud-menu åbnes via rigtig summary-interaktion.

Nyt scope har8+92+22+4=126navngivne checks; ikke126uafhængige scenarier eller totaluafhængige gentagelser. Historiske171på13a er bevaret separat med deres dato. Den hostede rollback inkluderer fælles UI-liste/pending/reload, egne opskriftsversioner er efterprøvet separat. Der påstås ikke en ny fuld112-UIkørsel på119.

Restore er fortsat separat lokal PGlite0.6.3/auth.uid-harness, **ikke provider-/SupabaseAuth-restaurering**, PITR, automatisk backup eller fysisktelefon. Målt restore4416ms og backupAge11952ms er korte syntetiske fixturetal, ingen RPO/RTO/SLA. Ingen private husholdningsdata eller credentials i Git. Testkonti, husstande og invitationsfixtures slettet via egne normale testcleanupflows. Slut09:34:29UTC:0Authbrugere/0husholdninger, free eu-central-1 ACTIVE_HEALTHY og Edge29 ACTIVE.

## Testrework og afbrudt operatørtrin
Første12Decøvelse stoppede efter korrekt rollback/queueflush på en forkert testassert om uændret planbasket. Manuel vare skal genberegne basket; forventning rettet til reducerprojektion plus uændret original confirmedBasket/meals. Næste øvelse fik timeout på Opdatér appen: testens første side var endnu ikke kontrolleret af SW. Testsetup genindlæser nu og kræver navigator.serviceWorker.controller før Auth/queue. Ingen produktkode ændret, og kontrollerne er ikke lempet.

En første automatisk sikkerhedsafvisning krævede tydeligere målbevis; deploymentAPI og konkret side verificerede13a før godkendt retry. En senere automatisk review-forbrugsgrænse udførte ikke klikket; ingen workaround. Genoptaget13Dec efter ny plan, miljøkontrol og faktisk fungerende godkendelsesreview. Kun den afsluttende komplette beståede kørsel har ny positiv rapport. Browser-/HTTPclients kan møde Render/Cloudflare-challenge; en PowerShell-headerforespørgsel fik challenge, ingen captcha omgået eller ny sikkerhedsindstilling anvendt. De faktiske browser-/Node-HTTPSprøver og version/fingerprintkontroller bestod.

## Reproduktion og næste gate
118-compatible-rollout.mjs kræver eksisterende synthetic-only-free-eu-central-1-guard, præcisBcommit, privat stage-fil og eksisterende procesmiljøcredentials fra DPAPI-wrapper. Operatøren deployer de to pinned frontend/Edge-kilder, mens testen venter på versions- og fingerprintmatch. Ingen automatisk publicering, ny service eller secrets i script. Den offentlige CI har ingen privilegerede credentials; hosted rapporter er særskilt faktisk kørt. 119-acceptance.mjs er den eksisterende API-suite med eksplicit API-only-valg, og119-private-ui.mjs åbner den ændrede summary-menu.

119har opfyldt teknisk UIreview og relevante hosted acceptancekrav; slutstatus kan være done uden releaseaccept.118 skal genreviewes uafhængigt af ChatGPT før done.021 kræver begge og faktisk to-telefonstest.025/022/057uændrede. Ingen main/Pagesmerge eller privat onboarding nu.

Målt konservativt12Dec16:47:53–17:01:22UTC809s +13Dec09:25:32–09:34:29UTC537s =1346s.118/119tælles samlet én gang. Kumulativminimum80923s (22t28m43s). Hele uobserverede17:01:22–09:25:32 udeladt, også faktisk senere12Decarbejde; ingen natlig aktivitet antaget. Efterfølgende metadata/docs/CI udenfor minimum. Restskøn fortsatgroft6–20aktiveh inkl overlappendeM01rest1–4h plus review/rework/ejer/fysisk/pilotventetid; lavsikkerhed, ingen ubetinget leveringsgaranti.
