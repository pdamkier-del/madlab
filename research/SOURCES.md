# Madlab scientific source registry
2026-12-02 — initial research by ChatGPT; Codex should consume this registry, not invent sources.
Status: bibliographic identity and stated scope verified through publisher, university, DOI or official source. Full-text review and extraction not completed for all items. No data copied/imported yet. Links are research inputs, not blanket permission to redistribute.

## Core sources
| ID | Source | Use | Access / qualification |
|---|---|---|---|
| G01 | Mouritsen & Risbo (eds.), The Emerging Science of Gastrophysics, Smag for Livet, https://w.smagforlivet.dk/artikler/smag04-emerging-science-gastrophysics | Food physics, culinary research | Online publication page; verify individual chapter terms |
| G02 | Mouritsen, The science of taste (2015), https://doi.org/10.1186/s13411-014-0028-3 | Multisensory taste, culture, texture | Journal article |
| G03 | Mouritsen (2016), Gastrophysics of the Oral Cavity, https://pubmed.ncbi.nlm.nih.gov/26891805/ | Texture, taste, smell, chemesthesis | Abstract verified |
| G04 | Sørensen et al. (2024), Gastrofysik og smagshåndværk, https://praxis.dk/produkt/gastrofysik-og-smagshandvaerk | Danish teaching book, sauces, vegetables, dairy, fish, meat, bread, desserts | Publisher description verified; obtain lawful access before chapter extraction |
| G05 | Mouritsen & Styrbæk (2017), Mouthfeel, https://www.jstor.org/stable/10.7312/mour18076 | Texture | Bibliographic record, book not fully reviewed |
| G06 | McGee (2004), On Food and Cooking, https://www.simonandschuster.net/books/On-Food-and-Cooking/Harold-McGee/9780684800011 | Food chemistry | Publisher description; book not fully reviewed |
| G07 | Modernist Cuisine, https://modernistcuisine.com/books/modernist-cuisine/volumes/ | Equipment and process fundamentals | Publisher table of contents; full books not reviewed |
| G08 | Harvard Science & Cooking (physics), https://pll.harvard.edu/course/science-cooking-haute-cuisine-soft-matter-science-physics | Soft matter, physical transformations | Course description |
| G09 | Harvard Science & Cooking (chemistry), https://pll.harvard.edu/course/science-and-cooking | Culinary chemistry and experiments | Course description |
| P01 | Ahn et al. (2011), Flavor network and the principles of food pairing, https://doi.org/10.1038/srep00196 | Cuisine-dependent ingredient pairing | Empirical association, not universal flavour law |
| P02 | Park et al. (2021), FlavorGraph, https://doi.org/10.1038/s41598-020-79422-8 ; https://github.com/lamypark/FlavorGraph | Food-chemical graph, candidate ranking | Article and repo verified; audit upstream data and redistribution licenses before import |
| P03 | Learning to Substitute Ingredients in Recipes, https://github.com/facebookresearch/gismo | Contextual substitution ranking | Repo notes CC-BY-NC for majority; check precise terms and upstream datasets |
| P04 | Molecular mechanism of the allosteric enhancement of the umami taste sensation, https://doi.org/10.1111/j.1742-4658.2012.08690.x | Glutamate/nucleotide synergy | Mechanistic paper; do not generalize to all pairings |
| P05 | Umami synergy as the scientific principle behind taste-pairing champagne and oysters, https://doi.org/10.1038/s41598-020-77107-w | Empirical example of umami synergy | Specific pairing, not general taste guarantee |
| N01 | Langwagen, Jacobsen, Christensen & Poulsen (2025), Danish Food Composition Database, Frida 5.5, https://doi.org/10.11583/DTU.29500682 | Danish nutrient data | XLSX/ODS explicitly CC BY 4.0; documentation PDFs separately copyrighted. Attribute DTU, version and modifications; inspect schema and food IDs before import |
| T01 | Baldwin (2012), Sous vide cooking: A review, https://doi.org/10.1016/j.ijgfs.2011.11.002 | Heat transfer, texture and process research | Scientific review, not blanket home safety permission |
| T02 | A review on fermented vegetables: Microbial community and potential upgrading strategy via inoculated fermentation (2024), https://pubmed.ncbi.nlm.nih.gov/38720585/ | Fermentation ecology and aroma | Abstract verified |
| T03 | Microbial interactions and ecology in fermented food ecosystems, https://doi.org/10.1038/s41579-025-01191-w | Microbial communities | Review; no safety protocol inferred |
| S01 | Danish food authority, sous vide, https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/saadan-goer-du/sous-vide | Consumer safety | Official guidance; recheck current page and applicability |
| S02 | Danish food authority, fermentation, https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/saadan-goer-du/fermentering | Consumer safety | Official guidance |
| S03 | Danish food authority, safe preparation, https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/saadan-goer-du/tilberedning | Consumer safety | Official guidance |
| S04 | Danish food authority / DTU, https://sikrefoedevarer.foedevarestyrelsen.dk/ | Process calculators | Business-oriented; do not blindly transfer to home use |

## Initial model rules and evidence
- P01/P02: shared aroma compounds and recipe co-occurrence can propose candidates; cuisine and full dish context matter. Do not equate graph score with deliciousness.
- P04/P05: free glutamate plus certain 5'-nucleotides can enhance umami. Candidate examples: tomato and meat, kombu and bonito, kombu and dried shiitake. No quantitative scores without data; assess recipe context.
- G02/G03/G05: distinguish basic taste, aroma, texture and trigeminal sensations. Ingredient state/processing matters.
- T01/S01: separate physical heat model from validated time-temperature safety protocol. T02/T03/S02: do not infer safety from pH alone. No automated safety predictions or generic shelf-life extension.
- Substitution candidate must fit culinary role, state, quantity, preparation and full recipe; evidence from recipes is observational, not proof.

## Research and ingestion workflow
1. For each source record, store citation, DOI/URL, date checked, version, access level, license, permitted usage and claim-level locator (page/section where actually reviewed). No invented page numbers.
2. Extract original concise factual statements from lawful access; do not reproduce protected prose or illustrations. Distinguish peer-reviewed mechanistic evidence, observational data, professional practice, official safety and untested hypotheses.
3. For each machine-readable culinary rule/technique store source IDs, mechanism, context, limitations, confidence category, applicability to household equipment, inputs/output state, units and separate safety status. Unknown is valid. Evidence for flavour not evidence for safety.
4. Prioritize Frida schema and licensed import (raw/cooked differences, per-100g units, missing data). Audit FlavorGraph and gismo licenses and upstream datasets before redistributing any content; use links and original rules if permissions unclear.
5. Further research queues: vacuum marinade vs ordinary immersion (household edge sealer vs chamber/tumbler); airfryer convection/crisping; emulsion stability; Maillard/caramelization; torch/flambé fire safety; pasta hydration/gluten; espresso extraction and porous flow; storage, freezing and thawing; cuisine-specific authoritative culinary sources and tested component recipes. For each queue find primary/review or specialist sources and official safety guidance before actionable parameter ranges.
6. Verify procedures specifically for available equipment: vacuum sealer, airfryer, immersion blender, fermentation jars, torch, sous vide, blender, food processor, thermometer, pH meter, pasta machine, espresso machine. No assumed vacuum type or equipment model. Provide safe ordinary alternatives.
7. User cookbooks are optional personal recipe sources; research does not depend on user buying books. Store copyrighted source scans privately only.
8. Add automated schema/provenance checks, human review before promotion to production and tests of contextual substitutions. Display understandable source links in technique and cuisine detail pages; keep interface uncluttered.

## Handoff
Codex: read this alongside MASTERPLAN.md and AGENTS.md. Use verified sources as foundation; do not represent bibliography as completed full-text research or validated rule database. First build provenance schema, then ingest Frida where permitted, then reviewed rules/techniques in small batches. Keep source status visible and track open research questions.

## N02 – Versionslåst FCDB6.1-kilde

DTU FCDB6.1, May2026, [DOI v1](https://doi.org/10.11583/DTU.32312844.v1), artikel32312844/version1. Originalt XLSX hentet og kontrolleret2026-12-09; fil65016537,12591387 bytes, SHA-256 aba52ade9dd75f085954ca5561f001efb58e4b37d412b135622fd34d77f45c09. XLSX/ODS CC BY4.0, PDF-dokumentation særskilt copyright og ikke redistribueret. Se [release/schemamanifest](FRIDA_RELEASE.md). Dette supplerer N01/5.5; ingen ny næringsrække aktiveret i produktionsappen.
