// main.js — Lantern Lake game loop: aim, charge, cast, sink, bite, hook,
// tension fight, landing, day cycle, weather, quests, save. Keyboard+mouse+touch.
import { SPECIES, LURES, WEATHERS, QUESTS, SHOP, pickSpeciesForCast } from './species.js';
import { Fish, drawFish } from './fish.js';
import { LAYOUT, drawSky, drawWater, drawDockAndAngler, drawWeather, drawParticles } from './scene.js';
import { LakeAudio } from './audio.js';
import { roundRect, panel, drawHud, drawLogStrip, drawMessage, drawCatchCard,
         drawLogPanel, drawShopPanel, drawHelpPanel, drawDaySummary, drawPaused } from './ui.js';

const { W,H,waterTop,waterBottom,dockEdge } = LAYOUT;
const canvas=document.getElementById('game'), ctx=canvas.getContext('2d');
const statusEl=document.getElementById('status');
const params=new URLSearchParams(location.search);
let seed=parseInt(params.get('seed')||'7',10)||7;
function rng(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;

const G={
  time:0, day:1, hour:6.2, weather:WEATHERS[0], weatherTimer:75,
  state:'aim', panel:'help', paused:false, started:false,
  coins:40, catches:0, dayCatches:0, dayCoins:0, lifetimeCoins:0,
  biggest:0, dayBiggest:0, bestDay:0, collection:{}, log:[],
  gear:{rod:0,line:0,boots:0}, lureId:'worm', questIndex:0,
  aimAngle:-0.72, power:0, charging:false, chargeDir:1,
  lure:null, fish:[], particles:[], buttons:[], message:null,
  biteTimer:0, nibbleCount:0, targetFish:null, hooked:null,
  tension:0, fishDist:0, stamina:1, surge:0, surgeTimer:2, strain:0,
  catchCard:null, catchTimer:0, rodBend:0, reelHeld:false, keys:{},
  mouse:{x:900,y:200,down:false}, audio:new LakeAudio(), dayOver:false,
  splashCooldown:0, birdTimer:6,
};
G.quest=QUESTS[0];
G.questProgress=(q)=>{
  if(q.key==='catches') return G.dayCatches;
  if(q.key==='biggest') return Math.floor(G.biggest*10)/10;
  if(q.key==='species') return SPECIES.filter(s=>G.collection[s.id]).length;
  if(q.key==='dayCoins') return G.dayCoins;
  return 0;
};
function say(text,secs=2.6){ G.message={text,until:G.time+secs}; statusEl.textContent=text; }
function save(){
  try{ localStorage.setItem('lantern-lake-save',JSON.stringify({
    coins:G.coins,catches:G.catches,lifetimeCoins:G.lifetimeCoins,biggest:G.biggest,
    bestDay:G.bestDay,collection:G.collection,gear:G.gear,day:G.day,questIndex:G.questIndex,
    muted:G.audio.muted })); }catch(e){}
}
function load(){
  try{ const s=JSON.parse(localStorage.getItem('lantern-lake-save')||'null'); if(!s) return;
    Object.assign(G,{coins:s.coins??40,catches:s.catches??0,lifetimeCoins:s.lifetimeCoins??0,
      biggest:s.biggest??0,bestDay:s.bestDay??0,collection:s.collection||{},gear:s.gear||G.gear,
      day:s.day||1,questIndex:s.questIndex||0});
    G.audio.muted=!!s.muted; G.quest=QUESTS[G.questIndex%QUESTS.length];
  }catch(e){}
}
function spawnFish(n=15){
  G.fish=[];
  for(let i=0;i<n;i++){
    const depth01=0.06+rng()*0.9;
    const sp=pickSpeciesForCast(rng,depth01,G.hour,G.weather,LURES[i%3].id,G.gear.boots);
    const y=waterTop+(waterBottom-waterTop)*clamp((sp.depth[0]+sp.depth[1])/2+(rng()-0.5)*0.16,0.05,0.96);
    G.fish.push(new Fish(sp,360+rng()*860,y,rng()<0.5?1:-1,rng));
  }
}
function splash(x,y,big=false){
  const n=big?34:18;
  for(let i=0;i<n;i++) G.particles.push({x,y,vx:(rng()-0.5)*(big?260:150),vy:-60-rng()*(big?230:140),
    size:2+rng()*3.4,life:0.55+rng()*0.4,maxLife:0.9,color:'rgba(220,245,255,0.95)',grav:520});
  G.particles.push({x,y:y+3,vx:0,vy:0,size:big?26:15,life:0.9,maxLife:0.9,color:'rgba(255,255,255,0.75)',ring:true});
  G.audio.splash(big);
}
function sparkle(x,y,color='rgba(255,217,77,0.95)'){
  for(let i=0;i<26;i++) G.particles.push({x,y,vx:(rng()-0.5)*220,vy:-40-rng()*170,size:2+rng()*3,
    life:0.8+rng()*0.5,maxLife:1.2,color,grav:260});
}
function rodTip(){
  const handX=LAYOUT.anglerX+20, handY=LAYOUT.dockY-82;
  const ang=G.state==='aim'||G.state==='charging'?G.aimAngle-0.5:-0.62+G.rodBend*0.35;
  return {x:handX+Math.cos(ang)*196,y:handY+Math.sin(ang)*196,ang};
}
function cast(){
  const tip=rodTip();
  const speed=(430+G.power*6.4)*(1+G.gear.rod*0.09);
  G.lure={x:tip.x,y:tip.y,vx:Math.cos(G.aimAngle)*speed,vy:Math.sin(G.aimAngle)*speed,
          inWater:false,sinkPhase:0};
  G.state='flying'; G.audio.cast();
  G.hour=Math.min(21.99,G.hour+0.04);
}
function lureDepth01(){ return clamp((G.lure.y-waterTop)/(waterBottom-waterTop),0,1); }
function beginWait(){
  G.state='waiting'; G.nibbleCount=0;
  const lure=LURES.find(l=>l.id===G.lureId);
  const sp=pickSpeciesForCast(rng,lureDepth01(),G.hour,G.weather,G.lureId,G.gear.boots);
  // recruit (or conjure) a fish of that species to investigate
  let f=G.fish.find(f=>f.sp.id===sp.id && !f.hooked);
  if(!f){ f=new Fish(sp,clamp(G.lure.x+260,380,1200),G.lure.y,-1,rng); G.fish.push(f); }
  f.state='chase'; f.timer=0; G.targetFish=f;
  const base=lerp(6.5,2.6,clamp(G.weather.bite*lure.attract*(1+G.gear.boots*0.12)-0.7,0,1));
  G.biteTimer=base*(0.7+rng()*0.7);
  say(depthHint(),2.2);
}
function depthHint(){
  const d=lureDepth01();
  return d<0.25?'Surface lure — minnows & perch circle…':d<0.5?'Shallows — trout and bass hunt here…':
         d<0.78?'Deep water — carp and pike prowl…':'On the lake bed — something old stirs…';
}
function hookAttempt(){
  if(G.state==='bite'){
    const perfect=G.biteTimer>0.32&&G.biteTimer<0.72;
    startFight(perfect);
  } else if(G.state==='waiting'){
    say('Too soon! Wait for the !',1.6); G.biteTimer+=1.2;
    if(G.targetFish){ G.targetFish.state='cruise'; G.targetFish.timer=2; }
  }
}
function startFight(perfect){
  const f=G.targetFish; if(!f) return;
  f.hooked=true; G.hooked=f; G.state='fight';
  G.fishDist=clamp(f.x-dockEdge,180,900);
  G.stamina=0.55+f.sp.fight*0.5; G.tension=perfect?34:52; G.strain=0;
  G.surge=0; G.surgeTimer=1.4+rng()*1.6; G.perfectHook=perfect;
  G.audio.hookSet(perfect); splash(f.x,Math.min(f.y,waterTop+8),true);
  say(perfect?'★ PERFECT HOOK! Reel — but mind the tension!':`Hooked a ${f.sp.name}! Hold to reel!`,2.8);
}
function landFish(){
  const f=G.hooked, sp=f.sp;
  const kg=lerp(sp.kg[0],sp.kg[1],Math.pow(rng(),1.4))*(0.8+f.scale/sp.size*0.35);
  const coinGain=Math.round(sp.coins*(0.7+kg/sp.kg[1]*0.9)*(1+G.gear.boots*0.08)*(G.perfectHook?1.25:1));
  const isNew=!G.collection[sp.id];
  G.collection[sp.id]=G.collection[sp.id]||{count:0,best:0};
  G.collection[sp.id].count++; G.collection[sp.id].best=Math.max(G.collection[sp.id].best,kg);
  G.catches++; G.dayCatches++; G.coins+=coinGain; G.dayCoins+=coinGain; G.lifetimeCoins+=coinGain;
  G.biggest=Math.max(G.biggest,kg); G.dayBiggest=Math.max(G.dayBiggest,kg);
  G.log.push({name:sp.name,kg,coins:coinGain});
  G.catchCard={sp,kg,coins:coinGain,isNew,perfect:G.perfectHook,lengthCm:Math.round(18+kg*9+sp.size*14)};
  G.catchTimer=3.6; G.state='caught';
  splash(dockEdge+60,waterTop+4,true); sparkle(dockEdge+90,waterTop-70);
  G.audio.catchChime(sp.rarity==='Rare'||sp.rarity==='Epic'||sp.rarity==='Legendary');
  setTimeout(()=>G.audio.coin(),420);
  checkQuest(); save();
  G.hooked=null; G.lure=null;
  G.fish=G.fish.filter(x=>x!==f);
  setTimeout(()=>{ if(G.fish.length<15) spawnFish(15); },10);
}
function checkQuest(){
  const q=G.quest; if(!q) return;
  if(G.questProgress(q)>=q.goal){
    G.coins+=q.reward; G.dayCoins+=q.reward;
    say(`⭐ Quest complete: ${q.text}  +${q.reward}c`,3.4); G.audio.questDone();
    G.questIndex=(G.questIndex+1)%QUESTS.length; G.quest=QUESTS[G.questIndex];
  }
}
function loseFish(reason){
  if(G.hooked){ G.hooked.hooked=false; G.hooked.state='cruise'; G.hooked.timer=4; }
  G.hooked=null; G.lure=null; G.state='aim'; G.power=0;
  if(reason==='snap'){ G.audio.lineSnap(); say('💥 Line snapped! Ease off in the red — or buy braided line.',3.2); }
  else say('It shook the hook and vanished into the deep…',2.8);
}
function nextDay(){
  G.bestDay=Math.max(G.bestDay,G.dayCoins);
  G.day++; G.hour=5.6; G.dayCatches=0; G.dayCoins=0; G.dayBiggest=0; G.log=[];
  G.dayOver=false; G.panel=null; G.state='aim'; G.lure=null; G.hooked=null;
  G.weather=WEATHERS[0]; spawnFish(); save();
  say(`☀ Day ${G.day} dawns on Lantern Lake`,3);
}
function update(dt){
  G.time+=dt;
  if(G.paused||G.panel==='help'&&!G.started) { updateParticles(dt); return; }
  if(!G.dayOver && !G.panel){
    G.hour+=dt/26; // one game hour ≈ 26 seconds; a day ≈ 7 minutes
    if(G.hour>=22){ G.hour=22; G.dayOver=true; G.panel='day'; G.bestDay=Math.max(G.bestDay,G.dayCoins); save(); }
    G.weatherTimer-=dt;
    if(G.hour>17.8&&G.hour<19.4) G.weather=WEATHERS[4];
    else if(G.weatherTimer<=0){
      G.weatherTimer=65+rng()*50;
      G.weather=WEATHERS[Math.floor(rng()*4)];
      say(`🌦 ${G.weather.name} — ${G.weather.note}`,2.8);
    }
  }
  G.birdTimer-=dt;
  if(G.birdTimer<0){ G.birdTimer=7+rng()*9; if(G.hour<18) G.audio.birdChirp(); }
  // keyboard aim
  if(G.state==='aim'){
    if(G.keys.ArrowUp) G.aimAngle=clamp(G.aimAngle-0.9*dt,-1.25,-0.18);
    if(G.keys.ArrowDown) G.aimAngle=clamp(G.aimAngle+0.9*dt,-1.25,-0.18);
  }
  if(G.charging&&G.state==='aim'){
    G.state='charging';
  }
  if(G.state==='charging'){
    G.power+=G.chargeDir*dt*95;
    if(G.power>=100){G.power=100;G.chargeDir=-1;}
    if(G.power<=0){G.power=0;G.chargeDir=1;}
  }
  if(G.state==='flying'&&G.lure){
    G.lure.vy+=620*dt; G.lure.x+=G.lure.vx*dt; G.lure.y+=G.lure.vy*dt;
    if(G.lure.y>=waterTop+4&&G.lure.vy>0){
      G.lure.y=waterTop+6; G.lure.inWater=true; splash(G.lure.x,waterTop+2,G.power>75);
      beginWait();
    }
    if(G.lure.x>W-16){ G.lure.x=W-16; G.lure.vx*=-0.3; }
  }
  if((G.state==='waiting'||G.state==='bite')&&G.lure){
    const lureDef=LURES.find(l=>l.id===G.lureId);
    let sink=lureDef.sink*(waterBottom-waterTop)*0.32;
    if(G.keys.KeyW||G.keys.ArrowUp) sink-=95;
    if(G.keys.KeyS||G.keys.ArrowDown) sink+=85;
    G.lure.sinkPhase+=dt*3;
    G.lure.y=clamp(G.lure.y+sink*dt+Math.sin(G.lure.sinkPhase)*9*dt,waterTop+10,waterBottom-16);
    if(G.keys.KeyA||G.keys.ArrowLeft||G.reelHeld&&G.state==='waiting'){
      G.lure.x-=52*dt; G.lure.y-=14*dt;
      if(rng()<dt*7) G.audio.reelClick();
    }
    if(G.lure.x<dockEdge+56){ say('Reeled in empty. Cast again!',1.8); G.lure=null; G.state='aim'; G.power=0;
      if(G.targetFish){G.targetFish.state='cruise';G.targetFish.timer=3;} }
    else if(G.state==='waiting'){
      G.biteTimer-=dt;
      if(G.biteTimer<1.6&&G.nibbleCount===0){ G.nibbleCount=1; G.audio.nibble(); splash(G.lure.x,waterTop+2); say('…a nibble. Steady…',1.4); }
      if(G.biteTimer<=0){
        G.state='bite'; G.biteTimer=1.05; G.audio.bite(); splash(G.lure.x,waterTop+2,true);
        say('❗ BITE! Click / SPACE — hook it in the ring!',1.6);
        if(G.targetFish){ G.targetFish.x=G.lure.x-30; G.targetFish.y=G.lure.y; }
      }
    } else if(G.state==='bite'){
      G.biteTimer-=dt;
      if(G.biteTimer<=0){
        say('It spat the lure… watch for the ring next time.',2.4);
        if(G.targetFish){G.targetFish.state='cruise';G.targetFish.timer=3;}
        G.lure=null; G.state='aim'; G.power=0;
      }
    }
  }
  if(G.state==='fight'&&G.hooked){
    const f=G.hooked, fight=f.sp.fight;
    G.surgeTimer-=dt;
    if(G.surgeTimer<=0){ G.surge=0.9+rng()*0.9; G.surgeTimer=2.2+rng()*2.4;
      if(G.fishDist>240) say(`→ ${f.sp.name} surges! Ease off the reel!`,1.5); }
    const surging=G.surge>0; if(surging) G.surge-=dt;
    const pull=(26+fight*30)*(surging?2.1:1)*(0.35+G.stamina*0.85);
    G.fishDist+=pull*dt;
    let tensionDelta=surging?6:-20;
    if(G.reelHeld){
      const reelSpeed=(134+G.gear.rod*28)*(1.15-fight*0.2);
      G.fishDist-=reelSpeed*dt;
      tensionDelta+=surging?34:24;
      G.stamina-=dt*0.07*(G.tension>45&&G.tension<85?1.6:1);
      if(rng()<dt*9) G.audio.reelClick();
    } else {
      G.stamina-=dt*0.012;
    }
    G.tension=clamp(G.tension+tensionDelta*dt*(1+G.gear.line*-0.13),4,100);
    if(G.tension>92){ G.strain+=dt; if(rng()<dt*4) G.audio.strain(); }
    else G.strain=Math.max(0,G.strain-dt*1.6);
    const breakAfter=0.95+G.gear.line*0.5;
    f.x=dockEdge+G.fishDist;
    const depthY=waterTop+(waterBottom-waterTop)*clamp((f.sp.depth[0]+f.sp.depth[1])/2,0.1,0.9);
    f.y=lerp(f.y,surging&&G.fishDist<430?waterTop-16:depthY+Math.sin(G.time*3.2)*22,dt*3.2);
    f.dir=G.reelHeld?-1:1; f.phase+=dt*16;
    G.rodBend=clamp(G.tension/100,0,1);
    G.splashCooldown-=dt;
    if(f.y<waterTop+14&&G.splashCooldown<=0){ splash(f.x,waterTop+2,true); G.splashCooldown=0.55; }
    if(G.strain>breakAfter) loseFish('snap');
    else if(G.fishDist<66) landFish();
    else if(G.fishDist>940) loseFish('escape');
  } else {
    G.rodBend=lerp(G.rodBend,G.state==='charging'?G.power/160:0.06,dt*5);
  }
  if(G.state==='caught'){
    G.catchTimer-=dt;
    if(G.catchTimer<=0){ G.catchCard=null; G.state='aim'; G.power=0; }
  }
  const lureForFish=(G.state==='waiting'||G.state==='bite')?G.lure:null;
  for(const f of G.fish) if(f!==G.hooked) f.update(dt,G.time,lureForFish,{left:330,right:W-20,top:waterTop,bottom:waterBottom});
  updateParticles(dt);
}
function updateParticles(dt){
  for(const p of G.particles){ p.life-=dt; if(!p.ring){ p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=(p.grav||0)*dt; } }
  G.particles=G.particles.filter(p=>p.life>0);
}
// ---------- drawing ----------
function drawLineAndLure(tip){
  if(G.state==='aim'||G.state==='charging'){
    // trajectory preview
    const power=G.state==='charging'?G.power:52;
    const speed=(430+power*6.4)*(1+G.gear.rod*0.09);
    let x=tip.x,y=tip.y,vx=Math.cos(G.aimAngle)*speed,vy=Math.sin(G.aimAngle)*speed;
    for(let i=0;i<34;i++){
      vy+=620*0.045; x+=vx*0.045; y+=vy*0.045;
      if(y>waterTop) break;
      ctx.globalAlpha=Math.max(0.25,0.95-i*0.022);
      ctx.fillStyle='#ffd94d'; ctx.strokeStyle='rgba(90,55,10,0.75)'; ctx.lineWidth=1.4;
      ctx.beginPath(); ctx.arc(x,y,4.2,0,7); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha=1;
    ctx.strokeStyle='rgba(255,217,77,0.9)'; ctx.lineWidth=2.4;
    ctx.beginPath(); ctx.ellipse(x,waterTop+4,17,5,0,0,7); ctx.stroke();
    // power meter
    if(G.state==='charging'){
      panel(ctx,470,596,340,44,0.85);
      ctx.fillStyle='rgba(255,255,255,0.18)'; roundRect(ctx,486,610,308,16,8); ctx.fill();
      const grad=ctx.createLinearGradient(486,0,794,0);
      grad.addColorStop(0,'#57a773'); grad.addColorStop(0.65,'#ffd94d'); grad.addColorStop(1,'#e4572e');
      ctx.fillStyle=grad; roundRect(ctx,486,610,308*G.power/100,16,8); ctx.fill();
      ctx.font='700 15px Georgia,serif'; ctx.fillStyle='#fff'; ctx.textAlign='center';
      ctx.fillText(`CAST POWER ${Math.round(G.power)}% — release!`,640,604+0);
    } else if(!G.panel) {
      ctx.font='600 16px Georgia,serif'; ctx.fillStyle='rgba(255,255,255,0.92)'; ctx.textAlign='center';
      ctx.shadowColor='rgba(0,0,0,0.6)'; ctx.shadowBlur=5;
      ctx.fillText('Aim with mouse · HOLD to charge · release to cast',640,642);
      ctx.shadowBlur=0;
    }
    return;
  }
  let end=null;
  if(G.state==='fight'&&G.hooked) end={x:G.hooked.x-G.hooked.dir*30,y:G.hooked.y};
  else if(G.lure) end=G.lure;
  if(!end) return;
  const sag=G.state==='fight'?clamp(46-G.tension*0.42,2,46):34;
  ctx.strokeStyle=G.tension>88&&G.state==='fight'?'rgba(255,90,70,0.98)':'rgba(245,250,255,0.92)';
  ctx.lineWidth=G.state==='fight'?2.6:2;
  ctx.beginPath(); ctx.moveTo(tip.x,tip.y);
  ctx.quadraticCurveTo((tip.x+end.x)/2,Math.max(tip.y,end.y)+sag,end.x,end.y); ctx.stroke();
  if(G.lure&&(G.state==='waiting'||G.state==='bite'||G.state==='flying')){
    const lure=LURES.find(l=>l.id===G.lureId);
    if(G.lureId==='glow'){
      const gg=ctx.createRadialGradient(end.x,end.y,2,end.x,end.y,42);
      gg.addColorStop(0,'rgba(190,255,170,0.8)'); gg.addColorStop(1,'rgba(190,255,170,0)');
      ctx.fillStyle=gg; ctx.fillRect(end.x-42,end.y-42,84,84);
    }
    ctx.fillStyle=G.lureId==='spinner'?'#e8a33d':G.lureId==='glow'?'#b8ff9e':'#d96c8a';
    ctx.beginPath(); ctx.ellipse(end.x,end.y,8,4.6,G.time*2,0,7); ctx.fill();
    ctx.strokeStyle='#e8eef2'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(end.x+6,end.y+7,5,0.4,4.6); ctx.stroke();
    if(G.state==='waiting'){
      ctx.font='600 13px Georgia,serif'; ctx.fillStyle='rgba(255,255,255,0.85)'; ctx.textAlign='left';
      ctx.fillText(`${lure.name} · depth ${Math.round(lureDepth01()*100)}%`,end.x+16,end.y-12);
    }
  }
  if(G.state==='bite'&&G.lure){
    const ringR=14+G.biteTimer*58;
    ctx.strokeStyle='#ffd94d'; ctx.lineWidth=4;
    ctx.beginPath(); ctx.arc(G.lure.x,waterTop-34,ringR,0,7); ctx.stroke();
    ctx.strokeStyle='#57c773'; ctx.lineWidth=3.4;
    ctx.beginPath(); ctx.arc(G.lure.x,waterTop-34,26,0,7); ctx.stroke();
    ctx.font='700 12px Georgia,serif'; ctx.fillStyle='#b8ffce'; ctx.textAlign='center';
    ctx.fillText('PERFECT',G.lure.x,waterTop-68);
    ctx.font='900 44px Georgia,serif'; ctx.fillStyle='#ffd94d'; ctx.textAlign='center';
    ctx.shadowColor='rgba(0,0,0,0.65)'; ctx.shadowBlur=7;
    ctx.fillText('!',G.lure.x,waterTop-18); ctx.shadowBlur=0;
  }
}
function drawFightHud(){
  if(G.state!=='fight'||!G.hooked) return;
  const x=390,y=566,w=500;
  panel(ctx,x,y,w,76,0.88);
  ctx.font='700 17px Georgia,serif'; ctx.fillStyle='#fff'; ctx.textAlign='left';
  ctx.fillText(`🎣 ${G.hooked.sp.name} — ${Math.max(0,Math.round(G.fishDist/28))} m out`,x+18,y+26);
  ctx.textAlign='right'; ctx.fillStyle=G.surge>0?'#ff9d7a':'#bcd8e8';
  ctx.fillText(G.surge>0?'→ SURGING! ease off':'hold to reel',x+w-18,y+26);
  // tension bar with green sweet zone
  ctx.fillStyle='rgba(255,255,255,0.16)'; roundRect(ctx,x+18,y+38,w-36,17,8); ctx.fill();
  ctx.fillStyle='rgba(87,199,115,0.55)'; ctx.fillRect(x+18+(w-36)*0.34,y+38,(w-36)*0.38,17);
  ctx.fillStyle='rgba(228,87,46,0.65)'; ctx.fillRect(x+18+(w-36)*0.86,y+38,(w-36)*0.14,17);
  const grad=ctx.createLinearGradient(x+18,0,x+w-18,0);
  grad.addColorStop(0,'#57c773'); grad.addColorStop(0.72,'#ffd94d'); grad.addColorStop(1,'#e4572e');
  ctx.fillStyle=grad; roundRect(ctx,x+18,y+38,(w-36)*G.tension/100,17,8); ctx.fill();
  ctx.font='700 13px Georgia,serif'; ctx.fillStyle='#20303f'; ctx.textAlign='left';
  ctx.fillText(`LINE TENSION ${Math.round(G.tension)}%`,x+26,y+51);
  // fish stamina
  ctx.fillStyle='rgba(255,255,255,0.16)'; roundRect(ctx,x+18,y+60,w-36,8,4); ctx.fill();
  ctx.fillStyle='#7ec8ff'; roundRect(ctx,x+18,y+60,(w-36)*clamp(G.stamina,0,1),8,4); ctx.fill();
}
function draw(){
  const scale=Math.min(canvas.width/W,canvas.height/H);
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='#0b1c2c'; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(scale,0,0,scale,(canvas.width-W*scale)/2,(canvas.height-H*scale)/2);
  const sky=drawSky(ctx,G.hour,G.time,G.weather.id);
  drawWater(ctx,G.hour,G.time,G.weather.id,sky);
  // ambient fish (dimmer with depth)
  for(const f of G.fish){
    if(f===G.hooked) continue;
    const depth01=(f.y-waterTop)/(waterBottom-waterTop);
    drawFish(ctx,f,{alpha:1-depth01*0.28});
  }
  const rodAngle=G.state==='aim'||G.state==='charging'?G.aimAngle-0.5:-0.62+G.rodBend*0.35;
  const rod=drawDockAndAngler(ctx,G.time,rodAngle,G.rodBend,G.hour);
  drawLineAndLure({x:rod.tipX,y:rod.tipY});
  if(G.hooked){
    drawFish(ctx,G.hooked,{struggle:true,angle:G.hooked.y<waterTop?-0.5:Math.sin(G.time*6)*0.14});
    if(G.hooked.y<waterTop+22){ // splash crown where the fish breaks the surface
      ctx.strokeStyle='rgba(230,250,255,0.92)'; ctx.lineWidth=3; ctx.lineCap='round';
      for(let i=0;i<9;i++){
        const a=Math.PI*(0.12+i*0.095)+Math.sin(G.time*11+i)*0.05, len=20+((i*37)%26);
        ctx.beginPath();
        ctx.moveTo(G.hooked.x+Math.cos(a)*14,waterTop+4);
        ctx.quadraticCurveTo(G.hooked.x+Math.cos(a)*len,waterTop-len*0.85,
                             G.hooked.x+Math.cos(a)*len*1.5,waterTop+5);
        ctx.stroke();
      }
      ctx.strokeStyle='rgba(255,255,255,0.75)'; ctx.lineWidth=2.4;
      ctx.beginPath(); ctx.ellipse(G.hooked.x,waterTop+6,58+Math.sin(G.time*7)*7,11,0,0,7); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(G.hooked.x,waterTop+8,92+Math.cos(G.time*5.4)*9,15,0,0,7); ctx.stroke();
    }
  }
  drawWeather(ctx,G.time,G.weather.id);
  drawParticles(ctx,G.particles);
  drawHud(ctx,G);
  drawLogStrip(ctx,G);
  drawFightHud();
  drawMessage(ctx,G);
  if(G.state==='aim'||G.state==='charging') drawLineAndLure({x:rod.tipX,y:rod.tipY}); // arc stays readable over banners
  if(G.state==='caught') drawCatchCard(ctx,G);
  if(G.panel==='log') drawLogPanel(ctx,G);
  else if(G.panel==='shop') drawShopPanel(ctx,G);
  else if(G.panel==='help') drawHelpPanel(ctx,G);
  else if(G.panel==='day') drawDaySummary(ctx,G);
  if(G.paused) drawPaused(ctx);
}
// ---------- input ----------
function toGame(e){
  const r=canvas.getBoundingClientRect();
  const scale=Math.min(r.width/W,r.height/H);
  return { x:((e.clientX-r.left)-(r.width-W*scale)/2)/scale,
           y:((e.clientY-r.top)-(r.height-H*scale)/2)/scale };
}
function pressButton(id){
  G.audio.ensure(); G.audio.uiClick();
  if(id==='log') G.panel=G.panel==='log'?null:'log';
  else if(id==='shop') G.panel=G.panel==='shop'?null:'shop';
  else if(id==='help') G.panel=G.panel==='help'?null:'help';
  else if(id==='sound'){ G.audio.toggleMute(); save(); }
  else if(id==='closePanel'){ G.panel=null; G.started=true; }
  else if(id==='nextDay') nextDay();
  else if(id.startsWith('lure:')){ G.lureId=id.slice(5); say(`Lure: ${LURES.find(l=>l.id===G.lureId).name} — ${LURES.find(l=>l.id===G.lureId).desc}`,2.4); }
  else if(id.startsWith('buy:')){
    const item=SHOP.find(s=>s.id===id.slice(4)), lvl=G.gear[item.id];
    if(lvl<item.max&&G.coins>=item.prices[lvl]){
      G.coins-=item.prices[lvl]; G.gear[item.id]++; G.audio.coin(); save();
      say(`🛒 ${item.name} upgraded to level ${G.gear[item.id]}!`,2.6);
    } else say('Not enough coins yet — land a few more fish!',2.2);
  }
}
canvas.addEventListener('pointermove',e=>{
  const p=toGame(e); G.mouse.x=p.x; G.mouse.y=p.y;
  if(G.state==='aim'&&!G.panel){
    const tip=rodTip();
    G.aimAngle=clamp(Math.atan2(p.y-tip.y,Math.max(60,p.x-tip.x)),-1.22,-0.16);
  }
});
canvas.addEventListener('pointerdown',e=>{
  const p=toGame(e); G.audio.ensure();
  for(const b of G.buttons) if(p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h){ pressButton(b.id); return; }
  if(G.panel||G.paused) return;
  G.mouse.down=true;
  if(G.state==='aim'){ G.charging=true; G.power=0; G.chargeDir=1; }
  else if(G.state==='bite'||G.state==='waiting') hookAttempt();
  if(G.state==='fight') G.reelHeld=true;
  if(G.state==='waiting') G.reelHeld=true;
});
window.addEventListener('pointerup',()=>{
  if(G.state==='charging'){ G.state='aim'; cast(); }
  G.charging=false; G.mouse.down=false; G.reelHeld=false;
});
window.addEventListener('keydown',e=>{
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
  if(e.repeat) return;
  G.keys[e.code]=true; G.audio.ensure();
  if(e.code==='Space'){
    if(G.panel==='help'){ G.panel=null; G.started=true; return; }
    if(G.state==='aim'&&!G.panel){ G.charging=true; G.power=0; G.chargeDir=1; }
    else if(G.state==='bite'||G.state==='waiting') hookAttempt();
    if(G.state==='fight'||G.state==='waiting') G.reelHeld=true;
  }
  if(e.code==='Digit1') pressButton('lure:worm');
  if(e.code==='Digit2') pressButton('lure:spinner');
  if(e.code==='Digit3') pressButton('lure:glow');
  if(e.code==='KeyL') pressButton('log');
  if(e.code==='KeyB') pressButton('shop');
  if(e.code==='KeyM') pressButton('sound');
  if(e.code==='KeyP') G.paused=!G.paused;
  if(e.code==='Escape') G.panel=null;
  if(e.code==='KeyR'&&G.dayOver) nextDay();
});
window.addEventListener('keyup',e=>{
  G.keys[e.code]=false;
  if(e.code==='Space'){
    if(G.state==='charging'){ G.state='aim'; cast(); }
    G.charging=false; G.reelHeld=false;
  }
});
function resize(){
  const dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.floor(innerWidth*dpr); canvas.height=Math.floor(innerHeight*dpr);
}
window.addEventListener('resize',resize); resize();
// ---------- screenshot states (real game states, seeded) ----------
function setupShot(name){
  G.started=true; G.panel=null;
  G.collection={minnow:{count:3,best:0.24},perch:{count:2,best:0.9},trout:{count:1,best:1.8},
                bass:{count:1,best:2.6},carp:{count:1,best:3.4},koi:{count:1,best:2.1}};
  G.log=[{name:'Lantern Perch',kg:0.9,coins:18},{name:'Honey Carp',kg:3.4,coins:74},{name:'Moonveil Koi',kg:2.1,coins:196}];
  if(name==='cover'){
    G.hour=18.55; G.weather=WEATHERS[4]; G.catches=7; G.dayCatches=7; G.coins=512; G.dayCoins=342; G.biggest=3.4;
    spawnFish(15);
    const pike=new Fish(SPECIES.find(s=>s.id==='pike'),760,waterTop-26,-1,rng);
    pike.scale=1.75; pike.hooked=true; pike.phase=2.2;
    G.fish.push(pike); G.hooked=pike; G.state='fight';
    G.fishDist=452; G.tension=68; G.stamina=0.55; G.surge=0.7; G.rodBend=0.72;
    G.lureId='spinner';
    for(let i=0;i<22;i++) G.particles.push({x:760+(rng()-0.5)*130,y:waterTop-rng()*46,vx:(rng()-0.5)*160,vy:-40-rng()*150,size:2+rng()*3.4,life:0.8,maxLife:0.9,color:'rgba(220,245,255,0.95)',grav:520});
    say('🎣 Reed Pike on! Hold to reel — ease off when it surges!',9);
  } else if(name==='aim'){
    G.hour=8.3; G.weather=WEATHERS[1]; G.catches=3; G.dayCatches=3; G.coins=148; G.dayCoins=96;
    spawnFish(16); G.state='charging'; G.power=34; G.aimAngle=-0.44; G.lureId='spinner'; G.rodBend=0.3;
    say('🎯 Aim the arc into the shallows — trout rise in the morning',9);
  } else if(name==='catch'){
    G.hour=19.05; G.weather=WEATHERS[4]; G.catches=8; G.dayCatches=8; G.coins=708; G.dayCoins=538; G.biggest=3.4;
    spawnFish(14); G.state='caught'; G.catchTimer=99;
    G.catchCard={sp:SPECIES.find(s=>s.id==='koi'),kg:2.14,coins:196,isNew:true,perfect:true,lengthCm:52};
    sparkle(640,300); sparkle(500,240,'rgba(160,230,255,0.95)');
  } else if(name==='shop'){
    G.hour=12.4; G.weather=WEATHERS[2]; G.catches=11; G.dayCatches=6; G.coins=486; G.dayCoins=391;
    G.gear={rod:1,line:1,boots:0}; spawnFish(14); G.panel='shop'; G.state='aim';
  }
}
load(); spawnFish();
const shot=params.get('shot');
if(shot) setupShot(shot);
window.__lanternLake=G;
let last=performance.now();
function frame(now){
  const dt=Math.min(0.05,(now-last)/1000); last=now;
  if(!shot||params.get('live')) update(dt); else { G.time+=dt; updateParticles(dt);
    for(const f of G.fish) if(f!==G.hooked) f.update(dt,G.time,null,{left:330,right:W-20,top:waterTop,bottom:waterBottom});
    if(G.hooked) G.hooked.phase+=dt*13; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
