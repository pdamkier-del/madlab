# Sidste praktiske test og release — forberedt, ikke udført

2026-12-12. Eksisterende acceptkrav MADLAB-021/025/022/057 samt 056/058 er uændrede. Dokumentet er et hjælpemiddel til at undgå gentaget arbejde, ikke en ny opgave eller en frigivelse. Læs AGENTS.md, docs/SHARED_HOUSEHOLD.md og den friske private plan først. Aktuel PR40 initial 91aeee80ad8c0b6cc2014c75fa16e25de886fac8 er ikke accepteret; ingen ny deployment.

## Før de to telefoner bruges

Codex/ChatGPT verificerer den accepterede integrerede revision, matchende frontend/Edge fingerprint, HTTPS/origin/headerkonfiguration, PWA-cacheopgradering, login/invite/revocation/logout, backup/recovery og rollback med eksisterende syntetisk miljø. Kontrollér både faktisk release og serverversion; lokal browser/SQL og grøn CI er ikke bevis for hosted login. Vent på godkendelse af relevant testudrulning. Ingen rigtige husstandsdata eller private fotos i testmiljø, Git, screenshots, logs eller rapporter. Brug kun godkendte syntetiske identiteter; ingen nye konti/tjenester/udgifter uden autorisation.

Registrér i privat testlog: kandidat-SHA, frontend/Edge fingerprint, testdato, browser/OS (ikke enheds-ID), resultater og afvigelser. Offentlig evidens må alene indeholde syntetiske værdier, revisionsreferencer og redigerede resultater. En fysisk prøve på to telefoner kan ikke erstattes af emulering.

## 021 — fysisk prøve (syntetisk, begge telefoner)

| Trin | Telefon A | Telefon B | Forventet resultat |
|---|---|---|---|
| P01 | Åbn godkendt HTTPS-kandidat, installér PWA | Installér samme revision, log ind via separat syntetisk identitet og invitation | Tre primære faner, fælles husstand; korrekt versionsstatus |
| P02 | Registrér syntetisk mælk som løbet tør | Åbn Indkøb | Én automatisk indkøbslinje, ingen lagerforøgelse |
| P03 | Markér linje købt (checkoff) | Tilføj manuel vare med mængde 2 stk | Checkoff alene ændrer ikke lager; manuel linje ses begge steder |
| P04 | Bekræft delkøb 1 stk af 2 | Kontrollér lager og restbehov | Præcis +1 stk og rest 1 stk; gentaget visning giver ikke dobbelt køb |
| P05 | Opret/godkend syntetisk opskrift med kendt mængde og kompatibel enhed | Bekræft fælles godkendelse; gennemgå opskriftsdetalje | Samme ID/version/status; intet lagertræk ved gem |
| P06 | Opret fire slots med 2/3/4/2 portioner; vælg fire egnede retter (manual eller valideret forslag) | Kontrollér 11 portioner og samlet indkøb; manuel restlinje består | Kun preview før bekræftelse; faktisk lager uændret ved planvalg |
| P07 | Lås én valgt ret, bekræft og genåbn | Kontrollér låst ret, variant, portioner og dato; prøv replan | Ingen tavs erstatning; konflikt forklares; manuel indkøbslinje bevares |
| P08 | Bekræft faktiske syntetiske køb og registrér præcis mængde | Åbn opskrift og registrér faktisk tilberedning | Én afsluttet ret forsvinder, eksakt lagerfradrag, historik bevares, ingen negativ beholdning |
| P09 | Se ændringen; fortryd, hvis de berørte partier er uændrede | Kontrollér gendannet aktiv ret og lager | Kompenserende hændelse, ikke sletning af historik |
| P10 | Afslut eller fjern resterende syntetiske retter | Opret ny plan fra tom visning | Fjern uden tilberedning trækker ikke lager, ny plan har friske instanser |
| P11 | Lav kontrolleret offlineændring, genforbind | Lav konfliktende syntetisk ændring | Tydelig offline/afventer/konflikt; ingen tavs overskrivning |
| P12 | Log ud, kontrollér låst privat visning; genlogin | Kontrollér fortsat autoriseret adgang | Ingen læk mellem login; recovery/backup kun efter eksisterende godkendte procedure |

Registrér bestået/fejl/ikke afprøvet for hvert trin. Ved reel fejl: stop yderligere writes, notér forventet/faktisk adfærd og revision, send syntetisk reproduktion til Codex/ChatGPT; ret og genafprøv. Ved to samtidige writes anvendes eksisterende konfliktprocedure, ikke gentaget tilfældig klikning. Afslut med fysisk ejergodkendelse (ikke automatisk). Syntetiske data ryddes kun efter eksisterende autoriseret procedure.

## 058 og 025 — teknisk handoff

058 afventer accepteret 056: sortér fund efter konsekvens (data/adgang/lagerintegritet først, hverdagsblokeringer dernæst). ChatGPT kan tage særskilt reserverede afgrænsede rettelser med uafhængig review; Codex beholder integration, release og gate. Genkør samme oracle/browser/SQL/hosted tests på nøjagtig korrigeret kandidat; dokumentér kendte begrænsninger, ikke kun grøn CI. 025 afventer fysisk 021, og relevante private gates skal være opfyldt før privat anvendelse. Kontrollér source fingerprint, cacheversion, autorisation, sikkerhedsheaders, to uafhængige autentificerede sessioner, backup/recovery/rollback og faktisk HTTPS release; registrér præcis SHA og testbeviser. Ingen automatisk mainmerge (kan udløse Pages), ny service eller udgift. Ved rollback stop writes og bevar nyere state; nedgradér eller strip aldrig nyere opskriftshistorik. Brug eksisterende godkendt rollbackprocedure med kompatibel syntetisk kopi, ikke produktionsforsøg.

## 022 — privat opsætning (kun efter accepteret 025 + 058)

Brug privat app, ikke syntetisk miljø. Indstil to personer, typiske portionsantal, faste varer, kapacitet i køl/frys/skab og udstyr; kontrollér defaults i UI. Startlager: varenavn/katalogmatch, faktisk mængde/enhed hvis kendt, placering, kendt dato, evt. pakningsgrundlag. Ukendte værdier må ikke opfindes. ChatGPT kan foreslå struktur ud fra privat liste eller fotos, men brugeren bekræfter konkrete matches/mængder, og intet sendes til Git. Begge gennemgår startopskrifter; gem godkend/fravælg/afventer. Egen opskrift er manual-only og ureviewet; ingen faglig sikkerhedsfrigivelse via husstandsgodkendelse. Brug faktiske præferencer først i privat app; ingen offentlig profil.

## 057 — én komplet uge

Start med fælles godkendt pulje; planlæg med forskellige portioner og mindst ét valgfrit ønske. Indkøb, registrér faktisk forbrug, se rester og afslut plan; prøv om muligt egen opskrift. Notér privat om forslag er brugbare, lager og indkøb er forståelige, og om der er spild eller ekstra arbejde. Hvis puljen er for lille eller data ukendt, forklar det, ikke automatisk fallback. ChatGPT kan efterfølgende analysere feedback og prioritere fejl uden at publicere private oplysninger. Ugepiloten kan ikke færdigmarkeres før den faktiske cyklus og godkendelse.

Ingen af de praktiske prøver er udført i denne forberedelse; ingen ændring af status/ejerskab/afhængigheder er berettiget alene af dette dokument.
