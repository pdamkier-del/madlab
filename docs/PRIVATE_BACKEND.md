# Privat backend · MADLAB-017

2026-12-09. Kun godkendt syntetisk test i Supabase Frankfurt/eu-central-1 på Free og med0kr loft. Ingen private husholdningsdata eller produktionsaktivering er godkendt. Se også SUPABASE_TEST_SETUP.md og BACKEND_THREAT_MODEL.md.

## Grænser og dataflow

GitHub Pages leverer offentlige app-assets. Husstand i den sekundære menu kan forbindes med projektets HTTPS-adresse og **offentlig** publishable/anon-nøgle; service_role/sb_secret afvises. Konfigurationen gemmes kun i denne browsers localStorage, udenfor backup. Ingen konkret projektref eller nøgle følger med kode eller deployment. Adgangs-/refresh-tokens lever kun i hukommelsen; genindlæsning kræver nyt login. Dette er bevidst en afgrænset syntetisk loginprøve, ikke færdigt privat onboarding eller persistent mobil-login.

Testkonti oprettes og email-verificeres gennem en lokal administrativ test-runner med tilfældige passwords og adresser på example.invalid. Offentlig signup og anonym login er slået fra og kontrolleret. Ingen rigtig email/SMTP anvendes. Produktions-PKCE, emaillevering, password recovery og fysisk telefoninstallation er ikke verificeret.

Edge-funktionen `household` verificerer hvert Bearer-token hos projektets Auth `getUser`-endpoint og kræver en bekræftet, ikke-anonym identitet. Gatewayens legacy-JWT-validering er deaktiveret; dette erstatter **ikke** funktionsvalideringen med anonym tillid. CORS har en lille eksplicit origin-allowlist; autorisation afhænger aldrig af CORS. Alle API-svar har no-store. Ingen private API-svar er på service workerens asset-allowlist. Fejl eksponerer ikke payloads eller credentials.

## Database og atomiske writes

Fire ordnede, immutable SQL-migrationer opretter `madlab_private`, RLS på alle tabeller, ingen browsergrants til private tabeller og afgrænsede security-definer-RPC'er med tom search_path. Migrationernes versioner registreres i en privat ledger. Synligt husholdnings-id er ikke en adgangsbillet: read, medlemsliste, invitation, join og tilbagekaldelse autoriseres server-side. Kun ejer kan invitere eller fjerne medlemmer; ejer kan ikke fjerne sig selv.

Invitationer bruger256bit tilfældighed, hash i databasen,24timers udløb, én brug og binding til modtagerens verificerede email. Tilbagekaldelse håndhæves. Forbrugsmærket overlever sletning af modtagerens Auth-konto, så en ny konto med samme email ikke genbruger invitationen. UI viser koden maskeret og opbevarer den kun til siden genindlæses.

Ny husstand begynder med serverens tomme v2-state; ingen medsendt lokal snapshot importeres. 017 leverede `plan-confirm`, `purchase`, `cook`, `undo-cook` og `skip`;018 udvider med afgrænsede commands for øvrige liste-/lager-/indstillingshandlinger, se HOUSEHOLD_SYNC.md. Edge genberegner og validerer resultatet med samme rene domænemodel som lokalappen. En caller-supplied actor eller state er aldrig betroet. Kun Edge-serverens service_role kan kalde `madlab_commit`; browserrollen kan ikke gøre det.

Commit låser husstanden FOR UPDATE, kontrollerer medlemskab **under låsen før receipt-return**, afviser genbrugt command-id med andet indhold og kontrollerer expectedRevision. Snapshot, revision, receipt og faktiske lager-/måltidseffekter skrives i samme transaktion. Nye events får serverens faktiske actor og tidspunkt, ikke browserens påstand. Tilbagekaldelse låser samme husstand i samme rækkefølge. Samtidige tilberedninger kan derfor ikke fratrække samme måltid to gange. Undo er en valideret modpostering; mangler og konflikter giver ingen delvis mutation.

## Faktisk test og afgrænsning

`tests/backend/acceptance.mjs` tester den rigtige HTTPS-testbackend med tre separate konti/to husstande og to uafhængige browserkontekster ved1440×1000 og390×844. `verified-report.json` indeholder kun testnavne, antal og tidspunkt. Testen kræver eksplicit synthetic-only guard og credentials i procesmiljøet; den kører ikke automatisk med secrets i offentlig PR-CI. Auth-fixtures slettes efter kørslen. Administrativ SQL-testorkestrering er valgfri og lægger ingen testbagdør ind i den deployed API.

Dokumenterede negative tests omfatter anonym/ugyldig identitet, fremmed husstand via både Edge og direkte RPC, private tabeller, privilegeret browser-write, forkerte/brugte/tilbagekaldte invitationer og tilbagekaldt medlems adgang med stadig gyldigt JWT. Domæneprøver omfatter deling, idempotent køb, ændret retry-payload, samtidige cooks, shortage uden mutation, undo og skip. Faktisk UI-login/invitation/join/revocation testes ved begge skærmstørrelser.

**017-scope før018:** køkken, liste og ugeplan arbejdede fortsat lokalt. MADLAB-018 forbinder nu alle relevante mutationskommandoer til autentificeret synkronisering, durable outbox, synlige konflikter og eksplicit modevalg. Eksisterende lokale data må ikke automatisk uploades ved login. 017 alene beviser ikke synkroniseret app eller offline-reconnect; se018-evidens i STATUS/HOUSEHOLD_SYNC.md. Recovery/restore, migration/rollback i separat miljø, misbrugsgrænser og fuld releaseaccept forbliver særskilte gates. Disse gates ligger i018/019/023/020 og fysisk ejeraccept. Ingen sikker produktionsrelease påstås.

## Drift og tilbageførsel

Migrationerne anvendes i rækkefølge gennem godkendt CLI/API; Edge deployes med `--use-api --no-verify-jwt`, og in-function Auth skal altid bevares. Privilegerede credentials er lokale, Windows-DPAPI-krypterede og indlæses kortvarigt i procesmiljøet. SQL/Edge deploy er kun foretaget på det godkendte testprojekt; CLI's generelle navn “production” betyder projektets primære database, ikke godkendelse af private produktionsdata.

Stop frontendforbindelsen og revert frontendcommit for at gå tilbage til lokalappen; lokale data er bevaret. Slet ikke cloudtabeller som rollback. Gendan serverkode til en kendt kompatibel version; schema-downgrade kræver eksport/restoreprøve i019 først. Gratisniveauets pause/kvoter er begrænsninger, ikke lovet oppetid eller backupgaranti.
