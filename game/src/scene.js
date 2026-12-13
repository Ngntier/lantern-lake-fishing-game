// scene.js — Lantern Lake itself: day-cycle sky, sun and moon, layered hills,
// the cutaway water column with light rays and weed beds, dock, angler, weather.
export const LAYOUT = { W:1280, H:720, waterTop:332, waterBottom:692, dockEdge:308, anglerX:228, dockY:332 };
const { W,H,waterTop,waterBottom } = LAYOUT;

function lerp(a,b,t){ return a+(b-a)*t; }
function mix(c1,c2,t){ return [0,1,2].map(i=>Math.round(lerp(c1[i],c2[i],t))); }
function rgb(c,a=1){ return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
function roundRectPath(ctx,x,y,w,h,r){
  ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
}
// Sky keyframes by hour: [hour, top, horizon, waterTop, waterDeep, sunGlow]
const SKY=[
  [4.5,[24,32,72],[92,74,110],[30,84,104],[10,42,66]],
  [6.5,[86,130,190],[250,183,120],[52,128,150],[18,70,96]],
  [9,  [96,168,224],[196,232,246],[64,156,178],[22,88,116]],
  [13, [82,160,228],[188,230,248],[58,164,184],[20,92,122]],
  [17, [92,140,205],[248,205,140],[58,140,162],[18,78,104]],
  [19.2,[70,72,140],[252,150,96],[44,104,128],[14,58,86]],
  [20.5,[26,34,80],[120,84,120],[28,78,100],[10,44,70]],
  [24, [16,22,56],[60,58,96],[22,64,88],[8,36,60]],
];
export function skyAt(hour){
  let a=SKY[0], b=SKY[SKY.length-1];
  for(let i=0;i<SKY.length-1;i++) if(hour>=SKY[i][0]&&hour<=SKY[i+1][0]){a=SKY[i];b=SKY[i+1];break;}
  const t=Math.max(0,Math.min(1,(hour-a[0])/Math.max(0.001,b[0]-a[0])));
  return { top:mix(a[1],b[1],t), horizon:mix(a[2],b[2],t), waterTop:mix(a[3],b[3],t), waterDeep:mix(a[4],b[4],t) };
}
export function drawSky(ctx, hour, t, weather){
  const sky=skyAt(hour);
  const g=ctx.createLinearGradient(0,0,0,waterTop);
  g.addColorStop(0,rgb(sky.top)); g.addColorStop(1,rgb(sky.horizon));
  ctx.fillStyle=g; ctx.fillRect(0,0,W,waterTop+2);
  const dayFrac=(hour-5)/15, sunX=lerp(140,1140,Math.max(0,Math.min(1,dayFrac)));
  const sunY=waterTop-40-Math.sin(Math.max(0,Math.min(1,dayFrac))*Math.PI)*215;
  const isNight=hour>19.6||hour<5.4;
  if(isNight){
    ctx.fillStyle='rgba(255,255,240,0.9)';
    for(let i=0;i<70;i++){ const x=(i*173)%W, y=(i*97)%240+8; ctx.globalAlpha=0.35+0.6*Math.abs(Math.sin(t*0.8+i)); ctx.fillRect(x,y,2,2); }
    ctx.globalAlpha=1;
    const mx=1010,my=86;
    const mg=ctx.createRadialGradient(mx,my,10,mx,my,90);
    mg.addColorStop(0,'rgba(240,244,255,0.5)'); mg.addColorStop(1,'rgba(240,244,255,0)');
    ctx.fillStyle=mg; ctx.fillRect(mx-90,my-90,180,180);
    ctx.fillStyle='#f2f4e8'; ctx.beginPath(); ctx.arc(mx,my,27,0,7); ctx.fill();
    ctx.fillStyle=rgb(sky.top); ctx.beginPath(); ctx.arc(mx+13,my-7,23,0,7); ctx.fill();
  } else {
    const sg=ctx.createRadialGradient(sunX,sunY,8,sunX,sunY,190);
    sg.addColorStop(0,'rgba(255,236,170,0.85)'); sg.addColorStop(0.25,'rgba(255,205,120,0.35)'); sg.addColorStop(1,'rgba(255,205,120,0)');
    ctx.fillStyle=sg; ctx.fillRect(sunX-190,sunY-190,380,380);
    ctx.fillStyle='#fff3c4'; ctx.beginPath(); ctx.arc(sunX,sunY,30,0,7); ctx.fill();
    ctx.fillStyle='#ffd97a'; ctx.beginPath(); ctx.arc(sunX,sunY,24,0,7); ctx.fill();
  }
  // drifting clouds
  ctx.fillStyle=weather==='rain'?'rgba(90,105,125,0.6)':'rgba(255,255,255,0.55)';
  for(let i=0;i<6;i++){
    const cx=((i*263+t*(6+i*2))%(W+320))-160, cy=86+(i%3)*38, s=0.5+(i%3)*0.24;
    ctx.beginPath();
    ctx.ellipse(cx,cy,64*s,19*s,0,0,7); ctx.ellipse(cx+42*s,cy+5*s,46*s,15*s,0,0,7);
    ctx.ellipse(cx-46*s,cy+7*s,42*s,13*s,0,0,7); ctx.fill();
  }
  // birds
  if(!isNight && weather!=='rain'){
    ctx.strokeStyle='rgba(30,45,60,0.65)'; ctx.lineWidth=2;
    for(let i=0;i<4;i++){
      const bx=((i*340+t*22)%(W+200))-100, by=78+i*26+Math.sin(t+i*2)*5, flap=Math.sin(t*7+i*1.7)*5;
      ctx.beginPath(); ctx.moveTo(bx-11,by+flap); ctx.quadraticCurveTo(bx,by-5,bx,by);
      ctx.quadraticCurveTo(bx,by-5,bx+11,by+flap); ctx.stroke();
    }
  }
  // layered hills + pine silhouettes
  const hill=(base,amp,color,seed)=>{
    ctx.fillStyle=color; ctx.beginPath(); ctx.moveTo(0,waterTop);
    for(let x=0;x<=W;x+=32) ctx.lineTo(x,base-Math.abs(Math.sin(x*0.004+seed))*amp-Math.sin(x*0.013+seed*2)*14);
    ctx.lineTo(W,waterTop); ctx.closePath(); ctx.fill();
  };
  hill(waterTop-58,86,rgb(mix(sky.top,[70,110,110],0.55),0.75),1.7);
  hill(waterTop-16,58,rgb(mix(sky.top,[38,84,66],0.6),0.92),4.2);
  ctx.fillStyle=rgb(mix(sky.top,[22,58,44],0.65));
  for(let i=0;i<26;i++){
    const x=330+i*38+((i*53)%17), base=waterTop-6-((i*29)%26), hgt=34+((i*41)%30);
    ctx.beginPath(); ctx.moveTo(x,base-hgt); ctx.lineTo(x-11,base); ctx.lineTo(x+11,base); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x,base-hgt-14); ctx.lineTo(x-8,base-hgt+12); ctx.lineTo(x+8,base-hgt+12); ctx.closePath(); ctx.fill();
  }
  return sky;
}
export function drawWater(ctx, hour, t, weather, sky){
  const g=ctx.createLinearGradient(0,waterTop,0,waterBottom);
  g.addColorStop(0,rgb(sky.waterTop,0.96)); g.addColorStop(0.5,rgb(mix(sky.waterTop,sky.waterDeep,0.55),0.97)); g.addColorStop(1,rgb(sky.waterDeep,0.99));
  ctx.fillStyle=g; ctx.fillRect(0,waterTop,W,waterBottom-waterTop);
  // sun light rays into the column
  const dayFrac=Math.max(0,Math.min(1,(hour-5)/15));
  if(hour>5.4&&hour<19.6){
    ctx.save(); ctx.globalCompositeOperation='lighter';
    for(let i=0;i<5;i++){
      const x=lerp(240,1120,dayFrac)+ (i-2)*120 + Math.sin(t*0.4+i)*16;
      const rg=ctx.createLinearGradient(x,waterTop,x+70,waterBottom);
      rg.addColorStop(0,'rgba(255,240,190,0.13)'); rg.addColorStop(1,'rgba(255,240,190,0)');
      ctx.fillStyle=rg; ctx.beginPath();
      ctx.moveTo(x-26,waterTop); ctx.lineTo(x+26,waterTop); ctx.lineTo(x+120,waterBottom); ctx.lineTo(x-30,waterBottom);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // depth zone guides (subtle, labelled at right)
  const zones=[['SURFACE',0.16],['SHALLOWS',0.42],['DEEP',0.72],['LAKE BED',0.97]];
  ctx.font='600 11px Georgia,serif'; ctx.textAlign='right';
  for(const [label,f] of zones){
    const y=waterTop+(waterBottom-waterTop)*f;
    ctx.strokeStyle='rgba(255,255,255,0.10)'; ctx.setLineDash([4,7]);
    ctx.beginPath(); ctx.moveTo(330,y); ctx.lineTo(W-14,y); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle='rgba(255,255,255,0.42)'; ctx.fillText(label,W-18,y-5);
  }
  // lake bed, rocks, weed
  ctx.fillStyle='#5d5240'; ctx.beginPath(); ctx.moveTo(0,waterBottom);
  for(let x=0;x<=W;x+=40) ctx.lineTo(x,waterBottom-8-Math.sin(x*0.01)*9-((x*7)%13));
  ctx.lineTo(W,waterBottom); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#6e6250';
  for(let i=0;i<14;i++){ const x=350+i*68+((i*37)%23); ctx.beginPath(); ctx.ellipse(x,waterBottom-12-((i*19)%10),20+((i*13)%16),10+((i*7)%7),0,0,7); ctx.fill(); }
  for(let i=0;i<34;i++){
    const x=336+i*28+((i*31)%15), hgt=44+((i*47)%74), sway=Math.sin(t*1.1+i*1.3)*7;
    ctx.strokeStyle=i%3?'rgba(46,125,80,0.8)':'rgba(74,160,96,0.85)'; ctx.lineWidth=3.4; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(x,waterBottom-8);
    ctx.quadraticCurveTo(x+sway*0.4,waterBottom-hgt*0.55,x+sway,waterBottom-hgt); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+7,waterBottom-8);
    ctx.quadraticCurveTo(x+7-sway*0.3,waterBottom-hgt*0.4,x+7-sway*0.7,waterBottom-hgt*0.72); ctx.stroke();
  }
  // rising bubbles
  ctx.fillStyle='rgba(255,255,255,0.35)';
  for(let i=0;i<26;i++){
    const x=360+((i*149)%880), y=waterBottom-((t*22+i*67)%(waterBottom-waterTop-30));
    ctx.beginPath(); ctx.arc(x+Math.sin(t*2+i)*4,y,1.6+(i%3),0,7); ctx.fill();
  }
  // surface waves + sparkle
  ctx.strokeStyle='rgba(255,255,255,0.55)'; ctx.lineWidth=2;
  ctx.beginPath();
  for(let x=0;x<=W;x+=14){ const y=waterTop+Math.sin(x*0.045+t*2.4)*2.4+Math.sin(x*0.013-t*1.3)*1.8; x===0?ctx.moveTo(x,y):ctx.lineTo(x,y); }
  ctx.stroke();
  ctx.fillStyle='rgba(255,246,200,0.8)';
  for(let i=0;i<36;i++){ const x=(i*211+t*36)%W; ctx.globalAlpha=0.25+0.55*Math.abs(Math.sin(t*2.2+i*1.9)); ctx.fillRect(x,waterTop+3+((i*17)%14),9,2); }
  ctx.globalAlpha=1;
  // lily pads
  for(const [x,s] of [[520,1],[862,0.8],[1088,1.15],[690,0.65]]){
    const y=waterTop+5+Math.sin(t*1.6+x)*2;
    ctx.fillStyle='#3e7d4e'; ctx.beginPath(); ctx.ellipse(x,y,30*s,8*s,0,0.25,Math.PI*2-0.25); ctx.fill();
    ctx.fillStyle='#57a773'; ctx.beginPath(); ctx.ellipse(x-4*s,y-2*s,22*s,6*s,0,0,7); ctx.fill();
  }
  ctx.fillStyle='#f6c6d8'; ctx.beginPath(); ctx.ellipse(1088,waterTop-2,8,6,0,0,7); ctx.fill();
  ctx.fillStyle='#fff0f5'; ctx.beginPath(); ctx.ellipse(1088,waterTop-6,5,5,0,0,7); ctx.fill();
}
export function drawDockAndAngler(ctx, t, rodAngle, rodBend, hour){
  const {dockEdge,anglerX,dockY}=LAYOUT;
  // shore bank left
  ctx.fillStyle='#4a5d3a'; ctx.beginPath();
  ctx.moveTo(0,waterTop+66); ctx.quadraticCurveTo(150,waterTop-8,330,waterTop+4);
  ctx.lineTo(330,waterBottom); ctx.lineTo(0,waterBottom); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#5c7247'; ctx.beginPath();
  ctx.moveTo(0,waterTop+40); ctx.quadraticCurveTo(160,waterTop-16,330,waterTop+2);
  ctx.lineTo(330,waterTop+34); ctx.quadraticCurveTo(150,waterTop+22,0,waterTop+74); ctx.closePath(); ctx.fill();
  // underwater shore slope so the cutaway edge reads as a bank, not a wall
  const slope=ctx.createLinearGradient(300,waterTop,470,waterBottom);
  slope.addColorStop(0,'rgba(122,106,72,0.95)'); slope.addColorStop(1,'rgba(74,84,58,0.95)');
  ctx.fillStyle=slope; ctx.beginPath();
  ctx.moveTo(318,waterTop+2); ctx.quadraticCurveTo(392,waterTop+150,452,waterBottom);
  ctx.lineTo(318,waterBottom); ctx.closePath(); ctx.fill();
  ctx.fillStyle='rgba(160,140,96,0.8)';
  for(let i=0;i<10;i++){ ctx.beginPath(); ctx.ellipse(336+i*9,waterTop+46+i*32,7+(i%3)*3,4,0.5,0,7); ctx.fill(); }
  // old willow + grass tufts + flowers + wooden sign on the bank
  ctx.strokeStyle='#5f432a'; ctx.lineWidth=13; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(52,waterTop+34); ctx.quadraticCurveTo(44,waterTop-60,66,waterTop-128); ctx.stroke();
  ctx.lineWidth=6;
  ctx.beginPath(); ctx.moveTo(58,waterTop-88); ctx.quadraticCurveTo(20,waterTop-128,-6,waterTop-120); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(62,waterTop-104); ctx.quadraticCurveTo(104,waterTop-142,138,waterTop-128); ctx.stroke();
  for(let i=0;i<22;i++){
    const x=-8+i*8+((i*29)%13), top=waterTop-118-((i*37)%36), sway=Math.sin(t*1.2+i*0.9)*6;
    ctx.strokeStyle=i%2?'rgba(84,140,84,0.9)':'rgba(110,168,96,0.9)'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(x+34,top); ctx.quadraticCurveTo(x+30+sway,top+52,x+26+sway*1.5,top+96+((i*17)%30)); ctx.stroke();
  }
  for(let i=0;i<30;i++){
    const x=8+(i*67)%300, y=waterTop+34+((i*43)%120);
    ctx.strokeStyle='rgba(110,168,96,0.85)'; ctx.lineWidth=2.2;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-3,y-9); ctx.moveTo(x,y); ctx.lineTo(x+3,y-11); ctx.stroke();
    if(i%4===0){ ctx.fillStyle=i%8?'#f6c6d8':'#ffd94d'; ctx.beginPath(); ctx.arc(x,y-12,2.6,0,7); ctx.fill(); }
  }
  ctx.fillStyle='#6e4a2a'; ctx.fillRect(38,waterTop+118,7,54);
  ctx.fillStyle='#8a6544'; roundRectPath(ctx,6,waterTop+92,104,34,6); ctx.fill();
  ctx.strokeStyle='rgba(60,40,20,0.6)'; ctx.lineWidth=1.6; roundRectPath(ctx,6,waterTop+92,104,34,6); ctx.stroke();
  ctx.font='700 14px Georgia,serif'; ctx.fillStyle='#fff3cf'; ctx.textAlign='center';
  ctx.fillText('Lantern Lake',58,waterTop+114);
  if(hour<7.5||hour>17.5){
    for(let i=0;i<14;i++){
      const fx=30+((i*89)%300)+Math.sin(t*0.9+i*2.1)*16, fy=waterTop-30+((i*53)%150)+Math.cos(t*1.3+i)*9;
      ctx.globalAlpha=0.35+0.6*Math.abs(Math.sin(t*1.7+i*1.4));
      ctx.fillStyle='#ffe98a'; ctx.beginPath(); ctx.arc(fx,fy,2.4,0,7); ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  // reeds at shore
  for(let i=0;i<16;i++){
    const x=306+i*5, hgt=52+((i*23)%44), sway=Math.sin(t*1.4+i)*5;
    ctx.strokeStyle='#3f6d45'; ctx.lineWidth=3; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(x,waterTop+16); ctx.quadraticCurveTo(x+sway*0.4,waterTop-hgt*0.5,x+sway,waterTop-hgt); ctx.stroke();
    if(i%3===0){ ctx.fillStyle='#7a4a2b'; ctx.beginPath(); ctx.ellipse(x+sway,waterTop-hgt-6,4,11,sway*0.03,0,7); ctx.fill(); }
  }
  // dock planks + posts
  ctx.fillStyle='#8a6544';
  for(let i=0;i<7;i++) ctx.fillRect(96+i*31,dockY-8,28,10);
  ctx.fillStyle='#755335';
  ctx.fillRect(92,dockY+2,224,7);
  for(const px of [116,196,292]){ ctx.fillStyle='#5f432a'; ctx.fillRect(px,dockY,12,92); }
  ctx.strokeStyle='rgba(60,40,20,0.5)'; ctx.lineWidth=1.4;
  for(let i=0;i<7;i++){ ctx.beginPath(); ctx.moveTo(96+i*31,dockY-8); ctx.lineTo(96+i*31,dockY+2); ctx.stroke(); }
  // lantern posts (glow at dawn/dusk/night)
  const glow = hour<7.5||hour>17.5 ? 1 : 0.25;
  for(const lx of [104,300]){
    ctx.fillStyle='#4c3823'; ctx.fillRect(lx,dockY-96,6,90);
    ctx.fillRect(lx-3,dockY-102,20,6);
    const lg=ctx.createRadialGradient(lx+10,dockY-84,2,lx+10,dockY-84,64);
    lg.addColorStop(0,`rgba(255,196,96,${0.55*glow})`); lg.addColorStop(1,'rgba(255,196,96,0)');
    ctx.fillStyle=lg; ctx.fillRect(lx-54,dockY-148,128,128);
    ctx.fillStyle='#2e2a24'; ctx.fillRect(lx+2,dockY-96,16,24);
    ctx.fillStyle=`rgba(255,214,130,${0.55+0.45*glow})`; ctx.fillRect(lx+5,dockY-93,10,18);
    ctx.fillStyle='#fff6d8'; ctx.beginPath(); ctx.ellipse(lx+10,dockY-84,3,6+Math.sin(t*9+lx)*1.2,0,0,7); ctx.fill();
  }
  // tackle box + bucket
  ctx.fillStyle='#b5502f'; ctx.fillRect(150,dockY-26,44,20);
  ctx.fillStyle='#93401f'; ctx.fillRect(150,dockY-30,44,7);
  ctx.strokeStyle='#5f2c14'; ctx.lineWidth=2.4; ctx.beginPath(); ctx.arc(172,dockY-30,11,Math.PI,0); ctx.stroke();
  ctx.fillStyle='#7d8a96'; ctx.beginPath(); ctx.moveTo(258,dockY-24); ctx.lineTo(288,dockY-24); ctx.lineTo(284,dockY-4); ctx.lineTo(262,dockY-4); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#bfe3ee'; ctx.beginPath(); ctx.ellipse(273,dockY-24,15,4,0,0,7); ctx.fill();
  // angler: legs, coat, head+hat, arms to rod grip
  const ax=anglerX, ay=dockY-8, bob=Math.sin(t*1.8)*1.2;
  ctx.strokeStyle='#33424f'; ctx.lineWidth=9; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(ax-4,ay-44); ctx.lineTo(ax-9,ay-2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax+7,ay-44); ctx.lineTo(ax+13,ay-2); ctx.stroke();
  ctx.fillStyle='#2b2b2b'; ctx.fillRect(ax-17,ay-6,15,6); ctx.fillRect(ax+6,ay-6,16,6);
  const coat=ctx.createLinearGradient(ax-18,ay-96,ax+18,ay-40);
  coat.addColorStop(0,'#c9563c'); coat.addColorStop(1,'#9c3f2a');
  ctx.fillStyle=coat; ctx.beginPath();
  ctx.moveTo(ax-16,ay-40+bob); ctx.quadraticCurveTo(ax-19,ay-88+bob,ax-6,ay-96+bob);
  ctx.lineTo(ax+12,ay-96+bob); ctx.quadraticCurveTo(ax+20,ay-70+bob,ax+15,ay-40+bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle='#f0c297'; ctx.beginPath(); ctx.arc(ax+3,ay-108+bob,13,0,7); ctx.fill();
  ctx.fillStyle='#e8b64c'; ctx.beginPath(); ctx.ellipse(ax+3,ay-117+bob,24,6,0,0,7); ctx.fill();
  ctx.beginPath(); ctx.arc(ax+3,ay-118+bob,13,Math.PI,0); ctx.fill();
  ctx.fillStyle='#b5502f'; ctx.fillRect(ax-10,ay-121+bob,26,5);
  ctx.fillStyle='#3a2c22'; ctx.beginPath(); ctx.arc(ax+11,ay-107+bob,2,0,7); ctx.fill();
  ctx.strokeStyle='rgba(90,50,30,0.7)'; ctx.lineWidth=1.6;
  ctx.beginPath(); ctx.arc(ax+9,ay-101+bob,4,0.3,1.7); ctx.stroke();
  // rod: grip at hands, curved by bend; returns tip position
  const handX=ax+20, handY=ay-74+bob;
  ctx.strokeStyle='#a83f2a'; ctx.lineWidth=9;
  ctx.beginPath(); ctx.moveTo(ax+10,ay-86+bob); ctx.quadraticCurveTo(ax+22,ay-80+bob,handX,handY); ctx.stroke();
  ctx.fillStyle='#f0c297'; ctx.beginPath(); ctx.arc(handX,handY,5.5,0,7); ctx.fill();
  const rodLen=196;
  const tipX=handX+Math.cos(rodAngle)*rodLen, tipY=handY+Math.sin(rodAngle)*rodLen;
  const midX=handX+Math.cos(rodAngle)*rodLen*0.55, midY=handY+Math.sin(rodAngle)*rodLen*0.55+rodBend*46;
  ctx.strokeStyle='#6e4a2a'; ctx.lineWidth=5; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(handX-14,handY+9); ctx.quadraticCurveTo(midX,midY,tipX,tipY); ctx.stroke();
  ctx.strokeStyle='#8a6544'; ctx.lineWidth=2.6;
  ctx.beginPath(); ctx.moveTo(handX,handY); ctx.quadraticCurveTo(midX,midY,tipX,tipY); ctx.stroke();
  // reel
  ctx.fillStyle='#39424c'; ctx.beginPath(); ctx.arc(handX+4,handY+13,9,0,7); ctx.fill();
  ctx.strokeStyle='#c8d2da'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(handX+4,handY+13,6,0,7); ctx.stroke();
  return { tipX, tipY, handX, handY };
}
export function drawWeather(ctx, t, weather){
  if(weather==='rain'){
    ctx.strokeStyle='rgba(190,220,245,0.55)'; ctx.lineWidth=1.6; ctx.lineCap='round';
    ctx.beginPath();
    for(let i=0;i<110;i++){
      const x=((i*137+t*260)%(W+80))-40, y=((i*211+t*620)%(waterTop+60));
      ctx.moveTo(x,y); ctx.lineTo(x-5,y+17);
    }
    ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,0.4)'; ctx.lineWidth=1.4;
    for(let i=0;i<22;i++){
      const x=340+((i*173)%900), ph=(t*1.4+i*0.37)%1;
      ctx.globalAlpha=0.5*(1-ph);
      ctx.beginPath(); ctx.ellipse(x,waterTop+6+((i*29)%22),5+ph*17,2+ph*4.5,0,0,7); ctx.stroke();
    }
    ctx.globalAlpha=1;
  } else if(weather==='fog'){
    for(let i=0;i<4;i++){
      const y=150+i*52, x=Math.sin(t*0.14+i*1.8)*90;
      const fg=ctx.createLinearGradient(0,y-30,0,y+34);
      fg.addColorStop(0,'rgba(235,242,246,0)'); fg.addColorStop(0.5,'rgba(235,242,246,0.34)'); fg.addColorStop(1,'rgba(235,242,246,0)');
      ctx.fillStyle=fg; ctx.fillRect(x-120,y-30,W+240,64);
    }
  } else if(weather==='breeze'){
    ctx.strokeStyle='rgba(255,255,255,0.35)'; ctx.lineWidth=2; ctx.lineCap='round';
    for(let i=0;i<7;i++){
      const x=((i*331+t*130)%(W+260))-130, y=90+i*30+Math.sin(t*2+i)*7;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.quadraticCurveTo(x+34,y-8,x+72,y); ctx.stroke();
    }
  }
}
export function drawParticles(ctx, particles){
  for(const p of particles){
    ctx.globalAlpha=Math.max(0,Math.min(1,p.life/p.maxLife));
    ctx.fillStyle=p.color;
    if(p.ring){
      ctx.strokeStyle=p.color; ctx.lineWidth=2.4;
      ctx.beginPath(); ctx.ellipse(p.x,p.y,p.size*(1.6-p.life/p.maxLife)+4,(p.size*(1.6-p.life/p.maxLife)+4)*0.32,0,0,7); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(p.x,p.y,p.size,0,7); ctx.fill();
    }
  }
  ctx.globalAlpha=1;
}
