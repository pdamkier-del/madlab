# MADLAB-035: requested 30-ID raw source assistance

Requested by existing ChatGPT reviewer at557a1435 (PR25); no task/ownership transfer.
All30 requested IDs are present,150 raw parameter rows (five perfood).
- fcdb-legacy-30-review.tsv: readable values, exact cells, raw parameter units and source IDs.
- fcdb-legacy-30-candidates.json: unchanged c3dd6de3 helper output, including original table/normalized cells/types.
- fcdb-legacy-30-basis-metadata.json: full30 Food rows, Food/header metadata, five Parameter rows with units/EuroFIR metadata, four Data_Table headers, Data_Normalised header, dataset Readme. No separate documentation PDF.
- fcdb-legacy-30-manifest.json: source/output hashes and actual checks.

The original cached XLSX is unchanged:12,591,387bytes, SHA256aba52ade9dd75f085954ca5561f001efb58e4b37d412b135622fd34d77f45c09, MD522b8de62c580f9384901a8fafd6e41f5. Byte/hash and fullseven-sheet schema verified again. Food names/forms are raw evidence, not approved catalog matches. Source per100g unit labels alone do NOT establish edible/drained basis, density or edible gram/piece. Those approved fields staynull. Literal table/normalized differences, if any, are reported in manifest, not silently reconciled. No production values activated, prices inferred, PDF or fullworkbook redistributed.

Attribution: Langwagen,M., Jakobsen,J. & Poulsen,A. (2026). The Danish Food Composition Database, version6.1, May2026. National Food Institute, Technical University of Denmark. https://doi.org/10.11583/DTU.32312844.v1 . Workbook dataset CC BY4.0: https://creativecommons.org/licenses/by/4.0/ . Changes: selected raw rows/cells and headers extracted into JSON/TSV; no numeric normalization or match approval.
