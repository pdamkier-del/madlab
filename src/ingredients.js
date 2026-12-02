// Ingredient forms and culinary descriptors are Madlab editorial metadata.
const profiles = {
  pasta:['tør',['stivelsesbase'],['fast efter kogning'],['kogning']],
  tomat:['rå',['tomatbase','syre'],['sødlig','saftig'],['ovnbagning']],
  linser:['tør',['bælgfrugtbase','jævning'],['blød efter kogning'],['simring']],
  kikaert:['drænet',['bælgfrugtfyld'],['fast','nøddeagtig'],['stegning','simring']],
  boenne:['drænet',['bælgfrugtfyld'],['blød','cremet'],['skånsom opvarmning']],
  ris:['tør',['stivelsesbase'],['fast efter kogning'],['kogning','simring']],
  citron:['rå',['syre'],['syrlig','frisk'],['smagstilsætning']],
  spinat:['rå',['grønt'],['mild','bladet'],['rå','kort opvarmning']],
  loeg:['rå',['aromater'],['skarp','sødlig ved stegning'],['sautering']],
  hvidloeg:['rå',['aromater'],['skarp'],['sautering','ovnbagning']],
  olie:['flydende',['fedt'],['frugtig'],['stegning','ovnbagning']],
  parmesan:['lagret',['umami','salt'],['fast','intens'],['rivning']],
  basilikum:['frisk',['urt'],['frisk aroma'],['afslutning']],
  squash:['rå',['grønt'],['mild','saftig'],['stegning']],
  pita:['bagt',['brød'],['blødt'],['lun op']],
  spidskommen:['stødt',['krydderi'],['varm aroma'],['sautering']],
  passata:['siet',['tomatbase','syre'],['glat','syrlig'],['simring']],
  yoghurt:['fermenteret',['fedme','syre'],['cremet','syrlig'],['kold servering']],
  svamp:['rå',['grønt','umami'],['saftig'],['stegning']],
  miso:['pasta',['salt','umami'],['intens'],['smagstilsætning']],
  sesam:['tør',['topping'],['nøddeagtig'],['afslutning']],
  salt:['tør',['salt'],['salt'],['smagstilsætning']]
};

export const ingredientProfiles = Object.fromEntries(Object.entries(profiles).map(([id,[form,roles,descriptors,methods]]) => [
  id,{form,roles,descriptors,methods,provenance:'Madlab · kulinarisk redaktion',researchRules:roles.includes('umami')?['umami']:[]}
]));
