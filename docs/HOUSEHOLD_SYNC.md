# Fælles syntetiske testdata · MADLAB-018

## Brug

Log ind i Husstand, vælg en testhusstand og bekræft “Jeg bruger kun syntetiske testdata”. “Åbn fælles testdata” skifter køkken, indkøb og ugeplan til den autentificerede husstand. Login alene uploader intet. Den lokale `madlab.household`-lagring bevares separat, og en ny cloudhusstand starter med serverens tomme state. “Tilbage til lokale data” skifter tilbage. Efter genindlæsning er lokal tilstand standard; nyt login og eksplicit modevalg genoptager en eventuel kø.

Kun projektets offentlige adresse/publishable-nøgle gemmes som konfiguration. Tokens og passwords gemmes ikke i outbox, localStorage eller Git. Ingen private husholdningsdata er godkendt endnu.

## Commands og samtidighed

Alle understøttede ændringer bruger eksplicitte domænecommands: plan/portioner, køb, cook/undo/skip, lagerstatus, manuelle linjer/checkoff/fjern/undo, partier/rettelse/flyt/kassation, egne varer, indstillinger, faste varer, favoritter, prisobservationer, noter og planlås. Serverens command-allowlist importeres fra domænemodellen. Browseren kan ikke erstatte hele serverstate. Backupimport er kun tilgængelig i lokal tilstand; fælles restore ligger i019.

Hver command har stabilt ID, dato, type, afgrænset payload og expectedRevision. Samme ID/indhold er idempotent. Edge beregner resultatet og kontrollerer schema; databasecommit låser husstanden, autoriserer medlemskab og skriver state/revision/receipt atomisk. Se PRIVATE_BACKEND.md. En manuel rettelse er et restbehov, ikke en ekstra summeret mængde. Planændringer bevarer manuelle behov; afkrydsning alene ændrer intet lager.

## Durable outbox

IndexedDB `madlab.household-outbox` version1 har ét atomisk record pr. projektadresse + verificeret user-id + husstands-id. Record indeholder serverbaseline, optimistisk view, ordnet command-kø og konfliktstatus. Web Locks serialiserer read/modify/write mellem faner på samme origin; ingen usikker fallback. Køen skrives durabelt **før** request. Et mistet svar efter servercommit gentager samme ID, også efter genindlæsning. Serverens receipt forhindrer dobbelt effekt. Hvert kvitteret command fjernes durabelt; seneste serverstate læses bagefter.

UI viser Synkroniseret, Afventer, Offline eller Konflikt og antal afventende handlinger. Offlinevisningen er optimistisk, og succesmeddelelser siger udtrykkeligt, at fælles bekræftelse afventes. Genforbindelse og firesekunders polling genoptager køen. Ingen API-data caches af service worker; IndexedDB er den eksplicitte, identitetsafgrænsede testcache.

## Konflikter og adgang

Ingen automatisk last-write-wins eller tavs rebasing. En serverkonflikt bevarer commands og henter den autoriserede fælles state. Brugeren kan hente afventende handlinger som JSON og udtrykkeligt vælge at hente fælles data og kassere køen; ønskede ændringer kan derefter indtastes igen. Handlingen kræver bekræftelse. Samtidige checkoffs, edit/delete, rettelser og offline cook mod et allerede færdigt måltid håndteres med samme revisionsgrænse. Shopping-undo er en afgrænset modpostering til sidste listeevent og afviser mellemliggende ændringer.

Polling erstatter ikke en formular, som brugeren er ved at udfylde. Banneret viser nye fælles ændringer, mens formularen bevares. “Hent fælles ændringer” kræver bekræftelse før indtastninger forlades. En stale formular kan ikke overskrive nyere state. Ved401/403 skjules den fælles cache i appvisningen, og videre skrivning blokeres. Tilbagekaldelse kan ikke fjerne kopier, der tidligere er downloadet eller eksporteret; dette skal med i privat releasevurdering. Køen tilhører kun sin oprindelige identitet/husstand og flyttes ikke til andre konti.

## Test og grænser

`tests/sync.test.js` tester durable genstart, identitetsscope, mistet svar efter køb, offline edit/delete-konflikt, revocation, lokale faners serialisering og afgrænset undo. `tests/backend/shared-ui.mjs` udvider den eksplicit aktiverede syntetiske HTTPS-test med rigtige indloggede browserprofiler. Se den daterede verified-report.json og STATUS for faktisk bestået omfang; en implementeret test er ikke i sig selv bevis for bestået kørsel.

Fysisk iPhone/Android-installation, privat produktionsonboarding, automatisk krypteret backup/retention og restore/rollback i separat miljø er ikke bevist her.019/023/020 og fysisk ejeraccept står fortsat som gates. Der er ikke aktiveret betalt drift, rigtige konti/emails eller private husholdningsdata.
