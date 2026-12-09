const assert = require('node:assert/strict');
const {chromium} = require('playwright');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM} : {}),
    args:['--no-sandbox']
  });
  const errors = [];
  try {
    for (const viewport of [{width:1440,height:1000},{width:390,height:844}]) {
      const page = await browser.newPage({viewport,acceptDownloads:true});
      page.on('pageerror',error=>errors.push(error.message));
      page.on('dialog',dialog=>dialog.accept());
      await page.goto(process.env.MADLAB_URL ?? 'http://localhost:3000/');
      await page.getByRole('heading',{name:'Hvad skal vi spise?'}).waitFor();
      await page.getByRole('note').filter({hasText:'Lokal tilstand'}).waitFor();
      const image = page.getByRole('img',{name:/Rigatoni/});
      await image.evaluate(img=>img.decode());
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
      if (process.env.MADLAB_SCREENSHOTS) await page.screenshot({path:process.env.MADLAB_SCREENSHOTS+'/madlab-'+viewport.width+'.png',fullPage:true});
      await page.getByRole('link',{name:'Se opskrifter',exact:true}).click();
      await page.getByRole('link',{name:'Rigatoni med bagte tomater',exact:true}).click();
      await page.getByLabel('Ingrediensvalg').selectOption('tomat');
      await page.getByLabel('Portioner',{exact:true}).fill('4');
      await page.getByRole('button',{name:'Tilpas opskrift'}).click();
      await page.getByRole('heading',{name:'Rigatoni med tomatsauce'}).waitFor();
      assert.equal(await page.getByText('400 g passata',{exact:true}).count(),1);
      await page.getByText('Hvorfor passer udskiftningen her?',{exact:true}).click();
      await page.getByText('Kulinarisk hypotese',{exact:true}).waitFor();
      await page.getByRole('link',{name:'Madplan',exact:true}).click();
      await page.getByRole('checkbox',{name:'Find to menuer til samme kurv'}).check();
      await page.getByRole('button',{name:'Find madplaner'}).click();
      await page.getByRole('heading',{name:'To menuer, én indkøbskurv'}).waitFor();
      const menus = await page.locator('article ol').allTextContents();
      assert.equal(menus.length,2);
      assert.notEqual(menus[0],menus[1]);
      await page.getByRole('button',{name:'Vælg menu'}).first().click();
      const checks = page.locator('[data-purchase]');
      for (const checkbox of await checks.all()) await checkbox.check();
      await page.getByRole('button',{name:'Bekræft valgte køb'}).click();
      await page.getByText('Varerne er lagt på lager.',{exact:true}).waitFor();
      await page.getByRole('link',{name:'Madplan',exact:true}).click();
      await page.locator('.item a').first().click();
      await page.getByRole('button',{name:'Bekræft tilberedning'}).click();
      await page.getByText('Måltidet er registreret, og lageret er opdateret.').waitFor();
      await page.getByRole('link',{name:'Madplan',exact:true}).click();
      await page.getByText('Tilberedt',{exact:true}).waitFor();
      await page.getByRole('link',{name:'Mit køkken',exact:true}).click();
      await page.getByRole('button',{name:'Ret parti'}).first().click();
      await page.getByLabel('Mængde',{exact:true}).fill('55');
      await page.getByRole('button',{name:'Gem lagerparti'}).click();
      await page.getByText('Partiet er rettet.').waitFor();
      await page.getByRole('link',{name:'Data og indstillinger'}).click();
      const download = page.waitForEvent('download');
      await page.getByRole('button',{name:'Hent sikkerhedskopi'}).click();
      const backup = await download;
      await page.getByLabel('JSON-fil').setInputFiles(await backup.path());
      await page.getByRole('button',{name:'Indlæs sikkerhedskopi'}).click();
      await page.getByText('Husholdningsdata er gendannet.').waitFor();
      await page.getByRole('link',{name:'Mit køkken',exact:true}).click();
      await page.getByText(/55 (g|ml|stk)/).first().waitFor();
      await page.reload();
      await page.getByText(/55 (g|ml|stk)/).first().waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
      await page.evaluate(async () => {await navigator.serviceWorker.ready;});
      await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
      await page.context().setOffline(true);
      await page.reload();
      await page.getByText(/55 (g|ml|stk)/).first().waitFor();
      await page.close();
      console.log('Chromium flow passed at '+viewport.width+'×'+viewport.height);
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
