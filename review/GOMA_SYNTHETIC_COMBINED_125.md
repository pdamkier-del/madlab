# MADLAB-125 — syntetisk samlingskandidat

Samler PR49 a861ae8216154eb815d65e58d25546a042af1dbd, PR48 6924196f0f6a273c5f5f1ab13933e0c8925e238d, rettet PR50 d68e9b10583e3e465b81d6ae74f814ce7cc797d6 og rettet PR51 afa372953702fb364a85f88c44f1d356d81a5b12. Base er eksakt PR51; policy-/oracle-filerne er kopieret som de præcise reviewede Git-blobs. Ingen ændring af applikationens src, data, backend, service worker eller fingerprint.

De oprindelige Codex R1/R2/R3-regressioner består på rettede kandidater. Rettet PR50:255 Node+3Python; rettet PR51:256 Node+3Python, begge fingerprint-checks består.210 uafhængige interval-/rækkefølge-/rejection-dagcases består. Samlingen består lokalt med262 Node-tests,3Python,23 selvstændige oracle-assertions og samme backendfingerprint ed69f290161ffa7b0e82f84d742fd108030aa198de41ebe504a2ab68b3a7d4bd.

Fire nye test-only samlingscases: reservation→mockadapter→katalog med manuel/local afvisning; upstreamkonflikt på tværs af to faktisk kaldte mocktools og kvoteafvisning; alle seks konfliktinputrækkefølger; ekstrem kvotegrænse med nextAt=null. Testkalders stop efter kvoteafvisning er et syntetisk eksempel, ikke bevis for durable CAS, scheduler eller OAuth.

Kør `node --test tests/*.test.js`, `node review/goma-coverage-oracle.mjs`, `python -m unittest discover -s tests -p '*_test.py'` og `node scripts/fingerprint-backend.mjs --check`. Normal CI kalder ikke den selvstændige oracle, der er kørt særskilt. Eksakt remote CI skal verificeres efter PR-oprettelse; ikke påstået bestået her.

Kun offline fixtures og mocktransport. Ingen providerkald, credentials, private data, runtime-wiring, merge til main, deployment eller omkostninger.062/063/123/021/025 er ikke afsluttet af denne samling. Datokonflikter på tværs af senere indlæsninger kræver stadig produktionskontrakt; alle priser forbliver indicative-review-only og aldrig bekræftet lokale. Samlet referencearbejde er ikke produktionsintegration.
