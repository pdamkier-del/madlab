export const sources = {
  G02:{title:'The science of taste',url:'https://doi.org/10.1186/s13411-014-0028-3',access:'Bibliografi og omfang registreret'},
  G03:{title:'Gastrophysics of the Oral Cavity',url:'https://pubmed.ncbi.nlm.nih.gov/26891805/',access:'Abstract registreret'},
  G08:{title:'Harvard Science & Cooking · Physics',url:'https://pll.harvard.edu/course/science-cooking-haute-cuisine-soft-matter-science-physics',access:'Kursusbeskrivelse registreret'},
  P01:{title:'Flavor network and the principles of food pairing',url:'https://doi.org/10.1038/srep00196',access:'Bibliografi og omfang registreret'},
  P02:{title:'FlavorGraph',url:'https://doi.org/10.1038/s41598-020-79422-8',access:'Artikel og repository registreret, licensgennemgang af data udestår'},
  P03:{title:'Learning to Substitute Ingredients in Recipes',url:'https://github.com/facebookresearch/gismo',access:'Repository registreret, vilkår og upstream-data skal gennemgås'},
  P04:{title:'Molecular mechanism of the allosteric enhancement of the umami taste sensation',url:'https://doi.org/10.1111/j.1742-4658.2012.08690.x',access:'Bibliografi og omfang registreret'},
  N01:{title:'Danish Food Composition Database, Frida 5.5',url:'https://doi.org/10.11583/DTU.29500682',access:'Bibliografi og datasetlicens registreret'},
  T01:{title:'Sous vide cooking: A review',url:'https://doi.org/10.1016/j.ijgfs.2011.11.002',access:'Bibliografi og omfang registreret'},
  T02:{title:'A review on fermented vegetables',url:'https://pubmed.ncbi.nlm.nih.gov/38720585/',access:'Abstract registreret'},
  T03:{title:'Microbial interactions and ecology in fermented food ecosystems',url:'https://doi.org/10.1038/s41579-025-01191-w',access:'Bibliografi og omfang registreret'},
  S01:{title:'Fødevarestyrelsen · Sous vide',url:'https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/saadan-goer-du/sous-vide',access:'Officiel kilde registreret, anvendelighed af konkret procedure afventer kontrol'},
  S02:{title:'Fødevarestyrelsen · Fermentering',url:'https://www.foedevarestyrelsen.dk/kost-og-foedevarer/alt-om-mad/god-koekkenhygiejne/saadan-goer-du/fermentering',access:'Officiel kilde registreret, anvendelighed af konkret procedure afventer kontrol'}
};

export const evidence = {
  mechanism:'Mekanistisk forskning',observational:'Observationel forskning',review:'Forskningsoversigt',
  idealized:'Idealiseret model',practice:'Kulinarisk praksis',hypothesis:'Kulinarisk hypotese'
};

export const rules = {
  pairing:{kind:'documented',evidence:'observational',sources:['P01','P02'],
    scope:'Kandidater til smagskombinationer på tværs af køkkener',
    limits:'Samtidig forekomst og delte aromastoffer kan pege på kandidater. Smagsbalancen i en hel ret afhænger af mængder, teknik, tilstand og kontekst.'},
  umami:{kind:'documented',evidence:'mechanism',sources:['P04'],
    scope:'Interaktion mellem glutamat og visse 5′-nukleotider',
    limits:'Den molekylære interaktion siger ikke, hvor meget umami der opleves i en Madlab-opskrift.'},
  passata:{kind:'hypothesis',evidence:'hypothesis',sources:[],
    rationale:'Madlabs opskriftspraksis: passata kan være syrligere og mere ensartet end ovnbagte tomater.',
    scope:'Tomatbasen i Madlabs rigatoni',
    limits:'Mængdeforholdet er en opskriftsbeslutning. Den glatte sauce får en anden tekstur og smag end bagte tomater.'},
  whiteBeans:{kind:'hypothesis',evidence:'hypothesis',sources:[],
    rationale:'Madlabs opskriftspraksis: blødere hvide bønner opvarmes med forsigtig omrøring.',
    scope:'Det krydrede fyld i Madlabs pitabrød',
    limits:'Hvide bønner giver blødere fyld. Variationen er udviklet til denne ret og giver ikke en generel erstatningsregel.'},
  diffusion:{kind:'model',evidence:'idealized',sources:['G08'],
    scope:'En karakteristisk afstand i én dimension ved konstant diffusionskoefficient',
    limits:'Kursuslinket er baggrund for madfysik. Modellen forudsætter et homogent medium og siger intet om holdbarhed, temperatur eller mikrobiologi.'},
  emulsion:{kind:'editorial',evidence:'practice',sources:['G08'],
    scope:'Fysiske principper for dispersioner og tekstur',
    limits:'Kursusbeskrivelsen dokumenterer et undervisningsområde. Den leverer ingen afprøvede parametre for en bestemt sauce.'},
  sousVide:{kind:'documented',evidence:'review',sources:['T01','S01'],
    scope:'Varmeoverførsel, tekstur og proceskontrol ved sous vide',
    limits:'Overførsel af generelle resultater til hjemmekøkken kræver en konkret valideret procedure og kompatibelt udstyr.'},
  fermentation:{kind:'documented',evidence:'review',sources:['T02','T03','S02'],
    scope:'Mikrobielle samfund og aroma i fermenterede fødevarer',
    limits:'pH alene kan ikke dokumentere fødevaresikkerhed. Der er ingen valideret procedure i Madlab.'}
};

export const techniques = {
  ovenRoast:{name:'Ovnbagning af grøntsager',mechanism:'Tør varme blødgør grøntsagen og kan koncentrere smagen, når vand fordamper.',
    inputs:['Rå grøntsager'],outputs:['Bagte grøntsager'],equipment:['Ovn'],rule:null,mode:'opskrift'},
  simmer:{name:'Simre en tomatsauce',mechanism:'Ved rolig opvarmning fordamper noget af vandet, og saucen bliver tykkere.',
    inputs:['Passata eller grøntsager i væske'],outputs:['Varm sauce'],equipment:['Gryde'],rule:null,mode:'opskrift'},
  diffusion:{name:'Diffusion',mechanism:'Et koncentrationsfelt ændrer sig, når molekyler bevæger sig.',
    inputs:['Koncentration og modelparametre'],outputs:['Idealiseret diffusionsafstand'],equipment:[],rule:'diffusion',mode:'undervisning'},
  emulsion:{name:'Emulsioner',mechanism:'Små dråber af én væske er fordelt i en anden væske.',
    inputs:['Væsker med begrænset blandbarhed'],outputs:['Dispersion'],equipment:[],rule:'emulsion',mode:'undervisning'},
  sousVide:{name:'Sous vide',mechanism:'Et temperaturstyret vandbad overfører varme til en pakket råvare.',
    inputs:[],outputs:[],equipment:['Sous vide'],rule:'sousVide',mode:'undervisning'},
  fermentation:{name:'Fermentering',mechanism:'Mikroorganismer kan omsætte bestanddele og ændre fødevarens smag og kemi.',
    inputs:[],outputs:[],equipment:['Fermenteringsglas'],rule:'fermentation',mode:'undervisning'}
};

export const datasets = {
  frida:{source:'N01',version:'5.5',license:'CC-BY-4.0',attribution:'Langwagen, Jacobsen, Christensen & Poulsen (2025), Danish Food Composition Database, Frida 5.5, DTU',
    scope:'Dataark i XLSX eller ODS; dokumentations-PDF er uden for denne tilladelse.',status:'pending-download'},
  flavorgraph:{source:'P02',license:null,scope:'Forskningsgraf til forslag. Grafværdier må ikke bruges som opskrifts- eller sikkerhedsregler.',status:'pending-license-review'},
  gismo:{source:'P03',license:null,scope:'Forskningsinput til substitutioner. Dele er beskrevet som CC BY-NC; upstream-rettigheder skal også afklares.',status:'pending-license-review'}
};
