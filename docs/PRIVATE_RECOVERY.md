# Privat testbackup og isoleret restore · MADLAB-019

## Hvad er leveret

Husstandens ejer kan hente en fuld **krypteret** testbackup fra Husstand. Serveren kontrollerer ejerrollen under husstandens read-lås og eksporterer ét konsistent snapshot: state, revision, hændelser/historik, receipts, medlemsbindinger og migrationsversioner. Auth-emailfelter, invitationer, passwords, Auth-sessions og tokens medtages ikke. Brugerens egne noter/personnavne bevares som private state-data og kan naturligvis indeholde fritekst. Almindelige medlemmer og fremmede husstande kan ikke kalde export-RPC'en. Lokalappens eksisterende JSON-eksport er bevaret separat; fælles fuld backup bruger den krypterede ejerfunktion.

Filen krypteres i browserens Web Crypto med AES-256-GCM, tilfældig128bit salt/96bit nonce og en PBKDF2-HMAC-SHA256-afledt nøgle med600.000iterationer. Adgangssætningen kræver mindst16tegn; brug en lang tilfældig sætning og opbevar den separat fra filen. Nøglen/adgangssætningen gemmes ikke. Forkert adgangssætning, ændret ciphertext eller ukendt parameterformat afvises. Gemt fil indeholder kun envelope/ciphertext, ikke klartekstdata. Mistet adgangssætning kan ikke genskabes.

Ejeren kan desuden slette en valgt testhusstand efter indtastning af dens fulde navn og en særskilt bekræftelse. Serveren kræver ejerrolle og korrekt navn under samme husstandslås; FK-cascade fjerner husstand, medlemmer, receipts og invitationer. Ejerens Auth-konto og oprindelige lokale browserdata bevares. Tidligere downloadede kopier og backups slettes ikke af en server-sletning.

## Isoleret restoreprocedure

1. Stop skrivning i det berørte miljø og tag en ny krypteret eksport, hvis kilden stadig kan læses. Bevar original backup uændret. Denne fase giver ingen tilladelse til at bruge private data eller skifte produktion.
2. Opret et **separat tomt testmiljø**, anvend repoets fem ordnede SQL-migrationer og verificér ledger mod backupens præcise schemaVersions. Ingen destruktiv down-migration over aktive data.
3. Dekryptér i hukommelsen med `decryptBackup`. `scripts/restore-private.mjs` validerer v2-state, revision, schema, receipts og kildeejerskab og indsætter hele restore i én transaktion. Forkert/manglende receipt ruller hele indsættelsen tilbage.
4. Angiv eksplicit en ny, verificeret mål-ejer og et nyt husstands-id. Restore genskaber kun den nye ejerbinding. Den genåbner ingen gamle sessioner, invitationskoder eller andre medlemskaber. Historiske event-/receipt-actor-id'er bevares som proveniens; de er ikke nye loginidentiteter. Andre medlemmer skal inviteres/verificeres på ny efter separat vurdering. Tilbagekaldte medlemmer må ikke reaktiveres fra en gammel fil.
5. Sammenlign eksakt state, lots/mængder, plan/portioner, historie, events, revision og receipts. Gentag et tidligere køb med samme ID og kontrollér, at der ikke tilføjes stock. Kontrollér fremmed rolle via SQL/RPC og private tabelgrants. Afprøv mislykket migrations rollback og den tidligere kompatible read-kontrakt.
6. Før faktisk provider-/produktionsskift skal Supabase Auth-mapping, nyt login, Edge deployment og HTTPS-to-sessioners flow genverificeres på målprovider. Det kræver relevant adgang/ejergodkendelse. Ingen offentlig restore-API eller klient-snapshot-write er indført; scriptet er operatorværktøj til et isoleret mål.

## Faktisk prøve og begrænsninger

`tests/backend/recovery.mjs` læser den rigtige godkendte syntetiske Frankfurt-HTTPS-backend, laver en realistisk fixture med4retter/2-3-4-2portioner, køb, cook/undo/skip, manuelle behov og tilbagekaldt medlem og eksporterer/krypterer. Restore-målet er en separat in-process PostgreSQL-instans via PGlite0.6.3 med pgcrypto, ikke en ny cloudressource eller Windows-tjeneste. Samme fem produktmigrationer anvendes uændret. En lille `auth.users`/`auth.uid`-kompatibilitetsharness leverer den lokale SQL-identitet; dette er **ikke gendannelse af Supabase Auth-tjenesten**, og den påstand indgår ikke i accepten. Rigtige JWT-/invite-/revocation-tests er særskilt kørt mod Supabase i017/018.

Prøven kontrollerer også ejertjek, krypteret mobilbrowserdownload, forkert kodeord, transaktionsrollback ved inkonsistent backup, receipt-replay, SQL-isolation, mislykket schemaændring uden datatab og faktisk sletning/cascade i kildens database. Testkonti slettes. `recovery-report.json` indeholder kun testnavne, hash af den krypterede fil, tider og afgrænsninger. Ingen backup, adgangssætning, konto-/projektref eller credentials committes. Den lokale syntetiske testfil ligger i en ACL-beskyttet mappe udenfor Git; tilfældig testadgangssætning findes kun under prøven og er ikke en vedvarende backupnøgle.

Målt restoreMs omfatter opstart af den lokale tomme PostgreSQL-instans, migrationer, restore og kontrollen til dette checkpoint. backupAgeMs er alderen af den netop eksporterede syntetiske fixture ved prøvens slutning. **Ingen af disse tal er en produktions-RPO/RTO eller fuld driftsøvelse.** Daglig backup, ekstern destination,7daglige/4ugentlige retention, sletning fra gamle backups, nøgledeponering, provider-disaster-recovery og oppetid er endnu ikke aftalt eller målt. Manuel testbackup er ikke automatisk backup. Disse forhold skal afklares før private data;020-review og ejeraccept er bevaret.

## Reproduktion og kilder

Kør37Node-tests med `node --test tests/*.test.js`. Den privilegerede recoveryprøve kræver de eksplicitte syntetiske miljøvariabler/guard i scriptet og en lokal PGlite-pakkesti (`MADLAB_TEST_PGLITE`); credentials må aldrig stå i kommandohistorik eller offentlig CI. Ingen runtimeafhængighed tilføjes frontend.

PGlite testpakke0.6.3 er hentet fra den officielle npm-registry og verificeret mod SHA512-integrity:
`iTCYXXUbH81ZxLZ2A79/pOSpVfPlP2lzxmWSCKTfvI6C6MoXuouHPl/PJwSPbvdq9YzJX+Vqp0SmsmykrUAYOQ==`.
Apache-2.0; pakken redistribueres ikke i repo.

- [PGlite/pgcrypto](https://pglite.dev/extensions/): separat PostgreSQL-testinstans med den nødvendige udvidelse.
- [Officiel npm-pakke](https://www.npmjs.com/package/@electric-sql/pglite/v/0.6.3).
- [OWASP password-KDF-parametre](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html): reference for PBKDF2-HMAC-SHA256600.000iterationer; ingen FIPS-certificering eller generel sikkerhedscertificering påstås.


###031/052 integrationskandidater10December

Migration8tagger katalogkontrakten i owner-only eksport og bevarer rate-/medlemskabskontrol. Profilversion1/legacyuden versionsfelt understøttes; ukendt version og historik-/tællermismatch afvises før restore. Nye lokale12SQL-fixturekontroller for052 er ikke en ny hosted recoverytest eller SupabaseAuth-restaurering. Den hostede024-kandidat på7migrationer og dens19pinned recoverykontroller er uændret. Gamle0529/12-resultater er bevaret med dato i separat rapport. Efter review og samlet integration skal faktisk HTTPS-export, krypteret download og isoleret restore genkøres på det nye schema og eksakte kodefingerprint.
