# MADLAB-035: secondary source policy and recipe-first evidence queue

2026-12-11. Research only; DTU FCDB 6.1 remains primary for Danish generic foods. No production activation, new service, expense, or Codex ownership change. Source priority applies per exact variant and method, never by family similarity. A documented actual product label takes precedence for that exact SKU when its basis is clear. Missing data remains null.

## Verified secondary sources

| Source | Release / reuse | Scope and gate |
|---|---|---|
| USDA FoodData Central | Foundation Foods October 2026; SR Legacy April 2018; USDA public-domain data | https://fdc.nal.usda.gov/download-datasets/ and https://fdc.nal.usda.gov/api-guide/ ; preserve dataset type, release, FDC ID, original source, unit, nutrient ID, qualifier, basis. SR Legacy is historical, not a current market measurement. Foundation sample-specific values and dry-matter-only records cannot be treated as as-sold data. |
| ANSES Ciqual | 2025, Etalab Open License 2.0; 3484 foods, 74 constituents | https://doi.org/10.57745/RDMHWY ; https://ciqual.anses.fr/cms/en/node/22 ; preserve French food code, release, raw qualifier, component definition, source and exact edible form. XLSX MD5 listed on public dataset page: 0d9758ce23f3f13dd63a005bc1bb4f2c (not independently downloaded/hash checked). |
| UK CoFID | 2021 main workbook; government page OGL v3.0 except exceptions | https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid ; separate older, unreviewed workbook is NOT default fallback. Check exact file licence and metadata; attempted workbook download failed in reviewer environment. |
| Product label | Exact product, user-entered or legitimately available source, dated | Record SKU/GTIN if available, formulation, declared reference per 100 g/ml, portion only if equivalent weight documented, raw vs prepared/drained basis. Do not copy entire protected product catalog or publish household-specific purchase data. |

No secondary workbook or full data import is claimed. Source licensing and documentation checked from public official pages. Exact DTU 6.1 documentation still not accessible in reviewer environment (DTU data DOI / Figshare endpoint failed); source assistance previously requested remains necessary.

## Harmonization contract

- USDA Foundation Foods documentation (https://fdc.nal.usda.gov/Foundation_Foods_Documentation/, Proximates, Food energy, Weights, Limits of Quantification) explicitly defines carbohydrate by difference as including dietary fibre, and distinguishes energy IDs 2047 (general Atwater factors), 2048 (specific), and 1008 (legacy energy). Never map USDA total carbohydrate directly to FCDB availableCarbs. Keep original component and basis. If deriving total minus fibre, require both same-source, same-food, same-basis and finite, nonnegative result; label explicitly as estimated method, not measured available carbohydrate and not automatically approved. Default availableCarbs=null until reviewed. Do not recompute energy silently. For below-LOQ records the USDA component value can be stored as zero with LOQ separately; preserve qualifier and do not treat as exact zero. A missing/trace value is not a measured zero.
- USDA edible weights/portion mass are source-food and dataset-type specific; a listed serving or edible gram weight is not gross purchased mass. Refuse percentages require same part/form, trim and evidence; no transitive reuse across variants. Retain all separate source IDs and confidence labels.
- Ciqual and CoFID components must be explicitly crosswalked using release documentation before import. Preserve original units, carbohydrate definition, protein factor, energy convention and missing/trace/less-than qualifiers. EU label available carbohydrate, US total carbohydrate and analytical sugars/starch are different concepts.
- Do not silently fill missing nutrients from an unrelated food or blend multiple reference sources; if complementary same-identity data ever used, preserve per-field provenance, basis, explicit approval and method. No automatic substitution from spice family, cuisine, shared ingredient name or calorie similarity.

## Targeted next evidence (not a new Codex reservation)

Recipe priority queue `NUTRITION_RECIPE_PRIORITY_QUEUE.json` is generated from exact PR28 revision d5c3c125b143cd18983f7b710886a66feef06f4a: 6 legacy dishes/two swaps, 10 R04 fixtures, 12 cuisine registry entries plus flexible choices. 69 distinct ingredients: 18 already have requested source extracts (identity/quantity basis not approved), 14 existing request, 10 future priority, 18 variant/basis holds, 9 no source lead. 10 additional FCDB IDs for later extraction rather than all 188: 64,8,283,22,867,1820,38,1730,92,647. Current Codex 061 claim and 69-ID previous request unchanged. Do not mark 035 done or start 036 until source review.

9 unresolved recipe-use ingredients: fresh basil, canned coconut milk, garam masala, gochujang, ground turmeric, green and red curry paste, corn tortilla, naan. Prioritize plain raw herb/ground single spice in generic reference; packaged condiments, blends and bread may vary significantly by formulation, use actual product labels where possible. Canned coconut milk fat and cream concentration must be explicit, not coconut beverage. Keep unknown for any missing source or basis. Do not assume caloric contribution is zero just because a spice quantity is small.

## Release gate

Need a versioned cross-source mapping, checksums for downloaded bytes, original locators, source-specific parsing/qualifier tests and independent spot checks before new source is activated. Synthetic tests should reject USDA total carbohydrate mapped as available, missing fibre subtraction, mismatched source/form/basis, negative derived carbohydrate, LOQ zero-as-exact, dry-matter conversion without moisture, prepared-vs-dry label and per-100-ml vs per-100-g mismatch. No new runtime importer or nutrition profiles in this research step. Keep source fallback separate from culinary substitution and from the 042 engine acceptance.
