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
export const legacyCatalog = Object.fromEntries(items.map(([id,name,pack,price,zone='skab',unit='g']) => [
  id,{id,name,pack,price,zone,unit,...ingredientProfiles[id],source:'Illustrativ pakning og pris'}
]));
