# Madlab · Sæson og råvaregrundlag
2026-12-08 · Forskningspakke R01 · Implementeringsforslag til Codex, ikke en aktiv funktion.

## Formål og afgrænsning
Dansk sæson som redaktionel, månedlig kontekst for friske råvarer. Frisk høst, dansk lagervare, drivhus og faktisk import/oprindelse skal være forskellige begreber. En kalender fortæller ikke, hvor en bestemt pakke er dyrket, hvor frisk den er, dens pris, klimaaftryk eller fødevaresikkerhed. Et lagerpartis faktiske oprindelse, tilstand og datoer kommer fra bruger/etiket. Importerede, frosne og konserverede varer er tilladte. Årstid må aldrig blokere brug af sikker eksisterende beholdning eller en kulturelt væsentlig ingrediens.

## Kilder og status
- SZN01: Fødevarestyrelsen, [Plakater med sæsonens frugt og grønt](https://www.foedevarestyrelsen.dk/publikationer/2024/plakater-med-saesonens-frugt-og-groent), 2024. Officiel inspiration; landingssiden kontrolleret 2026-12-08, ikke komplet dataudtræk.
- SZN02: Forbrugerrådet Tænk, [Vælg danske frugter og grøntsager i sæson](https://taenk.dk/forbrugerliv/mad-og-indkoeb/vaelg-danske-frugter-og-groentsager-i-saeson), 2024-12-02, månedsafsnit. Læst 2026-12-08. Tilgængelighed, ikke eksplicit friskhøst kontra lager.
- SZN03: Grøntsager.dk, [Sæsonkalender](https://groentsager.dk/saesonkalender/), 2026-10-17, afsnit Hvad betyder sæson? og Måned for måned. Læst 2026-12-08. Sekundær kilde, vejledende adskillelse af høst og lagervare; ikke garanti eller en fuldstændig licenseret database.
- SZN04: Københavns Kommune, [Råvarer i sæson](https://madopskrifter.kk.dk/raavarer-i-saeson). Landingsside læst 2026-12-08; PDF ikke gennemgået.
- N01: DTU Frida 5.5, [dataudgivelse](https://doi.org/10.11583/DTU.29500682). Udgivelsesside kontrolleret 2026-12-08. XLSX/ODS CC BY 4.0; dokumentationsfiler har særskilte vilkår. Ingen næringsrækker importeret i denne pakke.
Ingen plakater, billeder, beskyttet tekst eller komplette tredjepartstabeller kopieres. Ved en større maskinel import skal tilladelse og databaselicens afklares først.

## Datakontrakt
Separat sæsonprofil pr. råvaregruppe med stabilt id, region DK, kalender 1–12, form, dyrkningstype hvis kendt, kilde-id og locator, dato og evidensstatus. Hver af friskhøst og lagertilgængelighed har selvstændige månedslister; overlap tilladt. Ikke angivne måneder betyder ukendt/ikke dokumenteret, ikke umulig dyrkning eller butikstilgængelighed. Variantmatch er eksplicit: tomatgruppe til eksisterende tomat (cherry) må mærkes som gruppeestimat, ikke præcis sort. Frosne ærter, passata og rå tomater adskilles. Et datamatch må ikke automatisk ændre eksisterende katalog-id'er.

Pilot i SEASON_PILOT.json er håndudvalgte, konservative eksempler (ikke komplet kalender). Friskperioder afgrænset til fælles måneder i SZN02/SZN03, lagerperioder hvor SZN03 eksplicit angiver lager og SZN02 nævner varen. SZN02 bekræfter generel sæson, ikke dyrkningsmetode; drivhus angives efter SZN03. Udvid med faglig gennemgang og kilder for hver række, før produktionsbrug. Pilot-id'er er nye gruppenøgler undtagen eksplicitte catalogIds.

## UX
I dag: lille Sæsonens grønt-sektion, måned og råvarer, retter med råvarerne, ikke et ekstra primært menupunkt. Mit køkken: filter for sæson, og uafhængig filter for faktisk lager. Madplan: indstilling Ingen præference / Foretræk sæson / Vis sæsonalternativer (sidste viser en separat sammenligning). Kalender kan bladres; brug lokal Europe/Copenhagen-dato og planlagt maddag til inspiration, købsdag til indkøbsrelevans. Oprindelse på konkret vare vises kun fra faktisk registreret information. Ingen præcise påstande om prisbesparelse ud fra sæson alene.

## Matematisk kontrakt
Efter uafhængig validering af lager, datogrænser, budget, portionsbehov og kulinarisk gennemførlighed: beregn en separat indikator på indkøbte friske plantevarer. For hver relevant vare i påtænkt køb K, med masse q_i i spiselig gram, og dato d_i, sættes s_i = 1 for dokumenteret typisk friskhøst (friland eller drivhus, rapporteres separat), s_i = 0.5 for dokumenteret lagermåned uden dokumenteret friskhøst, ellers ukendt. Vægtene er en eksplicit redaktionel præference, ikke fysik eller empirisk klimavægt; justerbar. Kategorierne kan også vises uden numerisk score. S = sum(q_i*s_i)/sum(q_i) over kendte rækker; D = kendt relevant masse / samlet relevant masse. Vis S sammen med D og ukendt mængde; ingen score ved nul kendt masse. Hvis relevante masser er ukendte, markeres dækningen ufuldstændig. Undgå falsk præcision og sammenligning på forskellig dækning; rapportér separat friland, drivhus, lager, ukendt. Sæsonpotentiale betyder ikke faktisk dansk oprindelse. Et alternativ med lavere madspild eller lavere pris skal stadig kunne vælges. Start med forklarlige alternativer frem for at ændre eksisterende optimizer eller skjulte vægte. Ingen sæsonbonus på køb der kun er nødvendige for at øge scoren. Køb og brug af lager evalueres separat.

## Kulinariske hypoteser til senere review
- Vinter: grønkål i en varm linsegryde kan kræve længere tilberedning og fjernelse af grove stilke; ikke en generel erstatning for rå spinat i pita.
- Sommer: squash og tomat kan være en selvstændig grøntsagskomponent; i vinterversionen kan en gennemgået kål/rodfrugtkomponent være bedre end at erstatte alle tomater (syre og saucefunktion er anderledes).
- Forår: asparges som separat tilbehør med citron; ikke automatisk erstatning for en stivelsesbase.
Dette er nye Madlab-idéer, ikke dokumenterede smagsstudier eller godkendte substitutionsregler. Følg research/INGESTION.md før aktivering.

## Katalogarbejde R02–R05 (foreslået)
R02: Taksonomi og stabile id'er, aliaser, friske/tørrede/konserverede/frosne former, enheder, gruppe og kulinarisk rolle. Start med de eksisterende 22 varer; planlæg brede kategorier (grønt, frugt, kød/fisk/æg, mejeri, bælgfrugter, korn, fedt, krydderier, saucer, drikke, husholdning). Skeln ingredienser fra butikspakker og faktiske lagerpartier. Målet om 500 varer er en dækningsambition, ikke en anledning til falske data.
R03: Frida import og verificerede maps med korrekt spiselig basis, næringsdækning, version og licens. Ingen konvertering uden datagrundlag.
R04: Udvid sæsonprofiler og egne opskriftsskabeloner, start med gennemgåede retter til fire årstider. Region og identitet bevares; alle varianter valideres.
R05: Smag/teknik-regler med claim-level locator, evidens, helret, mængde og metode. Sikkerhed er et selvstændigt krav.

## Acceptance til Codex
1. Gyldige måneder 1–12, unikke profil-id'er, kendte kilde-id'er; overlap mellem frisk/lager må ikke dobbeltregnes.
2. Asparges maj versus december; gulerod december som lagervare; tomat sommer som drivhus, ikke bevis for pakkeoprindelse.
3. Ukendt profil, importvare, passata og frosne ærter: ingen opdigtet sæsonværdi; neutrale/udelukkede med korrekt forklaring. Ingen tvungen erstatning.
4. Månedsskifte og nytår, uafhængig købs-/maddato, dansk lokal dato.
5. Ingen dobbelttælling af indkøbt masse i fælles kurv; nul kendt masse giver ingen score; dækning og enheder testet. Planer med sikker eksisterende beholdning bevares.
6. Ingen priser, klimaaftryk, holdbarhed eller faktisk oprindelse afledt af kalenderen.
7. Mobile browserflows: filter, månedsskifte, forklaring, indstilling, plan med låst ret og manuel indkøbsliste bevares. Uafhængig simulator og tidligere tests skal bestå.
8. Sæsonmodul er sekundært til bindende SHARED_HOUSEHOLD.md; ingen ny backend eller ændring i privat datalagring i forskningsfasen.
