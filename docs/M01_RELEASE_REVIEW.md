# M01 · Overdragelse til uafhængig MADLAB-020-review

## Leverancer og kontrakt

Bindende Masterplanv0.2: præcis Indkøb · Mit køkken · Ugeplan (standard), opskrifter og øvrige funktioner underordnet. Ingen krav om ugedage. Basal manuel plan med individuelle portioner, samlet ekstra indkøbsbehov, delkøb, faktisk tilberedning, historik, undo, skip og tom-plan-genstart. Fulde dynamiske præferencefiltre/solver,150opskrifter og aktuelle tilbud er senere milepæle og påstås ikke leveret her.

- PR8: lokal v2-kontrakt og tre-siders cyklus;016 teknisk accepteret.
- PR12: verificeret Auth, invitation/revocation, private tabeller og atomiske serverberegnede commands;017 teknisk accepteret.
- PR13: eksplicit syntetisk cloudmode, durable IndexedDB-outbox, firesekunders polling og synlige konflikter;018 teknisk accepteret.
- PR14: konsistent ejerbackup, browserkryptering, sletning og isoleret PostgreSQL-restore;019 teknisk accepteret i dokumenteret testscope.
-023: faktisk HTTPS-frontend med privat autentificeret Frankfurt-testbackend. Se seneste STATUS og den daterede verified-report.json for version og faktisk resultat; testkode alene er ikke bevis for bestået kørsel.

Ingen private husstandsdata eller betaling er godkendt. Offentlig frontend indeholder ingen credentials/projektkonfiguration og ingen private records. Login alene uploader ikke eksisterende lokaldata; syntetisk cloudmode vælges udtrykkeligt. Alle testkonti oprettes med example.invalid og slettes bagefter.

## Evidens til reviewer

`tests/backend/acceptance.mjs` tester virkelige HTTPS-RPC/Edge/Auth og to separate desktop-/telefonstørrelsesprofiler. Den aktuelle rapport skal identificere både frontend-SHA/URL og backendens deploymentversion. Dækningen omfatter direkte fremmed/anonym API-adgang, browser kan ikke kalde privilegeret commit, invitation/engangsbrug/revocation, receipt-retur efter medlemskontrol under husstandslås og en faktisk køet SQL-retry bag revocation.

Shared UI-prøven dækker delt liste/checkoff/delkøb/lagerstatus, usendt formularbevarelse, IndexedDB-reload med nyt login, offline edit/delete-konflikt,4slot2/3/4/2portioner, aggregate behov og manuelle linjers bevarelse, offline cook mod online cook uden dobbelt effekt, undo/skip/tomplan/genstart, bevaret lokal123g-fixture og aktiv cached visning skjult efter revocation. Konkrete regressioner ligger også i37Node-tests og M01/shopping/PWA-browserpakkerne.

`tests/backend/recovery-report.json` dokumenterer19 separate kontroller: krypteret eksport fra rigtig syntetisk HTTPS-kilde, mobilbrowserdownload/sletning, fem uændrede produktmigrationer på separat PostgreSQL/PGlite0.6.3, fuld state/receipt-bevarelse, replay/isolation og transaktionsrollback. Auth på mål er en SQL-kompatibilitetsharness, **ikke** gendannet Supabase Auth-service. RTO-millisekunderne er lokal testtid; ingen produktions-SLA. Se PRIVATE_RECOVERY.md.

## Åbne releasebeslutninger og reviewpunkter

Dette er engineeringens syntetiske testleverance.020 er en separat ChatGPT-opgave; Codex har ikke accepteret på dens vegne. Reviewer skal reproducere fund og overdrage nødvendige rettelser til024.021 kræver to faktiske telefoner og ejeraccept efter024.025 må først frigive det aftalte scope efter disse gates.

Vurder især:

- Egne per-user/household-rate limits og misbrugs-/kvotealarm er endnu ikke implementeret; der er funktionsgrænse på payload og udbyderens platformgrænser. Vurder dette før privat release; platformgrænser er ikke et bevist komplet misbrugsværn.
- Password-login til administrativt oprettede syntetiske konti, tokens kun i hukommelsen og lukket signup er prøvet. Privat onboarding, PKCE/emaillevering, password recovery og vedvarende mobil-login er ikke prøvet. Ingen rigtige konti eller SMTP er konfigureret.
- Backup er manuel og krypteret. Ekstern destination, automatisk retention, nøgledeponering, sletning fra gamle backups og fuld Supabase Auth/provider-disaster-recovery kræver fortsat afklaring. Ingen produktions-RPO/RTO må udledes af lokal restore.
- IndexedDB beholder en identitetsafgrænset syntetisk cache/kø. Revocation skjuler den i appen og afviser serveradgang, men kan ikke tilbagekalde tidligere downloads eller lokale kopier. Vurder privat cachepolitik, delt enhed, logout og XSS/trusted-device-antagelser.
- Strikt revisionskonflikt er valgt frem for tavs sammenfletning. Bruger kan eksportere/kassere køen og indtaste ønskede ændringer igen. Vurder forståelighed på faktisk telefon og offline supermarket-flow.
- Provider-/databehandler-/region-/budgetbeslutningen dækker kun0kr syntetisk Frankfurt-test. Private data kræver særskilt ejerbeslutning og relevante sikkerheds-/adgangskrav.

## Reproduktion uden secrets i Git

Offentlig CI kører Node- og lokale browser/PWA-tests uden privilegerede nøgler. De eksplicit godkendte backend-/recoveryprøver læser credentials fra kortvarigt procesmiljø og har synthetic-only guard. Lokale credentials er DPAPI-beskyttede udenfor checkouts. Kør aldrig privilegerede prøver mod et ukontrolleret projekt. Rapporter indeholder kun testnavne, metadata og krypteret filhash; ingen payload, konto-id, projektref eller nøgle. Ændr ikke Smertelab/FPL-automatiseringer eller deres holds.
