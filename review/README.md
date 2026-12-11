# FCDB 6.1 · read-only source access for MADLAB-035

Prepared for the existing ChatGPT reviewer, not a transfer of task ownership or mapping approval.

Source: Langwagen, M., Jakobsen, J. & Poulsen, A. (2026). The Danish Food Composition Database, version 6.1, May 2026. National Food Institute, Technical University of Denmark. [Versioned dataset and DOI](https://doi.org/10.11583/DTU.32312844.v1). Dataset [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The separate documentation PDF was not obtained or redistributed.

The already cached official XLSX was read unchanged. Its12,591,387bytes, SHA-256aba52ade9dd75f085954ca5561f001efb58e4b37d412b135622fd34d77f45c09, officialMD5 and full7-sheet schema/parameter metadata pass the pinned034 checks. Extractor is the unchanged tools/frida_review_extract.py from PR25@b2e9132251a29dec6408534ae5268fae42a4ef4d, Git blobc3dd6de3d199fce4ab766ef3a019b4817fba67c8, executed with Python against the actual workbook. See fcdb-extraction-manifest.json for source/output hashes and verification time.

- fcdb-food-index.json:1,390unique FoodIDs, Danish/English names and Danish groups, with exact Food cell locators/types. Same helper output compacted as JSON; no source values changed.
- fcdb-food-index.tsv:readable projection of those names/groups and source row. Derived from the complete JSON, no duplicateIDs.
- fcdb-pasta-candidates.json:raw table and normalized-sheet evidence for305 (Pasta, rå),377 (Makaroni, spaghetti, fuldkorns-, rå),1296 (Pasta, kogt). Selected only by lexical pasta names to give the reviewer raw/cooked/wholegrain alternatives. No catalogue mapping, basis or proxy is approved. All approvedBasis/densityGramPerMl/edibleGramPerPiece remainnull; the five requested raw parameter cells and normalized rows are preserved.

For more targeted FoodIDs, the exact helper command is:

```text
python tools/frida_review_extract.py --file <checksum-matched official workbook> --food-id <selected actual FoodID> [--food-id <more>] --output review/<raw-extract>.json
```

No network/credential access was needed, no workbook/PDF redistribution and no runtime/import/nutrition activation. The production5.5 lock,035 independent food/basis/units/proxy review and036 gate remain. Do not treat raw candidate numbers or the lexical selection as a validated nutrient match. This assistance resolves source readability; ChatGPT retains the scientific review.
