# Familieopslag → materialiserede behov → fælles lager og indkøb
2026-12-11. Afgrænset syntetisk reference for 053/056, ikke produktionsimplementering.

`node research/family_stock_week_reference.mjs` bruger de to eksisterende familieskabeloner og 103 redaktionelle profiler. 36 * 6 = 216 kombinationer er udtømmende gennemgået i et fast to-retters scenarie. 30/30 assertions bestod ved direkte kørsel i ChatGPT JS-værktøjet, ikke Node/CI. De to skabeloner beholder hver sin grundidentitet og forskellige køkkenlabels. Nært beslægtede grupper filtreres efter rolle, metode, form og enhed; øvrige grupper er ikke automatisk substituerbare. Alle kombinationer er uafprøvede preview-kandidater.

## Syntetisk resultat
Startlager: rødløg 100 g, drænede sorte bønner 240 g, portobello 250 g, jasminris 300 g, passata 250 g, spinat 75 g, olivenolie 50 ml, salt 10 g, stødt spidskommen 10 g, miso 24 g, sesam 10 g. Alle mængder, anvendelsesgrænser og priser er fiktive; dag 1 og 3 er modellens forbrugstidspunkter, ikke råd om holdbarhed.

- Faste førstevalg fra hver skabelon: 590 g syntetisk kassation inden dag 7 og 31 syntetiske prisenheder i indkøb.
- Valgte kombination: tomatgryde med rødløg, sorte bønner og jasminris; svamperis med portobello og jasminris. 0 g modelkassation, 0 ekstra indkøb; 15 g holdbart krydderi/salt og 20 ml olie tilbage.
- Bevis i netop denne fixture: ikke-negative waste/cash og opnået (0,0) under simple krav; ingen global optimalitet for virkelig ugeplan. 216/216 kan opfylde de forenklede behov via kendte syntetiske pakker, ikke certificeret fysisk eller kulinarisk gennemførlighed.
- Ved halveret rislager kræves kun én fælles pakke, og 350 g overskydende ris er brugbart terminalt lager, ikke spild. Ved portobello-udløb før ret 2 kan partiet ikke anvendes, og modellen registrerer 250 g modelkassation; ingen automatisk holdbarhedsforlængelse.
- Én SKU pr. vare, fiktive faste pakkepriser og absolutte udløbsdage; købsunderskud tilføjes i simuleringen ved behov. Under netop disse uændrede forudsætninger kan pakkerne samles i én kurv på dag 1, men ikke et bevis for én ugentlig indkøbstur i virkeligheden (kapacitet, købsdage, tilbud og leverancer mangler). Ingen gr/ml-summering, ukendt lager/egnethed/pris kan ikke certificere et køb, ingen dobbeltallokering. Materialiseringen muterer ikke lager.

## Overdragelse
Brug denne lille uafhængige fixture ved 053 og 056 til sammenligning af faktisk optimizer, ikke en ny parallel produktionssolver. Den faktiske motor skal fortsat håndtere reservationsbehov, mængde-/basis- og konverteringskilder, fulde sikkerheds- og helretsgates, kapacitet ved køb, låse, faktisk shopping confirmation, variable portioner, restlager og næringsdækning. Ingen automatiske forslag på ikke-godkendte skabeloner. Frida 035 er stadig blokeret; det officielle kildeudtræk er særskilt handoff. 042/045/053 forbliver Codex-ejede, 056 afventer afhængighederne. Ingen ændring i eksisterende acceptkriterier eller parkerede labs.
