# MADLAB-030 · Katalogreview
Dato: 2026-12-08. Redaktionelt katalogreview, ikke aktivt produktionskatalog.
Kilde: INGREDIENT_CANDIDATES.tsv, blob 483c40aee31e4662574cd1830af9b6656a1bbe04. Resultat: INGREDIENT_REVIEW.tsv, commit e8012a78eebf8d23c318fbacdd208542647c6ba6.
## Resultat
Alle 649 kandidater gennemgået i 18 kategoribatches med særskilt identitet, family, søgealiaser, fysisk form, behandling, basis og reviewstatus. 610 fødevareposter er redaktionelt egnede som katalogvalg (inkl. legacy); 20 fødevareposter sættes til afklaring. 18 husholdningsposter egnede, én afklaring. Dermed 628 katalogegnede poster, 21 hold. Egnede betyder navngivne, relevante ingrediens-/varevalg, ikke dokumenteret lokal butikstilgængelighed, færdige ernæringsdata eller godkendte substitutioner. Specialvarer har særskilt indikativ markering; også general_unverified er uverificeret butikstilgængelighed. Ingen SKU, pris, pakning eller lagerstatus opfundet.
| Kategori | Total | Egnede | Hold |
|---|---:|---:|---:|
| Korn | 76 | 72 | 4 |
| Grønt | 88 | 88 | 0 |
| Bælgfrugt | 24 | 24 | 0 |
| Frugt | 53 | 52 | 1 |
| Olie | 10 | 10 | 0 |
| Mejeri | 56 | 55 | 1 |
| Urter | 19 | 19 | 0 |
| Krydderi | 53 | 52 | 1 |
| Sauce | 75 | 73 | 2 |
| Svampe | 12 | 12 | 0 |
| Nødder | 18 | 18 | 0 |
| Planteprotein | 7 | 6 | 1 |
| Kød | 61 | 56 | 5 |
| Fisk | 37 | 35 | 2 |
| Æg | 3 | 3 | 0 |
| Bagning | 22 | 19 | 3 |
| Drikke | 16 | 16 | 0 |
| Husholdning | 19 | 18 | 1 |
## Fortolkning
Familier er redaktionelle relationer, ikke nødvendigvis botanisk taksonomi eller ækvivalens. F.eks. tomat, passata og tomatpuré; rå/frosne ærter; tør/drænet kikært; grøn/hvid asparges; generiske ris og rissorter; rå/røget laks. Hvor ingen familie er afgrænset anvendes singleton. Ingen automatisk ernærings-, sæson-, lager- eller substitutionsarv. Parmesan/Grana Padano og basilikum/thai-basilikum er bevidst kun relaterede; ikke identiske.
Bevar id/navn/kategori/form/enhed fra input; nye kolonner er en review-overlay. Legacy-ID'er må ikke ændres. Status hold_clarification betyder behold kandidat-id, men ikke aktivér uden afklaring. Alias er alene søgeindeks; normalisér æ/ø/å forsigtigt, returnér flere valg ved tvetydighed. Entrecôte/ribeye, kokosmel/revet kokos, generiske ris, kålroe/kålrabi og blandingsprodukter er behandlet eksplicit. Kokosflager holdes indtil præcis teksturbeskrivelse. De 21 hold har individuel grund.
Treatment, physical og basis er uafhængige foreløbige akser. Drained er ikke en påstand om sikker tilberedning; raw/frozen/smoked/fermented siger ikke noget om sikkerhed eller holdbarhed. Komplekse produkter kan kræve flere behandlingstrin og produktdeklaration. Mass_basis_unverified betyder ikke spiselig vægt; ml og stk kræver dokumenteret konvertering til ernæring, ben/skaller kræver udbytte. Nonfood udelukkes. Ingen lagerplacering afledt. Pilotens specialvaremarkering er ikke en udtømmende klassifikation.
## Kontrol (efter genhentning fra GitHub)
649 unikke id'er; samtlige originale første fem kolonner bevaret i samme rækkefølge; 22 legacy-rækker; 13 kolonner på samtlige rækker; gyldige familiekoder/statusser; alle 19 nonfood markeret nonfood basis; 610 fødevareposter uden hold; ingen nøjagtig alias-/navnekollision ved lowercase og fjernelse af diakritik. Det er ikke bevis for fravær af alle sproglige eller semantiske overlaps. Ingen app-CI eller praktisk supermarkedsundersøgelse udført som del af reviewet.
## Overdragelse
MADLAB-031: importér review som overlay, bevar id'er og enheder, hold afklaringsrækker ude af default-aktivering, verificér migrations- og søgetests, returnér tvetydige aliaser som valg. Kræver fortsat MADLAB-029 og MADLAB-016; ingen softwareændring her.
MADLAB-035: match Frida efter faktisk kilde og basis, ingen inferens fra family. MADLAB-032/033: særskilt sæsonmatch efter form og eksplicit scope. MADLAB-037: uafhængig datakvalitetsgate før produktion.
