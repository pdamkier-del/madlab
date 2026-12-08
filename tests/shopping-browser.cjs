const assert = require('node:assert/strict');
const {chromium} = require('playwright');

(async()=>{
  const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--no-sandbox']});
  try {
    for (const viewport of [{width:1440,height:1000},{width:390,height:844}]) {
      const context=await browser.newContext({viewport});
      const page=await context.newPage();const errors=[];
      page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
      await page.goto((process.env.MADLAB_URL??'http://localhost:3000/')+'#indkoeb');
      const add=page.locator('#manual-add');
      await add.getByRole('combobox',{name:'Vare',exact:true}).selectOption('pasta');
      await add.getByLabel('Ønsket mængde').fill('500');
      await add.getByLabel('Note',{exact:true}).fill('Fuldkorn');
      await add.getByRole('button',{name:'Gem på listen'}).click();
      let row=page.locator('[data-shopping-row="pasta"]');
      await row.getByRole('checkbox').check();
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')).lots.length),0);
      await row.getByText('Registrér delkøb eller vælg opbevaring',{exact:true}).click();
      await row.getByLabel('Faktisk købt (g)').fill('200');
      await row.getByRole('button',{name:'Bekræft dette køb'}).click();
      await row.getByText('Afkrydset · 300 g',{exact:true}).waitFor();
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')).lots[0].quantity),200);
      await page.reload();await row.getByText('Fuldkorn',{exact:true}).waitFor();
      await page.getByRole('navigation',{name:'Hovedmenu'}).getByRole('link',{name:'Mit køkken',exact:true}).click();
      const quick=page.locator('#quick-stock');
      await quick.getByRole('combobox',{name:'Vælg vare',exact:true}).selectOption('salt');
      await quick.getByRole('button',{name:'Løbet tør',exact:true}).click();
      await page.getByRole('button',{name:'Fortryd seneste listeændring'}).click();
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('madlab.household')).shopping.statuses.salt),undefined);
      await quick.getByRole('combobox',{name:'Vælg vare',exact:true}).selectOption('salt');
      await quick.getByRole('button',{name:'Løbet tør',exact:true}).click();
      await page.getByRole('link',{name:'Indkøb',exact:true}).click();
      await page.locator('[data-shopping-row="salt"]').waitFor();
      assert.equal(await page.locator('[data-shopping-row]').count(),2);
      const salt=page.locator('[data-shopping-row="salt"]');
      await salt.getByText('Vælg mængde ved køb',{exact:false}).waitFor();
      await salt.getByRole('button',{name:'Fjern fra listen'}).click();
      assert.equal(await salt.count(),0);
      await page.getByRole('button',{name:'Fortryd seneste listeændring'}).click();
      assert.equal(await salt.count(),1);
      // Edit form and persistence also exercised after a partial purchase.
      await row.getByText('Ret mængde og note',{exact:true}).click();
      await row.getByLabel('Restmængde (g)').fill('250');
      await row.getByRole('button',{name:'Gem ændring'}).click();
      await row.getByText('Afkrydset · 250 g',{exact:true}).waitFor();
      await page.reload();await row.getByText('Afkrydset · 250 g',{exact:true}).waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.deepEqual(errors,[]);
      if (process.env.MADLAB_SCREENSHOTS) await page.screenshot({path:process.env.MADLAB_SCREENSHOTS+'/shopping-'+viewport.width+'.png',fullPage:true});
      await context.close();console.log('Shopping and quick-stock flow passed at '+viewport.width+'×'+viewport.height);
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
