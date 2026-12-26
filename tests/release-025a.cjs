const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { chromium } = require('playwright');
const { reveal } = require('./disclosure-helper.cjs');

const old = '8de3888a5e9de8e3f887f84ecfeebdca58c1d31c';
const next = '2f805d54867b8d4c1491bd62ba1a2b0c8375eb17';
const roots = { [old]: path.resolve(process.argv[2]), [next]: path.resolve(process.argv[3]) };
const workers = {
  [old]: '1d94009a0bc18c608001799ffaeadeb9fb92ccfb81a9f2ca05e4495504f4d6bb',
  [next]: 'bbe04ce2dd67362b3bcacbcd70e87f6bdbabf339c47506397ad32b12a6650c75',
};
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json',
};
let active = old;
const server = http.createServer(async (req, res) => {
  try {
    const route = new URL(req.url, 'http://localhost').pathname;
    assert(route.startsWith('/madlab/'));
    const root = roots[active];
    const file = path.resolve(root, route.slice('/madlab/'.length) || 'index.html');
    assert(file.startsWith(root + path.sep));
    const data = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)], 'Cache-Control': 'no-store' }).end(data);
  } catch {
    res.writeHead(404).end();
  }
});
const raw = (page) => page.evaluate(() => localStorage.getItem('madlab.household'));
const button = (page, name) => page.getByRole('button', { name, exact: true }).click();
async function seed(page) {
  await reveal(page.locator('#manual-week'));
  await page.locator('#slot-count').getByRole('button').click();
  for (const [i, n] of [2, 3, 4, 2].entries())
    await page.getByLabel('Portioner ' + (i + 1), { exact: true }).fill(String(n));
  await page.getByRole('button', { name: 'Se samlet indkøbsbehov' }).click();
  await page.getByRole('heading', { name: '4 retter · 11 portioner' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('madlab.household')), null);
  await page.getByRole('button', { name: 'Bekræft ugeplan' }).click();
  await page.locator('[data-meal]').first().waitFor();
  assert.equal(await page.locator('[data-meal]').count(), 4);
  const materialized = await page.evaluate(
    () => JSON.parse(localStorage.getItem('madlab.household')).plan.meals,
  );
  assert.ok(
    materialized.every(
      (m) =>
        m.materializationVersion === 1 &&
        m.baseIdentity === m.id &&
        Array.isArray(m.inputs) &&
        m.inputs.length > 0,
    ),
  );
  assert.deepEqual(
    materialized.map((m) => m.portions),
    [2, 3, 4, 2],
  );

  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('madlab.household')).lots.length),
    0,
  );
  // Shortage leaves both inventory and completion unchanged.
  await page.getByRole('link', { name: 'Retten er lavet', exact: true }).first().click();
  await page.getByRole('button', { name: 'Bekræft faktisk tilberedning' }).click();
  await page.getByText(/Der mangler registrerede råvarer/).waitFor();
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('madlab.household')).history.length),
    0,
  );
  await page.getByRole('link', { name: 'Indkøb', exact: true }).click();
  await page.locator('[data-purchase]').first().waitFor();
  for (const checkbox of await page.locator('[data-purchase]').all()) {
    await checkbox.check();
    await page.waitForFunction(
      () => ![...document.querySelectorAll('[data-purchase]')].some((e) => e.disabled),
    );
  }
  await page.getByRole('button', { name: 'Bekræft valgte køb' }).click();
  await page.waitForFunction(
    () => ![...document.querySelectorAll('main input,main button')].some((e) => e.disabled),
  );
  await page.getByText('Varerne er lagt på lager.', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'Ugeplan', exact: true }).click();
  await page.getByRole('link', { name: 'Retten er lavet', exact: true }).first().click();
  await page.getByLabel('Rigatoni (g)', { exact: true }).fill('100');
  await page.getByRole('button', { name: 'Bekræft faktisk tilberedning' }).click();
  await page.getByText('Måltidet er registreret, og lageret er opdateret.').waitFor();
  assert.equal(await page.locator('[data-meal]').count(), 3);
  await page.getByRole('link', { name: 'Indkøb', exact: true }).click();
  const add = page.locator('#manual-add');
  await reveal(page.locator('details').filter({ has: add }).first());
  await add.getByRole('combobox', { name: 'Vare', exact: true }).selectOption('pasta');
  await add.getByLabel('Ønsket mængde').fill('500');
  await add.getByLabel('Note', { exact: true }).fill('Fuldkorn');
  await button(page, 'Gem på listen');
  await page.waitForFunction(() => localStorage.getItem('madlab.household').includes('Fuldkorn'));
  const state = JSON.parse(await raw(page));
  assert(state.history.length && state.lots.length && state.shopping.manual.pasta);
  assert(!state.goma?.enabled);
  console.log('seed', state.lots.length, 'lots', state.history.length, 'history', state.revision, 'revision');
}
async function backup(page, url) {
  await page.goto(url + '#husstand');
  const pending = page.waitForEvent('download');
  await button(page, 'Hent sikkerhedskopi');
  return fs.readFile(await (await pending).path(), 'utf8');
}
async function verify(page, ref) {
  const version = await page.evaluate(async () => (await fetch('./version.json')).json());
  assert.equal(version.commit, ref);
  const bytes = await page.evaluate(async () => (await fetch('./sw.js')).text());
  assert.equal(createHash('sha256').update(bytes).digest('hex'), workers[ref]);
  await page.waitForFunction(async (key) => {
    const names = (await caches.keys()).filter((n) => n.startsWith('madlab-shell-'));
    return navigator.serviceWorker.controller && names.length === 1 && names[0] === key;
  }, 'madlab-shell-' + ref);
  console.log('version/cache/worker', ref, workers[ref]);
}
async function switchTo(page, ref) {
  active = ref;
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update();
  });
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting);
  await Promise.all([page.waitForNavigation(), button(page, 'Opdatér appen')]);
  await verify(page, ref);
}
async function offline(page, url, snapshot) {
  await page.context().setOffline(true);
  await page.goto(url + '#i-dag');
  await page.reload();
  await page.locator('[data-meal]').first().waitFor();
  assert.equal(await page.locator('[data-meal]').count(), 3);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.equal(await raw(page), snapshot);
  if (active === next) {
    await page.goto(url + '#ugeforslag');
    await page.reload();
    await page.getByText(/Automatiske tilbud er ikke tilkoblet/).waitFor({ state: 'attached' });
    assert.equal(await page.locator('[data-goma-refresh]').count(), 0);
    assert.equal(await raw(page), snapshot);
  }
  await page.context().setOffline(false);
}
async function rehearse(browser, width, url) {
  console.log('viewport', width);
  const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 1000 } });
  const page = await context.newPage(),
    errors = [];
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.goto(url + '#i-dag');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await verify(page, old);
  await seed(page);
  const snapshot = await raw(page),
    before = await backup(page, url);
  await offline(page, url, snapshot);
  await switchTo(page, next);
  await offline(page, url, snapshot);
  const after = await backup(page, url);
  assert.deepEqual(JSON.parse(after), JSON.parse(before));
  await page.locator('#settings [name=notes]').fill('candidate-only');
  await button(page, 'Gem indstillinger');
  await page.getByText('Indstillinger gemt.', { exact: true }).waitFor();
  const updated = await raw(page);
  const changed = await backup(page, url);
  assert.equal(JSON.parse(updated).notes, 'candidate-only');
  for (const key of ['plan', 'lots', 'shopping', 'history']) {
    assert.deepEqual(JSON.parse(updated)[key], JSON.parse(snapshot)[key]);
  }
  // Gate the downgrade outside the browser before switching the served build.
  const { parseBackup } = await import(path.join(roots[old], 'src/storage.js'));
  assert.deepEqual(parseBackup(changed), JSON.parse(updated));
  console.log('old decoder accepted candidate edit without loss');
  await switchTo(page, old);
  await offline(page, url, updated);
  const decoded = await page.evaluate(
    async (text) => (await import('./src/storage.js')).parseBackup(text),
    changed,
  );
  assert.deepEqual(decoded, JSON.parse(updated));
  await context.close();

  // Restore only in a disposable, empty household. Never apply an unverified downgrade.
  const restore = await browser.newPage({ viewport: { width, height: 900 } });
  await restore.goto(url + '#husstand');
  assert.equal(await raw(restore), null);
  async function upload(text) {
    await restore
      .getByLabel('JSON-fil')
      .setInputFiles({ name: 'fixture.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await button(restore, 'Indlæs sikkerhedskopi');
  }
  restore.once('dialog', (d) => d.accept());
  await upload(before);
  await restore.getByText('Husholdningsdata er gendannet.').waitFor();
  const saved = await raw(restore);
  assert.deepEqual(JSON.parse(saved), { ...JSON.parse(snapshot), revision: 1 });
  await upload(JSON.stringify({ ...JSON.parse(after), version: 3 }));
  await restore.getByText(/Backupformatet understøttes ikke/).waitFor();
  assert.equal(await raw(restore), saved);
  await restore.goto(url + '#i-dag');
  const future = JSON.stringify({ ...JSON.parse(updated), version: 3 });
  await restore.evaluate((text) => localStorage.setItem('madlab.household', text), future);
  await restore.reload();
  await restore.getByText('Lageret kan ikke åbnes', { exact: true }).waitFor();
  assert.equal(await raw(restore), future);
  await restore.close();
  assert.deepEqual(errors, []);
  console.log('PASS offline upgrade, default-off, rollback, v2 restore, v3 rejected unchanged');
}
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    for (const width of [390, 1440])
      await rehearse(browser, width, 'http://127.0.0.1:' + server.address().port + '/madlab/');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
