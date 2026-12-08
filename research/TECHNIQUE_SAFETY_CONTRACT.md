# MADLAB-080 · Teknikregister og sikkerhedsgate
2026-12-08. Forskningskontrakt. Se TECHNIQUE_REGISTER.json (commit f877e70accb84fe035fa4745bc19ad29b135b650).
## Leverance
18 teknikopslag, 18 udstyrsklasser, 30 kilder med konkret locator, adgangsniveau og dato. Ingen privat udstyrskonfiguration, fabrikat eller model antaget. Udstyrsfeltet angiver relevante klasser, ikke nødvendigvis at alle skal bruges samtidig: eksempelvis alternative blendere. En konkret procedure skal definere sin egen udstyrskombination (allOf/anyOf). Ingen fuldtekstgennemgang påstået for abstracts eller indekserede passager; officielle danske sider om sous vide, fermentering og botulisme læst. Originale parafraser, ingen eksterne protokoller, figurer eller datatabeller kopieret.
## Faglige skel
Vakuum: vakuumtromling, kammermaskine og kantforsegling er ikke samme proces. V1/V2 underbygger kontekstafhængig optagelse; ingen generel hastighedsfaktor. V3/H5: fjernelse af luft er ikke sterilisering.
Airfryer: tvungen konvektion, fordampning og skorpe; brun overflade er ikke en kernemåling. M2/B2.
Emulsion: dråbefysik og grænseflade; fysisk stabilitet er ikke mikrobiologisk sikkerhed. E1/E2.
Fermentering: mikrobiologisk omsætning; pH, tid, temperatur, saltbasis og matrix skal kontrolleres i konkret procedure. F1/F2/H5. Ingen generisk sikkerhedsgrænse.
Sous vide: varmeoverførsel, tykkelse og tid; kernetemperaturmodellering alene giver ikke pasteuriserings- eller holdbarhedsbevis. H1/H2/H4.
Maillard og karamellisering: særskilte mekanismer; ingen universel temperaturtærskel eller kvalitetsscore. B1/B3. Akrylamid er selvstændig begrænsning ved kartofler.
Flambering/torch: L1/L3 adskiller varme, flamme og ethanolrest; ingen generel smagsgevinst eller alkoholfrihed. L2 er generel brandvejledning, ikke specifik flamberingsgodkendelse. Flammefri alkoholfri sauce eller udeladelse af bruning er separate opskriftshypoteser. Ingen praktisk flammeinstruktion.
Pasta: D1 beskriver hydrering og proteinstruktur, hovedsagelig semuljepasta; ikke en valideret frisk æggepastarecept. D2 advarer mod råt mel/dej.
Infusion og espresso: matrix, ekstraktion og strømning; C1 dokumenterer betydningen af ikke-uniformt flow. I1 omhandler te i vand, ikke olieinfusion eller andre substrater. Reduktion: massebalance under fordampning, men ingen konserverings- eller alkoholfrihedspåstand. Labneh-inspiration: Y1/Y2 om serumseparation; valle og tilbageholdt masse er særskilte output, ingen standardudbytte. Måleinstrumenter: P1/P2 om kalibrering og måleusikkerhed; måledata er ikke i sig selv sikkerhedsbevis.
## Sikkerhedsgate (binding for Codex)
Teknikbeskrivelse og procedure er adskilte versionsstyrede records. Default education-only. Handlingsklarhed er en afledt beslutning, ikke et redigerbart flag i browseren. En procedure kan kun fremgå som opskrift, genereret indkøb, projektkalender eller automatisk lagerhandling, når alle følgende er eksplicit godkendt:
- procedure ID/revision og specifik råvare, form, geometri/mængde, ønsket output, anvendelse og brugergruppe; faktisk læst relevant myndighedsvejledning med URL, locator, dato og scope; dokumenteret valideret fremgangsmåde med konkret kritisk grænse, enheder, holdetid hvis relevant, målepunkt og usikkerhed. Generel kilde til teknik er ikke en procedure. En erhvervsvejledning er ikke automatisk anvendelig i privat køkken.
- Udstyrskrav allOf/anyOf, dokumenteret faktisk kompatibilitet, fødevarekontaktmaterialer, kalibrering og fabrikantbegrænsninger. Ukendt type eller kapacitet lukker gaten, når den er nødvendig.
- Relevante risikokontroller for råt/spiseklart, temperatur/tid, kølekæde, emballage, saltbasis, syre/fermentering, tryk, allergener, brand, opbevaring, nedkøling/genopvarmning; konkrete grænser for afvigelse, afvisning og kassation. Ikke-relevante felter skal have begrundelse, ikke tavs default. pH/idealteori må aldrig være eneste safety evidence.
- Reviewstatus, reviewer, versionshash og reviewdato; ingen udløbet/tilbagetrukket procedure eller ændret råvare/udstyr uden ny validering. I tvivlstilfælde vis undervisning og forklaring, ingen automatisk omregning eller alternativ tids-/temperaturplan.
- Planlagt/igangværende batch giver ingen spiseklar beholdning. Faktiske kritiske observationer og afvigelser kontrolleres før bekræftet output; forventet procesresultat må ikke vises som faktisk måling. En mislykket proces eller ukendt nødvendig måling kan ikke frigives ved bare at markere færdig.
Alle 18 aktuelle opslag er education-only: procedure=null, approved=false, validerede parameterintervaller, tid og udbytte null. Mekanismer er kvalitative, ikke beregnede processikkerhedsparametre. Alternativer er forslag til selvstændigt review, ikke aktiveret vejledning.
## Acceptfixtures for senere motor (ikke kørt som runtime)
1. Ukendt vakuummaskine -> ingen vakuummarinering eller holdbarhedsforlængelse.
2. Kun pH-værdi uden valideret procedure -> ingen frigivelse.
3. Sous vide med kun badtemperatur/idealmodel -> afvis.
4. Ændret geometri eller råvare uden ny validering -> afvis.
5. Køkkenbrænder med generel brugsvejledning men uden relevant specifik sikkerhedsprocedure -> education-only; flammefri alternativbeskrivelse tilgængelig.
6. Faktisk proceskritisk måling mangler/afviger -> ingen batchoutput til lager.
7. Hypotetisk syntetisk komplet godkendelsesrecord kan passere samtlige deklarerede gates; ændring af hver enkelt nødvendig gate skal afvise. Syntetisk record må ikke indeholde en virkelig fødevareprocedure eller blive vist som opskrift.
8. Brugerens almindelige opskrifter er uafhængige af hobbyprojekt; udstyrsforslag og kalender kun efter opt-in.
## Verifikation og handoff
Genhentet JSON kontrolleret: unikke teknik-/udstyrs-ID'er, dækningskrav, mekanisme/input/output, gyldige udstyrsreferencer, kildelocatorer, officielle safety references, alle gates lukkede, flammefri alternativer. Ingen praktisk forsøg, valideret procedure, app-CI eller ændring i src. MADLAB-081 er ejerens private udstyrsafklaring; 082 komponentgraf og 084 idealiserede modeller er næste uafhængige researchopgaver. 083/085 implementering efter forudsætninger, 086 uafhængig sikkerheds- og fagreview. Ingen aktivering af risikoteknik uden konkret validering.
