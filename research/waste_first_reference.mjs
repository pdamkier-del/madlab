// Standalone synthetic acceptance fixture for owner waste-first preference; not production code.
function rankWeeklyPlans(plans,{budget=null}={}){
 const valid=[],excluded=[];
 for(const p of plans){
  const reason=p.feasible!==true?'not-independently-validated':
   !Array.isArray(p.meals)||!p.meals.length||p.meals.some(m=>typeof m.baseId!=='string'||!m.baseId)?'unknown-identity':
   new Set(p.meals.map(m=>m.baseId)).size!==p.meals.length?'repeated-dish':
   budget!==null&&(!Number.isFinite(p.cash)||p.cash>budget)?'budget-not-certified':
   !Number.isFinite(p.wasteGrams)||p.wasteGrams<0||p.wasteCoverage!=='complete'?'waste-not-certified':null;
  if(reason){excluded.push({id:p.id,reason});continue}
  const known=p.meals.every(m=>typeof m.cuisine==='string'&&m.cuisine.length>0);
  valid.push({...p,cuisineRepeats:known?p.meals.length-new Set(p.meals.map(m=>m.cuisine)).size:null});
 }
 if(!valid.length)return{recommended:null,distinctCuisineAlternative:null,needsCuisineChoice:false,excluded};
 const byCash=(a,b)=>(Number.isFinite(a.cash)?a.cash:Infinity)-(Number.isFinite(b.cash)?b.cash:Infinity)||String(a.id).localeCompare(String(b.id));
 const sorted=valid.slice().sort((a,b)=>a.wasteGrams-b.wasteGrams||(a.cuisineRepeats??Infinity)-(b.cuisineRepeats??Infinity)||byCash(a,b));
 const recommended=sorted[0];
 const alternative=valid.filter(p=>p.cuisineRepeats===0).sort((a,b)=>a.wasteGrams-b.wasteGrams||byCash(a,b))[0]??null;
 return{recommended:recommended.id,distinctCuisineAlternative:alternative?.id??null,needsCuisineChoice:recommended.cuisineRepeats!==0,excluded};
}

function evaluateTinyMenu(meals,stock){
 const remain=stock.map(x=>({...x}));let shortage=0;
 for(const meal of meals){
  for(const [item,need] of Object.entries(meal.need)){
   let left=need;
   for(const l of remain.filter(l=>l.item===item&&l.eligible&&l.expiry>=meal.day).sort((a,b)=>a.expiry-b.expiry)){
    const take=Math.min(left,l.grams);l.grams-=take;left-=take;
   }
   shortage+=left;
  }
 }
 return{feasible:shortage===0,shortage,wasteGrams:remain.filter(l=>l.eligible&&l.expiry<=7).reduce((s,l)=>s+l.grams,0),terminalGrams:remain.filter(l=>l.eligible&&l.expiry>7).reduce((s,l)=>s+l.grams,0),wasteCoverage:stock.every(l=>l.eligible&&Number.isFinite(l.expiry))?'complete':'unknown'};
}

function runFixtures(){
 const tests=[];function check(name,condition){if(!condition)throw Error(name);tests.push(name)}
 const meal=(baseId,cuisine,need={},day=1)=>({baseId,cuisine,need,day});
 const p=(id,wasteGrams,cash,meals,extra={})=>({id,wasteGrams,cash,meals,feasible:true,wasteCoverage:'complete',...extra});
 const k=meal('k','Korean'),g=meal('g','Greek'),i=meal('i','Italian'),k2=meal('k2','Korean');
 check('zero waste wins over cheaper but wasteful',rankWeeklyPlans([p('cheap',200,5,[k,g]),p('zero',0,10,[k,g])]).recommended==='zero');
 check('zero waste respects hard budget',rankWeeklyPlans([p('cheap',200,5,[k,g]),p('zero',0,10,[k,g])],{budget:5}).recommended==='cheap');
 check('same base variant cannot count as new dish',rankWeeklyPlans([p('repeat',0,1,[k,{...k,variant:'new'}]),p('different',20,2,[k,g])]).recommended==='different');
 check('same cuisine requires explicit choice when lower waste',rankWeeklyPlans([p('same',0,4,[k,k2]),p('varied',100,3,[k,g])]).needsCuisineChoice===true);
 check('show distinct-cuisine alternative and do not silently relax',rankWeeklyPlans([p('same',0,4,[k,k2]),p('varied',100,3,[k,g])]).distinctCuisineAlternative==='varied');
 check('different cuisines preferred at same waste',rankWeeklyPlans([p('same',0,1,[k,k2]),p('varied',0,2,[k,g])]).recommended==='varied');
 check('same waste and cuisine diversity choose lower cash',rankWeeklyPlans([p('dear',0,9,[k,g]),p('cheap',0,5,[k,i])]).recommended==='cheap');
 check('unknown waste cannot be ranked as zero',rankWeeklyPlans([p('unknown',null,1,[k,g]),p('known',20,3,[k,g])]).recommended==='known');
 check('incomplete waste coverage excluded even with numeric subtotal',rankWeeklyPlans([p('partial',0,1,[k,g],{wasteCoverage:'unknown'})]).recommended===null);
 check('unknown price does not certify budget',rankWeeklyPlans([p('unknown',0,null,[k,g])],{budget:20}).recommended===null);
 check('unknown cuisine is not falsely different',rankWeeklyPlans([p('unknown',0,1,[k,meal('u',null)])]).needsCuisineChoice===true);
 check('hard feasibility cannot be overridden by zero waste',rankWeeklyPlans([p('bad',0,1,[k,g],{feasible:false})]).recommended===null);
 const stock=[{item:'cabbage',grams:400,expiry:4,eligible:true},{item:'chicken',grams:500,expiry:4,eligible:true},{item:'rice',grams:500,expiry:60,eligible:true}];
 const recipes=[meal('k','Korean',{cabbage:200,chicken:250},1),meal('g','Greek',{cabbage:200,chicken:250},1),meal('i','Italian',{chicken:250,rice:150},1)];
 const menus=[];for(const a of recipes)for(const b of recipes)if(a.baseId!==b.baseId){const meals=[a,{...b,day:3}];menus.push({id:a.baseId+'-'+b.baseId,meals,cash:0,...evaluateTinyMenu(meals,stock)});}
 const sorted=rankWeeklyPlans(menus);
 check('all six ordered two-slot alternatives independently enumerated',menus.length===6&&menus.every(x=>x.feasible));
 check('same chicken/cabbage across cuisines gives zero expiry waste',menus.filter(x=>x.wasteGrams===0).length===2&&['k-g','g-k'].includes(sorted.recommended));
 check('shelf stable unused rice is terminal stock not waste',menus.filter(x=>x.wasteGrams===0).every(x=>x.terminalGrams===500));
 check('other combinations leave 200 g cabbage at expiry',menus.filter(x=>x.wasteGrams>0).every(x=>x.wasteGrams===200));
 check('expired stock cannot satisfy later demand',!evaluateTinyMenu([meal('x','Greek',{cabbage:1},5)],stock).feasible);
 check('same stock cannot cover two overlarge demands',!evaluateTinyMenu([meal('a','Greek',{chicken:300},1),meal('b','Korean',{chicken:300},3)],stock).feasible);
 check('unresolved lot cannot count as usable or known zero waste',evaluateTinyMenu([],[{item:'x',grams:50,expiry:3,eligible:false}]).wasteCoverage==='unknown');
 check('independent simulation does not mutate starting stock',stock[0].grams===400&&stock[1].grams===500&&stock[2].grams===500);
 return{passed:tests.length,tests,fixture:{stock,menus:menus.map(({id,wasteGrams,terminalGrams,feasible})=>({id,wasteGrams,terminalGrams,feasible})),selected:sorted},scope:'Synthetic objective and tiny expiry-only oracle, no actual food safety, no prices, no full app/solver or CI'};
}

console.log(JSON.stringify(runFixtures(),null,2));
