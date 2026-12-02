import {ingredientProfiles} from './ingredients.js';

const items = [
  ['pasta','Rigatoni',500,17], ['tomat','Cherrytomater',250,18,'køl'],
  ['linser','Røde linser, tørre',500,22], ['kikaert','Kikærter, drænet',240,10],
  ['boenne','Hvide bønner, drænet',240,11], ['ris','Ris, tørre',500,19],
  ['citron','Citron',100,5], ['spinat','Spinat',150,15,'køl'],
  ['loeg','Løg',500,10], ['hvidloeg','Hvidløg',60,6],
  ['olie','Olivenolie',500,55,'skab','ml'], ['parmesan','Parmesan',100,24,'køl'],
  ['basilikum','Basilikum',20,13,'køl'], ['squash','Squash',300,14,'køl'],
  ['pita','Pitabrød',320,14], ['spidskommen','Stødt spidskommen',40,18],
  ['passata','Passata',500,13], ['yoghurt','Græsk yoghurt',500,22,'køl'],
  ['svamp','Champignon',250,16,'køl'], ['miso','Lys miso',200,35,'køl'],
  ['sesam','Sesamfrø',100,18], ['salt','Fint salt',500,8]
];
export const catalog = Object.fromEntries(items.map(([id,name,pack,price,zone='skab',unit='g']) => [
  id,{id,name,pack,price,zone,unit,...ingredientProfiles[id],source:'Illustrativ pakning og pris'}
]));
const base = {olie:15,salt:2};
export const recipes = [
  {id:'rigatoni',name:'Rigatoni med bagte tomater',region:'Italien',label:'Fra kogebogen',time:35,description:'Søde ovnbagte tomater, frisk basilikum og parmesan, der smelter ind i saucen.',need:{...base,pasta:180,tomat:250,hvidloeg:8,parmesan:30,basilikum:8},steps:[
    'Vend tomater og hvidløg i olie og salt. Bag ved 210 °C i ca. 25 minutter, til tomaterne er bløde.',
    'Kog rigatoni efter pakken. Gem lidt kogevand, og vend pastaen i tomaterne med parmesan og et skvæt kogevand.',
    'Riv basilikum over lige inden servering.'
  ],swap:{tomat:{id:'passata',role:'tomatbase',sourceForm:'rå',targetForm:'siet',rule:'passata',technique:'simmer',ratio:0.8,name:'Rigatoni med tomatsauce',step:'Sautér hvidløget kort i olie. Tilsæt passata og salt, og lad saucen simre i ca. 15 minutter.'}}},
  {id:'linser',name:'Citronlinser med spinat',region:'Levant',label:'Levantinsk inspireret',time:30,description:'Bløde røde linser med varm spidskommen, citron og en skefuld kølig yoghurt.',need:{...base,linser:150,loeg:100,citron:40,spinat:75,spidskommen:3,yoghurt:80},steps:[
    'Hak løget, og sautér det i olien med spidskommen. Skyl linserne.',
    'Tilsæt linser, salt og ca. 450 ml vand til to portioner. Simr, til linserne er møre, og spæd med vand efter behov.',
    'Vend spinaten i, til den falder sammen. Smag til med citron, og servér med yoghurt.'
  ]},
  {id:'pita',name:'Sprøde kikærter i lune pita',region:'Levant',label:'Levantinsk inspireret',time:25,description:'Krydrede kikærter i lune brød med citronyoghurt og en håndfuld grønt.',need:{...base,kikaert:240,pita:160,spinat:60,citron:40,spidskommen:3,yoghurt:100},steps:[
    'Dup de afdryppede kikærter tørre, og steg dem i olie med spidskommen og salt, til de er gyldne.',
    'Rør yoghurten med citronsaft. Lun pitabrødene efter anvisningen.',
    'Fyld pitabrødene med spinat, kikærter og citronyoghurt.'
  ],swap:{kikaert:{id:'boenne',role:'bælgfrugtfyld',sourceForm:'drænet',targetForm:'drænet',rule:'whiteBeans',ratio:1,name:'Pita med krydrede hvide bønner',step:'Vend afdryppede hvide bønner forsigtigt i olie, spidskommen og salt på panden, til de er gennemvarme.'}}},
  {id:'misoris',name:'Misoris med gyldne svampe',region:'Japan',label:'Japansk inspireret',time:30,description:'Saftige svampe, blød miso og ristede sesamfrø på varme ris.',need:{...base,ris:150,svamp:250,miso:24,sesam:10,spinat:75},steps:[
    'Kog risene efter pakken.',
    'Brun skiveskårne svampe i olie, og vend spinaten i. Rør miso ud i lidt varmt vand og vend den i svampene væk fra varmen.',
    'Fordel svampene over risene, og drys med sesam.'
  ]},
  {id:'ris',name:'Tomatris med kikærter og citron',region:'Levant',label:'Levantinsk inspireret',time:35,description:'En varm gryde med sød tomat, møre kikærter og et frisk strejf citron.',need:{...base,ris:150,passata:250,kikaert:240,loeg:100,citron:40,spidskommen:3},steps:[
    'Sautér hakket løg i olie med spidskommen og salt.',
    'Tilsæt ris og passata. Spæd med vand, og lad retten simre under låg, til risene er møre. Rør og spæd med vand efter behov.',
    'Vend kikærterne i, og varm dem igennem. Smag til med citron.'
  ]},
  {id:'boenner',name:'Hvide bønner med tomat og squash',region:'Italien',label:'Italiensk inspireret',time:30,description:'En blød tomatgryde med gylden squash, cremede bønner og frisk basilikum.',need:{...base,boenne:240,passata:250,squash:300,hvidloeg:8,basilikum:8,pita:160},steps:[
    'Steg squash i tern i olie, til den tager farve. Tilsæt hakket hvidløg, passata og salt.',
    'Lad saucen simre ca. 15 minutter. Vend bønnerne i, og varm igennem.',
    'Top med revet basilikum, og servér med lunt pitabrød.'
  ]}
];
export const cuisines = [
  ['Italien','Tomaten, olivenolien og pastaen','Vores italienske retter begynder med tomat og urter. Rigatoniens riller holder fast på saucen.'],
  ['Levant','Bælgfrugter, citron og lune brød','I flere levantinske køkkener møder kikærter, bønner og linser både syrlige, friske og krydrede smage.'],
  ['Japan','Miso, ris og umami','Miso varierer i smag og styrke. I vores tilpassede risret binder lys miso svampene sammen med sesam.']
];
