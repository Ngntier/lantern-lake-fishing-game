// species.js — the fish of Lantern Lake: where each lives, when it feeds,
// what it likes, and how hard it fights. Depth is 0 (surface) .. 1 (lake bed).
export const SPECIES = [
  { id:'minnow',  name:'Ember Minnow',    depth:[0.04,0.22], size:0.55, kg:[0.05,0.3],  coins:6,   fight:0.25, rarity:'Common',    lure:'worm',  hours:[6,20], body:'#f2a541', belly:'#ffe3ae', fin:'#d96c2c', pattern:'stripe' },
  { id:'perch',   name:'Lantern Perch',   depth:[0.12,0.38], size:0.8,  kg:[0.3,1.1],   coins:16,  fight:0.45, rarity:'Common',    lure:'worm',  hours:[5,21], body:'#7fb069', belly:'#eef3c0', fin:'#e07a2f', pattern:'bars' },
  { id:'trout',   name:'Cinder Trout',    depth:[0.18,0.45], size:1.0,  kg:[0.6,2.4],   coins:34,  fight:0.7,  rarity:'Uncommon',  lure:'spinner',hours:[5,11], body:'#8a7f8d', belly:'#f4d8c9', fin:'#c44b4b', pattern:'spots' },
  { id:'bass',    name:'Mossback Bass',   depth:[0.3,0.58],  size:1.15, kg:[0.9,3.6],   coins:48,  fight:0.9,  rarity:'Uncommon',  lure:'spinner',hours:[7,20], body:'#4e7a4e', belly:'#dfe8c8', fin:'#33512f', pattern:'stripe' },
  { id:'carp',    name:'Honey Carp',      depth:[0.55,0.85], size:1.3,  kg:[1.5,6.0],   coins:62,  fight:0.8,  rarity:'Uncommon',  lure:'worm',  hours:[6,22], body:'#c98f2e', belly:'#f6dd9a', fin:'#9c6420', pattern:'scales' },
  { id:'pike',    name:'Reed Pike',       depth:[0.25,0.55], size:1.45, kg:[1.8,7.5],   coins:95,  fight:1.25, rarity:'Rare',      lure:'spinner',hours:[6,19], body:'#5d8a5a', belly:'#e8eed2', fin:'#7a4a2b', pattern:'spots' },
  { id:'catfish', name:'Velvet Catfish',  depth:[0.7,0.97],  size:1.5,  kg:[2.5,11],    coins:120, fight:1.15, rarity:'Rare',      lure:'worm',  hours:[18,24],body:'#4a4e69', belly:'#c9cbe0', fin:'#2e3049', pattern:'plain' },
  { id:'koi',     name:'Moonveil Koi',    depth:[0.1,0.35],  size:1.1,  kg:[0.8,3.2],   coins:180, fight:0.85, rarity:'Rare',      lure:'glow',  hours:[17,22],body:'#f4f1de', belly:'#ffffff', fin:'#e07a5f', pattern:'patches' },
  { id:'eel',     name:'Glass Eel',       depth:[0.6,0.95],  size:1.6,  kg:[0.7,2.8],   coins:210, fight:1.35, rarity:'Epic',      lure:'glow',  hours:[19,24],body:'#9fd8cb', belly:'#eafff8', fin:'#57a773', pattern:'stripe' },
  { id:'sturgeon',name:'Old Lantern Sturgeon', depth:[0.75,0.98], size:2.1, kg:[9,28],  coins:420, fight:1.8,  rarity:'Legendary', lure:'glow',  hours:[4,8],  body:'#6b705c', belly:'#d9d3b8', fin:'#3f4234', pattern:'scales' },
];
export const LURES = [
  { id:'worm',    name:'Garden Worm',   sink:0.16, attract:1.0,  desc:'Slow sink. Perch, carp & catfish love it.' },
  { id:'spinner', name:'Copper Spinner',sink:0.30, attract:1.15, desc:'Flashes on the retrieve. Trout, bass & pike.' },
  { id:'glow',    name:'Firefly Glow',  sink:0.22, attract:1.3,  desc:'Glows at dusk. Koi, eel & the Old Sturgeon.' },
];
export const WEATHERS = [
  { id:'clear', name:'Clear sky',    bite:1.0,  note:'Fish feed steady.' },
  { id:'breeze',name:'Warm breeze',  bite:1.15, note:'Ripples hide your line.' },
  { id:'rain',  name:'Soft rain',    bite:1.35, note:'Rain rings — fish rise boldly!' },
  { id:'fog',   name:'Lake fog',     bite:0.85, note:'Quiet water, shy fish.' },
  { id:'golden',name:'Golden hour',  bite:1.5,  note:'The lake glows. Everything feeds!' },
];
export const QUESTS = [
  { id:'q1', text:'Land 5 fish today',        goal:5,   key:'catches', reward:60 },
  { id:'q2', text:'Catch a fish over 3 kg',   goal:3,   key:'biggest', reward:90 },
  { id:'q3', text:'Fill 6 log species',       goal:6,   key:'species', reward:150 },
  { id:'q4', text:'Earn 400 coins in a day',  goal:400, key:'dayCoins',reward:120 },
];
export const SHOP = [
  { id:'rod',  name:'Willow Rod',      max:3, prices:[80,180,360], desc:'+cast power, +reel speed' },
  { id:'line', name:'Braided Line',    max:3, prices:[70,160,320], desc:'Tension breaks far later' },
  { id:'boots',name:'Lucky Waders',    max:3, prices:[60,140,280], desc:'+bite chance, +coin bonus' },
];
export function speciesById(id){ return SPECIES.find(s=>s.id===id); }
export function pickSpeciesForCast(rng, depth01, hour, weather, lureId, luck){
  // Weighted pick: depth fit dominates, then hour, lure match, weather, luck.
  let best=null, bestScore=-1;
  for(const s of SPECIES){
    const mid=(s.depth[0]+s.depth[1])/2, span=(s.depth[1]-s.depth[0])/2+0.08;
    const depthFit=Math.max(0,1-Math.abs(depth01-mid)/span);
    if(depthFit<=0) continue;
    const inHours = hour>=s.hours[0] && hour<=s.hours[1] ? 1 : 0.25;
    const lureFit = s.lure===lureId ? 1.6 : 0.7;
    const rare = s.rarity==='Legendary'?0.12:s.rarity==='Epic'?0.3:s.rarity==='Rare'?0.55:1;
    const score=depthFit*depthFit*inHours*lureFit*rare*(0.4+rng())*(1+luck*0.15);
    if(score>bestScore){bestScore=score;best=s;}
  }
  return best||SPECIES[1];
}
