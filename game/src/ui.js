// ui.js — HUD, catch counter, collection log, tackle shop, quests, catch card,
// tutorial and day summary. Panels are drawn on canvas; buttons register hitboxes.
import { SPECIES, LURES, SHOP, QUESTS } from './species.js';
import { drawFish } from './fish.js';

export function roundRect(ctx,x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
}
export function panel(ctx,x,y,w,h,alpha=0.92){
  ctx.save();
  ctx.shadowColor='rgba(0,0,0,0.45)'; ctx.shadowBlur=18; ctx.shadowOffsetY=6;
  ctx.fillStyle=`rgba(18,34,48,${alpha})`; roundRect(ctx,x,y,w,h,16); ctx.fill();
  ctx.shadowColor='transparent';
  ctx.strokeStyle='rgba(255,205,130,0.75)'; ctx.lineWidth=2; roundRect(ctx,x,y,w,h,16); ctx.stroke();
  ctx.restore();
}
function text(ctx,str,x,y,size=16,color='#f4ead2',align='left',bold=false){
  ctx.font=`${bold?'700 ':''}${size}px Georgia,serif`; ctx.fillStyle=color; ctx.textAlign=align;
  ctx.fillText(str,x,y);
}
export function drawHud(ctx,G){
  // top bar: title, day/clock/weather, catches counted, coins, day worth
  ctx.fillStyle='rgba(10,24,38,0.82)'; ctx.fillRect(0,0,1280,58);
  ctx.fillStyle='rgba(255,205,130,0.9)'; ctx.fillRect(0,58,1280,2);
  text(ctx,'🏮 Lantern Lake',18,37,25,'#ffd98a','left',true);
  const hh=Math.floor(G.hour), mm=Math.floor((G.hour-hh)*60);
  const clock=`Day ${G.day} · ${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;
  text(ctx,clock,252,26,17,'#ffffff','left',true);
  text(ctx,`${G.weather.name} — ${G.weather.note}`,252,48,13.5,'#bcd8e8');
  // catch counter + worth: the day's score, always on screen
  panel(ctx,648,6,316,46,0.75);
  text(ctx,`🐟 Catches ${G.catches}`,662,37,20,'#ffffff','left',true);
  text(ctx,`🪙 ${G.coins}`,806,37,20,'#ffd98a','left',true);
  text(ctx,`Day worth ${G.dayCoins}c`,878,37,15,'#bfe8c8','left',true);
  G.buttons=[];
  const btns=[['log','📖 Log'],['shop','🛒 Shop'],['help','? Help'],['sound',G.audio.muted?'🔇 Off':'🔊 On']];
  btns.forEach(([id,label],i)=>{
    const x=972+i*76, y=8;
    ctx.fillStyle=G.panel===id?'rgba(255,205,130,0.95)':'rgba(255,255,255,0.14)';
    roundRect(ctx,x,y,72,42,9); ctx.fill();
    text(ctx,label,x+36,y+27,14,G.panel===id?'#20303f':'#ffffff','center',true);
    G.buttons.push({id,x,y,w:72,h:42});
  });
  // quest ribbon
  const q=G.quest;
  if(q){
    const prog=Math.min(q.goal,G.questProgress(q));
    panel(ctx,18,68,330,40,0.72);
    text(ctx,`⭐ Quest: ${q.text}  ${prog}/${q.goal}  (+${q.reward}c)`,32,94,15,'#ffe9b8','left',true);
  }
  // lure selector bottom-left
  LURES.forEach((l,i)=>{
    const x=18+i*168, y=664;
    const active=G.lureId===l.id;
    ctx.fillStyle=active?'rgba(255,205,130,0.96)':'rgba(10,24,38,0.78)';
    roundRect(ctx,x,y,160,44,11); ctx.fill();
    ctx.strokeStyle=active?'#fff2cf':'rgba(255,255,255,0.35)'; ctx.lineWidth=1.6; roundRect(ctx,x,y,160,44,11); ctx.stroke();
    text(ctx,`${i+1} ${l.name}`,x+80,y+28,15.5,active?'#20303f':'#f4ead2','center',true);
    G.buttons.push({id:'lure:'+l.id,x,y,w:160,h:44});
  });
}
export function drawLogStrip(ctx,G){
  // bottom-right ticker: latest catches, so the log is visible during play
  const x=548,y=664,w=714,h=44;
  ctx.fillStyle='rgba(10,24,38,0.78)'; roundRect(ctx,x,y,w,h,11); ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,0.28)'; ctx.lineWidth=1.4; roundRect(ctx,x,y,w,h,11); ctx.stroke();
  text(ctx,'Catch log:',x+14,y+28,15,'#ffd98a','left',true);
  if(!G.log.length){ text(ctx,'nothing yet — cast into the shallows!',x+104,y+28,15,'#cfe0ea'); return; }
  let cx=x+104;
  for(const entry of G.log.slice(-4)){
    text(ctx,`${entry.name} ${entry.kg.toFixed(1)}kg +${entry.coins}c`,cx,y+28,14.5,'#ffffff','left',true);
    cx+=ctx.measureText(`${entry.name} ${entry.kg.toFixed(1)}kg +${entry.coins}c`).width+22;
    if(cx>x+w-120) break;
  }
}
export function drawMessage(ctx,G){
  if(!G.message || G.time>G.message.until) return;
  const a=Math.min(1,(G.message.until-G.time)/0.5);
  ctx.save(); ctx.globalAlpha=a;
  ctx.font='700 27px Georgia,serif';
  const w=ctx.measureText(G.message.text).width+52;
  panel(ctx,640-w/2,118,w,52,0.88);
  text(ctx,G.message.text,640,152,27,'#fff3cf','center',true);
  ctx.restore();
}
export function drawCatchCard(ctx,G){
  const c=G.catchCard; if(!c) return;
  const x=392,y=150,w=496,h=330;
  panel(ctx,x,y,w,h,0.95);
  const rareColor={Common:'#cfe0ea',Uncommon:'#8fe3a8',Rare:'#7ec8ff',Epic:'#d9a7ff',Legendary:'#ffd94d'}[c.sp.rarity];
  text(ctx,c.perfect?'★ PERFECT HOOK! ★':'CAUGHT!',640,y+46,30,c.perfect?'#ffd94d':'#ffffff','center',true);
  // the fish itself, big, mid-splash arcs
  ctx.strokeStyle='rgba(160,220,245,0.8)'; ctx.lineWidth=3;
  for(let i=0;i<3;i++){ ctx.beginPath(); ctx.ellipse(640,y+196,86+i*34,20+i*9,0,Math.PI*1.08,Math.PI*1.92); ctx.stroke(); }
  drawFish(ctx,{sp:c.sp,x:640,y:y+150,dir:1,phase:G.time*9,scale:c.sp.size*1.55},{struggle:true,angle:-0.12});
  text(ctx,c.sp.name,640,y+232,34,'#ffffff','center',true);
  text(ctx,`${c.sp.rarity} · ${c.kg.toFixed(2)} kg · ${c.lengthCm} cm`,640,y+264,20,rareColor,'center',true);
  text(ctx,`+${c.coins} coins   ·   Catch #${G.catches}   ·   Day worth ${G.dayCoins}c`,640,y+298,19,'#ffe9b8','center',true);
  if(c.isNew) text(ctx,'✦ NEW species in your log! ✦',640,y+324,17,'#ffd94d','center',true);
}
export function drawLogPanel(ctx,G){
  const x=252,y=84,w=776,h=548; panel(ctx,x,y,w,h,0.96);
  text(ctx,'📖 Catch Log — Lantern Lake',640,y+48,32,'#ffd98a','center',true);
  const found=SPECIES.filter(s=>G.collection[s.id]).length;
  text(ctx,`${found}/${SPECIES.length} species · ${G.catches} catches · best ${G.biggest.toFixed(2)} kg · lifetime ${G.lifetimeCoins}c`,640,y+80,17,'#cfe0ea','center');
  SPECIES.forEach((sp,i)=>{
    const col=i%2, row=Math.floor(i/2);
    const cx=x+36+col*384, cy=y+104+row*78;
    const rec=G.collection[sp.id];
    ctx.fillStyle=rec?'rgba(255,255,255,0.10)':'rgba(255,255,255,0.04)';
    roundRect(ctx,cx,cy,356,68,12); ctx.fill();
    if(rec){
      drawFish(ctx,{sp,x:cx+66,y:cy+34,dir:1,phase:G.time*6+i,scale:sp.size*0.72},{});
      text(ctx,sp.name,cx+132,cy+28,18,'#ffffff','left',true);
      text(ctx,`${sp.rarity} · ×${rec.count} · best ${rec.best.toFixed(2)} kg`,cx+132,cy+52,14.5,'#bcd8e8');
    } else {
      text(ctx,'? ? ?',cx+66,cy+42,24,'#7d93a5','center',true);
      text(ctx,'Undiscovered',cx+132,cy+28,18,'#7d93a5','left',true);
      const depthName=sp.depth[1]<0.4?'surface':sp.depth[0]>0.6?'deep water':'the shallows';
      text(ctx,`Hint: ${depthName}, ${sp.hours[0]}:00–${sp.hours[1]}:00, likes ${sp.lure}`,cx+132,cy+52,14,'#7d93a5');
    }
  });
  text(ctx,'Press L or click Log to close',640,y+h-16,14,'#8fa8ba','center');
}
export function drawShopPanel(ctx,G){
  const x=312,y=96,w=656,h=520; panel(ctx,x,y,w,h,0.96);
  text(ctx,'🛒 Tackle Shop',640,y+50,34,'#ffd98a','center',true);
  text(ctx,`You have 🪙 ${G.coins} coins · Day worth so far ${G.dayCoins}c`,640,y+84,18,'#ffffff','center',true);
  SHOP.forEach((item,i)=>{
    const cy=y+116+i*104, lvl=G.gear[item.id];
    ctx.fillStyle='rgba(255,255,255,0.09)'; roundRect(ctx,x+36,cy,w-72,88,14); ctx.fill();
    text(ctx,item.name,x+60,cy+36,23,'#ffffff','left',true);
    text(ctx,item.desc,x+60,cy+64,15.5,'#bcd8e8');
    for(let p=0;p<item.max;p++){
      ctx.fillStyle=p<lvl?'#ffd94d':'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.arc(x+392+p*30,cy+30,10,0,7); ctx.fill();
    }
    if(lvl>=item.max){
      text(ctx,'MAX',x+w-92,cy+56,20,'#8fe3a8','center',true);
    } else {
      const price=item.prices[lvl], afford=G.coins>=price;
      ctx.fillStyle=afford?'rgba(255,205,130,0.96)':'rgba(255,255,255,0.16)';
      roundRect(ctx,x+w-176,cy+22,116,46,11); ctx.fill();
      text(ctx,`Buy ${price}c`,x+w-118,cy+52,18,afford?'#20303f':'#8fa8ba','center',true);
      G.buttons.push({id:'buy:'+item.id,x:x+w-176,y:cy+22,w:116,h:46});
    }
  });
  text(ctx,'Lures are free to swap (keys 1–3): worm = slow & deep-ish, spinner = flashy retrieve,',640,y+h-52,15,'#cfe0ea','center');
  text(ctx,'firefly glow = dusk rarities. Press B or click Shop to close.',640,y+h-28,15,'#cfe0ea','center');
}
export function drawHelpPanel(ctx,G){
  const x=262,y=78,w=756,h=566; panel(ctx,x,y,w,h,0.97);
  text(ctx,'🏮 Lantern Lake',640,y+52,38,'#ffd98a','center',true);
  text(ctx,'Dawn-to-dusk angling: read the water, time the hook, fight the tension.',640,y+86,17,'#cfe0ea','center');
  const lines=[
    ['🎯 AIM & CAST','Move mouse to aim · HOLD mouse / SPACE to charge power · release to cast'],
    ['🪱 DEPTH','Lure sinks on its own · W/S or ↑/↓ jig it · hold A / ← to retrieve slowly'],
    ['🐟 THE BITE','Fish inspect, nibble… then ! — CLICK / SPACE inside the shrinking ring'],
    ['🎣 THE FIGHT','HOLD to reel, RELEASE when tension nears red or the fish surges (→ arrow)'],
    ['🌦 READ THE LAKE','Species by depth, hour & weather · rain and golden hour wake the lake'],
    ['📖 GOALS','Fill the log, clear quests, buy gear, beat your day worth before 22:00'],
  ];
  lines.forEach(([head,body],i)=>{
    const cy=y+128+i*58;
    text(ctx,head,x+48,cy,18,'#ffd98a','left',true);
    text(ctx,body,x+48,cy+26,16.5,'#ffffff');
  });
  text(ctx,'Keys: 1–3 lures · L log · B shop · M mute · P pause · R new day · touch works too',640,y+h-58,15,'#bcd8e8','center');
  ctx.fillStyle='rgba(255,205,130,0.96)'; roundRect(ctx,520,y+h-46,240,36,11); ctx.fill();
  text(ctx,'▶  Start fishing',640,y+h-21,19,'#20303f','center',true);
  G.buttons.push({id:'closePanel',x:520,y:y+h-46,w:240,h:36});
}
export function drawDaySummary(ctx,G){
  const x=352,y=128,w=576,h=430; panel(ctx,x,y,w,h,0.97);
  text(ctx,`🌙 Day ${G.day} — the lanterns dim`,640,y+56,32,'#ffd98a','center',true);
  const rows=[
    ['Fish landed',`${G.dayCatches}`],
    ['Day worth',`${G.dayCoins} coins`],
    ['Biggest today',G.dayBiggest?`${G.dayBiggest.toFixed(2)} kg`:'—'],
    ['Species in log',`${SPECIES.filter(s=>G.collection[s.id]).length}/${SPECIES.length}`],
    ['Best day ever',`${Math.max(G.bestDay,G.dayCoins)} coins`],
  ];
  rows.forEach(([k,v],i)=>{
    text(ctx,k,x+90,y+122+i*46,20,'#bcd8e8');
    text(ctx,v,x+w-90,y+122+i*46,22,'#ffffff','right',true);
  });
  ctx.fillStyle='rgba(255,205,130,0.96)'; roundRect(ctx,490,y+h-72,300,50,13); ctx.fill();
  text(ctx,'☀ Start next dawn',640,y+h-39,21,'#20303f','center',true);
  G.buttons.push({id:'nextDay',x:490,y:y+h-72,w:300,h:50});
}
export function drawPaused(ctx){
  ctx.fillStyle='rgba(6,16,26,0.55)'; ctx.fillRect(0,0,1280,720);
  panel(ctx,440,286,400,150,0.95);
  text(ctx,'⏸ Paused',640,348,36,'#ffffff','center',true);
  text(ctx,'Press P to keep fishing',640,390,17,'#bcd8e8','center');
}
