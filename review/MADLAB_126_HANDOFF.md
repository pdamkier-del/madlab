# MADLAB-126: uafhængigt ChatGPT-review

**REQUEST REVIEW, ikke selvaccept.** Kandidaten bygger på den accepterede
syntetiske samling PR53 `93e21fe5d2b4709ebbffe9cd54a192732f1e4321` og den
frigivne126 i den private plan. PR'ens head-SHA er den præcise kodekandidat;
CI/status og eventuelle efterfølgende metadata dokumenteres i PR-samtalen.

## Hvad der er leveret

Samlet mock-transport → normalisering → versioneret varig providerhistorik →
eksakt katalogmatch → særskilt indikativ visning eller eksplicit kvalificeret
syntetisk fysisk evidens → eksisterende joint ugevalg/pakker/rute → normal
planbekræftelse og Indkøb. Ingen ny optimizer eller hovedfane. Feed er fra uden
eksplicit syntetisk setup og enable. Selve setup aktiverer ikke feedet.

Moduler/promovering, schema, sikkerhedsgrænser, reproduktionskommandoer og
tilbageførsel er beskrevet i [integrationsdokumentet](../docs/GOMA_SYNTHETIC_INTEGRATION.md).
Reviewkontrakten er den ejergodkendte GOMA_FINISH_PLAN.md ved cdd5d741.
Ingen mainændring, merge, hosted migration eller deployment er udført.

## Faktisk lokale testbeviser

- 285/285 Node-tests, heraf23 nye integrationstests. Hele suiten og focused
  kørsler i `evidence-126/node.log` og `evidence-126/focused.log`.
- 3 Python-tests, alle kildekompilere og backendfingerprintcheck bestod.
- PR48-reference:23 separate oraclechecks bestod, ikke et globalt optimumbevis.
- 11 PostgreSQL/PGlite0.6.3-kontroller med alle eksisterende migrationer,
  RPC'er og roller. A/B-medlemmer, stale-CAS, receipt replay, fremmed husstand,
  private tabeller/servicegrænse, database dump/genåbning, tilbagekaldt adgang
  efter dispatch og krypteret eksport/separat gendannelse. `sql.log`/`sql.json`.
- Alle15 browserpakker bestod ved390/1440. Inkluderer eksisterende
  opskrift/lager/indkøb/sikkerhed/matrix/joint flow og ny syntetisk refresh,
  eksplicit planbekræftelse, grupperet indkøb, særskilt nonconfirmable
  kædevisning, offline, ingen eksterne requests og stadig tre faner.
  `browser.log`; final targeted rerun i `goma-browser-final.log`.
- PWA cache/offline, privat-cache-eksklusion, fejlet installation,
  to-fane-bevarelse og pinned a91617e-kodeopgradering bestod (`pwa.log`).
- Mobil/desktop Goma-screenshots blev faktisk visuelt inspiceret, ikke blot
  genereret. Ingen vandret overflow observeret/målt. Lokale billeder bevares
  sammen med testbeviserne; kun de to Goma-billeder er del af PR.

Runtimefingerprint: `sha256:1d3b22a11f85dec5f35de810cba6aa32d6323fbd484eda367aab7468ae2fac5f`.
Første browserforsøg nåede ikke separat lokal server; den reproducerbare
samme-proces testserver løste det. Prøvefixture havde fremtidig initialtid
(middag) og standsede korrekt ved clock-regression; ændret til midnat.
En forkert nav-selector blev rettet til eksisterende Hovedmenu. De grønne
endelige kørsler ovenfor er kørt efter disse testrettelser; intet produktguard
blev svækket. Historiske testlogs før rettelser påstås ikke som bestået.

## Særlige reviewer-kontroller

1. Ingen public/mock chain → manual/local promotion uden separat eksakt
   syntetisk fysisk attestation. Kontroller vare/form/pakke/basis, butikskæde,
   datoer, pris, freshness, entitlement, multibuy, opbevaring og volumen.
2. Konflikter, seneste ukendte/afviste observation og mislykket eller uafsluttet
   nyere kald må ikke genoplive ældre kendt pris. Historik bevares, max4batches
   stopper kald fremfor at slette noget. Samme SKU/store må ikke have to
   modstridende kvalifikationer. Eventuelle konservative blokeringer er tilsigtede.
3. Setup kan ikke nulstille kvote eller overskrive registry/policy. Reservation
   kræver frisk varig ACK, ikke sync-outboxens optimistiske view. Stale revision,
   replay, genstart, leaseudløb, timeout, revocation før/efter dispatch, overflows,
   Retry-After og ukendt kvote skal fejle sikkert. Kontroller server-ejet clock
   og immutable receipts i Edge-grænsen. Ingen token/fejltekst i varig state.
4. Kontrollér prisændret faktisk retvalg, låse, portionsantal, reserved staples,
   pakker, max2butikker, kapacitet og budget mod den eksisterende validator.
   Den nye lille multibuy-oracle er uafhængig heltalsoptælling; eksisterende
   joint-suite dækker mixed packs og flere butikker. Ingen globaloptimalitet.
5. Kædevisningen er bevidst indikativ, én SKU/råvare valgt efter enhedspris,
   højst to kæder og tre forskellige forslag. Den er ikke en verificeret lokal
   kurv eller en fuld pakkesolver; data/hårde grænser forbliver ukendte, og
   der er ingen bekræftelsesknap. Afstand bliver aldrig nul som fallback.
6. Gennemgå backup-version, ukendte/fremmede felter, gamle backups uden felt,
   krypteret restore, receipts og tidligere bekræftet plan. Refresh/forslag
   må ikke ændre faktisk lager, manualhistorik eller shopping/plan lydløst.

## Grænser og gates

SQL bruger auth.uid-shim i isoleret PGlite, ikke rigtige hosted Auth-sessions
eller flere PostgreSQL-netværksforbindelser. Konkurrerende projektioner tester
den eksisterende CAS; ægte server-multisession/provider/OAuth/hosted/fysiske
telefonprøver er ikke påstået. Mock-mode er en kontrolleret sammensætning,
ikke en sandbox for vilkårligt injiceret JavaScript. Ingen live-adapter findes.
Reelle grants, global kvote, cache/retention, vilkår og to-medlems visning
skal godkendes/verificeres i062/063;123 samt021/025 er stadig særskilte gates.

Bedøm **ACCEPT eller REQUEST CHANGES på præcis head-SHA**. Grøn CI er ikke
uafhængig accept. Ved fund: konkrete reproduktioner, fil/linje og konsekvens;
Codex retter og returnerer til nyt review. Ingen merge/deploy eller aktivering.
126 forbliver in_progress, indtil denne gate er opfyldt.

## Arbejdstid og rest

Første sikre checkpoint:2026-12-23 07:36:43–08:04:23UTC=1660s observeret
agentarbejde inkl. værktøjsventetid, tests og koordinering, ingen dobbeltregning
af parallelle testkørsler. Historisk målt minimum83911s → checkpoint85571s.
Den endelige sessionskvittering føres i frisk portfolio og PR-kommentar efter
publicering/CI. Det er faktisk sessionstid, ikke CPU-/tastaturtid.
Implementeringen er en teknisk reviewkandidat. Rest126 er review og evt.
rettelser, foreløbigt0,5–3aktive timer med lav sikkerhed plus reviewer-ventetid.
Dette frigiver ikke leverandør-, produktions- eller persondataarbejde.
