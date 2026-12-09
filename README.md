# Madlab

En dansk køkkenbog til ugens middage. Find en ret, tilpas ingredienserne, sammenlign madplaner og få en indkøbsliste. Bekræft indkøb og tilberedning, når de er gennemført.

## Lokal udvikling

Node.js 24 og Python 3 er nok til appen og de matematiske tests.

```sh
npm test
npm start
```

Serveren bruger port 3000. Browserprøverne kræver Playwright og Chromium. Brug `NODE_PATH` til et eksternt Playwright-modul og `CHROMIUM` til en lokal Chromium-installation, eller kør workflowets kommandoer. Start serveren inden `node tests/browser.cjs`. `MADLAB_URL` peger på en alternativ testserver. Testen bruger isolerede browserprofiler.

## Data

Browseren gemmer lager, hændelser og indstillinger under `madlab.household`. Sikkerhedskopier ligger under Husstand og skal behandles som private filer. Appen har intet login. Tag en backup inden flytning til en anden browser eller webadresse. Forhåndsbesøg appen online, før du bruger den offline.

Priser i standardkataloget er syntetiske. Netto og 365discount kan tilføjes manuelt med gyldighed og egen kilde. Rigatonifotoet er genereret til Madlab, og opskrifterne er skrevet til projektet.

## GitHub Pages

Vælg **GitHub Actions** som kilde under **Settings → Pages**. Workflowet **CI and Pages** kører matematiske tests og Chromium på mobil og desktop. Kun appfilerne publiceres fra `main`.

Læs [STATUS.md](STATUS.md) for aktuelle tests og afgrænsninger, og [DECISIONS.md](DECISIONS.md) for datamodel og beslutninger.

## Installation og opdatering

På iPhone bruges Safari → Del → Føj til hjemmeskærm; på Android bruges Chromes
installationsvalg. Data flyttes ikke mellem enheder ved installation. Appen er
fortsat lokal, indtil en godkendt backend og virkelig synkronisering er implementeret.
Fysisk installation på telefoner skal stadig afprøves.

Service workeren cacher kun eksplicitte offentlige appfiler. Hver Pages-build
stempler cachen med release-SHA, så ændringer bliver en ny version. En installeret
opdatering venter, indtil brugeren vælger **Opdatér appen**; gem formularer først.
Private API-svar og eksportfiler må aldrig tilføjes til cachelisten. Nye appmoduler
skal føjes til shell-listen, ellers er de ikke tilgængelige offline.

`node tests/pwa.cjs` kræver samme Playwright/Chrome-opsætning som browserflowet.
Den kontrollerer projektsti, manifest/ikoner, offline hash-ruter, fejlet installation,
cacheafgrænsning og at en opdatering bevarer lagerdata og en anden fanes formular.
