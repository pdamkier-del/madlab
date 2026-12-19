# MADLAB-125 — uafhængigt Codex-review af Goma
Dato: 18. december 2026. Kun syntetiske, offline data. Ingen ændring af PR49–51-koden, live-kald, credentials, integration, merge eller deployment.

## Præcise kandidater og konklusion

| PR | Commit | Resultat |
|---|---|---|
| 49 / MADLAB-124 | a861ae8216154eb815d65e58d25546a042af1dbd | Accepteret som isoleret offline adapterprototype; ikke produktionsintegration |
| 48 / kontrolreference | 6924196f0f6a273c5f5f1ab13933e0c8925e238d | 23 selvstændige kontrolassertions består; afgrænset reference, ikke komplet solverbevis |
| 50 / refresh-policy | 803969f5d57fdb127c6371cb630035ad64ae9729 | Afgrænset offline accept med P3-bemærkning om ekstrem tids-overflow |
| 51 / katalogbro | f406496ac9bd4f61fdabebb031d79958562dd2b1 | REQUEST CHANGES: R1 og R2 nedenfor reproduceret |

De tre PR-heads blev kontrolleret igen under reviewet og var uændrede. Separate detached worktrees blev brugt til eksakte kandidater. Ingen af dem er rettet af reviewer. Godkendelse gælder kun de nævnte isolerede kontrakter; 062/063/123/021/025 er ikke godkendt eller ændret.

## Faktisk udførte tests

| Eksakt kandidat | Hele Node-testsuiten | Python unittest | Backendfingerprint |
|---|---:|---:|---|
| PR49 | 253 bestået, 0 fejl | 3 bestået | matcher ed69f290161ffa7b0e82f84d742fd108030aa198de41ebe504a2ab68b3a7d4bd |
| PR50 | 254 bestået, 0 fejl | 3 bestået | samme fingerprint, check bestået |
| PR51 | 255 bestået, 0 fejl | 3 bestået | samme fingerprint, check bestået |

Kommandoer på hver kandidat: `node --test tests/*.test.js`, `python -B -m unittest discover -s tests -p '*_test.py'`, `node scripts/fingerprint-backend.mjs --check`. Lokal Node v24.22.3 og eksisterende datf Python 3.12.16; ingen installation.

Desuden separat kørt:
- PR49: `node --test tests/goma-prototype.test.js`: 1 Node-test med 40 assertions.
- PR48: `node review/goma-coverage-oracle.mjs`: 23 assertions, ikke en del af almindelig CI. Testet fil matcher Git-blob 69b769aa583daae94bc72e23eba0296ce723854e.
- PR50: `node --test tests/goma-refresh-policy.test.js`: 1 Node-test med 33 assertions.
- PR51: `node --test tests/goma-catalog-bridge.test.js`: 2 Node-tests, herunder 37 bridge-assertions og faktisk mock-adapter → SKU-validator; manuel observationsvalidator afviser output.
- 14 egne beståede kontrolgrupper: aktuelle/ukendte/fremtidige/historiske priser, nul kontra null, rækkefølge og gentagelser ved adapterkonflikt, ændret variant/pakning, ingen mutation, manuel/local gate, dokumenteret stale-snapshot/CAS-krav, revocation-grænse, udløbet lease, overflow ved reserve/Retry-After, kvotebevarelse ved genstart og separat heltalspakningskontrol via oracle.
- De tre nye regressioner i `review/goma-review-125-regressions.mjs` fejler som forventet på de urørte kandidater: 0 pass / 3 fail. R1/R2 er blokerende fund i PR51; R3 er en lavprioritets grænsefejl i PR50. De er ikke omtalt som beståede tests.

De samlede Node-tal er overlappende suites og må ikke lægges sammen som forskellige tests. 133 eksisterende assertions er heller ikke 133 Node-testcases.

## R1 — P2: Kasserede eksakte konflikter forsvinder før overlapkontrol (PR51)

Sted: `review/goma-catalog-bridge.mjs`, linje 49–59, eksakt f406496a.

Samme syntetiske vare/kæde/dag:
1. A: 1.295 øre, gyldighed 9.–12. marts 2026.
2. B: 100 øre, samme gyldighed og identitet.
3. C: 500 øre, overlappende 8.–14. marts.

A og B markeres korrekt som konflikt, men slettes fra evidence før overlapgrupperne bygges. C sammenlignes derfor ikke længere med de modstridende fakta og kommer ud som kandidat. Faktisk output: candidates=[500 øre, 8.–14. marts], rejected={"conflicting-evidence":1}. Reproduceret i tre inputrækkefølger.

Dette er ikke et krav om et persistent produktionsledger eller en global solver: fejlen findes i én afgrænset projectGomaCatalog-kørsel med tre gyldige batches. Dokumentet nævner begrænsningen, men kandidaten er stadig i strid med den konservative konfliktkarantæne, der ønskes samlet. Den eksplicitte dokumentation er derfor ikke i sig selv accept af samling.

Bevar konfliktfakta/identiteter gennem overlapkontrollen eller afvis produktgruppen konservativt, og tilføj tests for inputrækkefølge, gentagne observationer og kompatible ikke-overlappende perioder. Retningen er et reviewforslag; ingen rettelse er implementeret.

## R2 — P2: En kendt adapterkonflikt kan genindføres fra et andet batch (PR51 / adaptergrænse)

Sted: PR51 batch/observation-løkken samt PR49 `review/goma-adapter-prototype.mjs` linje 88–89.

En faktisk PR49 mock-lookup med A=1.295 øre og B=100 øre for samme aktuelle vare returnerer observations=[] og rejected={"conflicting-duplicate":1}. En anden lookup fra compare_prices returnerer A. projectGomaCatalog([conflictingBatch, otherBatch]) returnerer herefter én kandidat og rejected={}.

Dette er to batches for samme dato i samme bridge-kørsel, ikke en antagelse om cache eller senere produktionssynk. Broen ignorerer den eksisterende konfliktsignalering; adapterens tæller identificerer heller ikke den berørte vare. Accepteret PR49-kontrakt er stadig afgrænset per-response; den garanterer ikke persistent konfliktsporing. Problemet blokerer derfor PR51/samlingen, ikke en efterfølgende selvstændig deployment, som slet ikke er tilladt.

For samlingen: bevar en valideret konfliktidentitet over grænsen eller stop konservativt, når konflikter ikke kan placeres sikkert. Hvis adapterens outputkontrakt ændres, skal den ændrede PR49-kode også genreviewes. Ingen kildekode er rettet af reviewer.

## R3 — P3, ikke blokerende offline fund: Usikker nextAt ved ekstrem epoketid (PR50)

Sted: `review/goma-refresh-policy.mjs`, quota-grenen i decision.

Med en ellers gyldig syntetisk konfiguration (maxCallsPerWindow=1, windowSeconds=1000, anchor=0) og now=Number.MAX_SAFE_INTEGER-100 kan en reservation afsluttes inden for safe range. Næste quota-afvisning returnerer nextAt=9007199254741000, hvor Number.isSafeInteger(nextAt) er false. Reserve- og Retry-After-overflow bliver derimod korrekt afvist.

Dette er en ekstrem, urealistisk kalenderhorisont og ingen demonstreret kvoteomgåelse eller netværksaktivitet. Afgrænset offline prototype kan accepteres med bemærkningen. Før egentlig tidsstyring: begræns understøttet epoketid eller kontrollér alle nextAt-additioner og returnér eksplicit ukendt/fejl. R3-regressionen fejler fortsat på den nuværende kandidat.

## Accepterede og uafklarede grænser

PR49 er isoleret, transporten er udelukkende mock i test, penge/pakker/datoer valideres, og ukendt pris er ikke nul. Output kan hverken blive en manuel observation eller bekræftet lokal kurv. PR48 er kun en lille regnereference med ét godkendt SKU pr. vare. PR50 kræver dokumenteret ekstern CAS/persistens, tilladelser, kvotevilkår og håndtering af igangværende revocation; stale snapshots og kalders undertrykkelse af et tilbagekaldt resultat er udtrykkeligt ikke løst af det rene modul. Disse afgrænsninger er ikke omdøbt til implementerede funktioner.

CI på de eksakte PR49/50/51-heads er uafhængigt kontrolleret: runs 50146489222 / 50155846448 / 50159380722 har test success, build/deploy skipped. Ingen frisk lokal browser-, SQL-, hosted Auth-, telefon-, leverandør- eller deployment-test er påstået i dette review. Eksisterende CI-browsertrin er kontrolleret som jobstatus, ikke genkørt lokalt.

## Reproduktion

Hent eksakte commits i tre separate checkouts med mappenavne pr49, pr50 og pr51 under samme forælder. Sæt miljøvariablen GOMA_REVIEW_ROOT til denne forælder og kør:
```text
node --test review/goma-review-125-regressions.mjs
```
Forvent tre fejlede tests på de nævnte commits. Filerne er review-evidens og er ikke tilføjet til applikationens normale testsuite.

## Status, tid og næste skridt

MADLAB-124 kan afsluttes som den isolerede, uafhængigt accepterede PR49-prototype, ikke som aktiv Goma-integration. MADLAB-125 blokeres på forfatterrettelse og uafhængigt genreview af R1/R2; behold reviewreservationen. Ingen samlet kandidat/combined CI oprettes, da forudsætningen om rene enkeltdele ikke er opfyldt. R3 er et særskilt lavprioritets fund.

Målt reviewvindue 08:01:41–08:10:36 UTC den 18. december 2026: 535 sekunder faktisk sessionstid inklusive tests, værktøjsventetid og koordinering, ikke CPU-tid. Efterfølgende publicering/planopdatering ligger uden for dette minimum og tælles ikke igen. Tidligere dokumenterede målehuller består. Revideret rest for 125: ét afgrænset genreview efter forfatterrettelser (lav sikkerhed; eventuelle nye fund kan kræve mere), plus ekstern ventetid. Ingen kalendergaranti for integration eller release; 062, 063, 123 og fysisk021 afventer deres egne gates.
