# Supabase – godkendt syntetisk Frankfurt-test

MADLAB-013 · 2026-12-09.

## Ejerbeslutning og faktisk kontrol

Ejer har godkendt Supabase med samlet budgetloft0DKK, præcis Frankfurt/eu-central-1 og udelukkende syntetiske testdata. En gratis organisation og et eksisterende London-testprojekt forelå. Et separat projekt `madlab-synthetic-frankfurt` blev oprettet via den officielle CLI og efterfølgende verificeret gennem Management API som eu-central-1 / ACTIVE_HEALTHY. Organisationens faktiske plan var free både før og efter oprettelsen. London-projektet blev ikke ændret eller slettet.

Dette afslutter013 som adgangs-/udbydergate **for syntetisk test**. Det er ikke en godkendelse af private husholdningsdata, betalingskort, Pro, betalte compute-størrelser, tilkøb, SMTP-abonnement eller produktionsdrift. Stop ved gratisgrænser; ingen automatisk upgrade. Supabases valgte projektregion er dokumenteret, ikke en generel påstand om at samtlige tjenesters behandling er EU-only.

## Versionslåst CLI og region

Officiel Supabase CLIv3.5.0, Windows amd64 ZIP, hentet fra [GitHub-release](https://github.com/supabase/cli/releases/tag/v3.5.0). ZIP-SHA-256 sammenholdt med udgivelsens asset-digest:

```text
a02d6d50ebf7462fe6bf5b2e9c602e573ac4a3d98f7c86a2eb4177544b23f284
```

[CLI-referencen](https://supabase.com/docs/reference/cli/supabase-projects-create) tilbyder eksplicit region. [Regionslisten](https://supabase.com/docs/guides/platform/regions) skelner mellem generel Europe og konkrete regioner; London er eu-west-2, Frankfurt eu-central-1. Et eksisterende projekts region kan ikke blot redigeres. Derfor ny testressource, ingen flytning/sletning af London.

Anvendt kommandostruktur (placeholders, ingen hemmeligheder i dette dokument):

```powershell
supabase login --no-browser --output-format text
supabase orgs list --output-format json
supabase projects list --output-format json
supabase projects create madlab-synthetic-frankfurt `
  --org-id <verified-free-organization-id> `
  --region eu-central-1 `
  --db-password $runtimePassword `
  --yes --output-format json
```

`runtimePassword` er en lokalt genereret hemmelighed i processens hukommelse, aldrig en literal i script, shellhistorik, log eller repository. Ingen `--size`, high-availability, paid add-on eller anden regionfallback blev anvendt. Oprettelsen stoppes ved forkert plan, uklar målorganisation, eksisterende mål i forkert region eller opbrugt gratiskvote. Før retry listes faktiske projekter, så en allerede vellykket oprettelse ikke gentages.

## Lokal adgang og hemmeligheder

Login foregik gennem Supabases browser-/verification-code-flow. Ingen personlig access token eller service-role/databasenøgle blev sendt til GitHub. CLIv3's plaintext fallback-token blev efter login konverteret til Windows DPAPI for den aktuelle bruger, rundturkontrolleret og plaintext-filen fjernet. Databasekodeordet er også DPAPI-krypteret. Filerne ligger i en privat lokal mappe uden for Git-checkouts med begrænset Windows-ACL, ikke under repo/supabase/.env. CLI får token i en kortlivet miljøvariabel, som ryddes efter kommandoen.

Konkrete kontoid'er, projektref, forbindelsesoplysninger og nøgler holdes i det lokale private manifest. Den offentlige frontend får ikke Management API-token, databasekodeord eller privilegeret nøgle. Offentlig publishable/anon-konfiguration er først relevant i017 efter sikkerhedskontrakten; den må ikke forveksles med privilegerede nøgler. Ingen hemmeligheder må kopieres ind i en offentlig issue, PR, portfolio eller STATUS.

## Testmiljøets grænser og næste gate

Der er oprettet en tom testressource, ikke en fungerende fælles app. Ingen private husholdningsdata er importeret. Login/invitation, RLS/husstandsisolering, atomiske serverkommandoer, revocation, offline-sync og restore er endnu ikke verificeret og skal gennem017–019 samt de uafhængige acceptgates. Konkrete email-/loginvalg afprøves med syntetiske konti uden betalt transport; privat produktionsonboarding kræver nyt ejervalg. Backup-/retentionsdrift er ikke erklæret løst af projektoprettelsen.

[Free-planen](https://supabase.com/pricing) var0USD/måned med to aktive projekter og pause efter inaktivitet ved kontrollen2026-12-09. Organisationen har nu både London- og Frankfurt-testprojekt; kvoten må ikke omgås gennem nye organisationer, sletning eller upgrade uden ejervalg. Ingen automatiske keep-alive-jobs er opsat. Aktuelle plan-/kvotevilkår skal kontrolleres igen før nye ressourcer eller drift.
