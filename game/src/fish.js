// fish.js — procedural fish: each species drawn from its colours and pattern,
// swimming with a tail-beat wiggle, depth-zone AI, and lure curiosity.
export class Fish {
  constructor(species, x, y, dir, rng){
    this.sp=species; this.x=x; this.y=y; this.dir=dir; this.rng=rng;
    this.phase=rng()*Math.PI*2; this.speed=14+rng()*22;
    this.homeY=y; this.state='cruise'; this.timer=2+rng()*5; this.hooked=false;
    this.scale=species.size*(0.8+rng()*0.45);
  }
  update(dt, t, lure, water){
    this.phase+=dt*(this.state==='chase'?13:7);
    this.timer-=dt;
    if(this.hooked) return;
    if(this.state==='cruise'){
      this.x+=this.dir*this.speed*dt;
      this.y+=Math.sin(t*0.9+this.phase)*7*dt+(this.homeY-this.y)*0.25*dt;
      if(this.x<water.left+40) this.dir=1;
      if(this.x>water.right-40) this.dir=-1;
      if(lure && lure.inWater){
        const dx=lure.x-this.x, dy=lure.y-this.y, d=Math.hypot(dx,dy);
        const depth01=(lure.y-water.top)/(water.bottom-water.top);
        const inZone=depth01>=this.sp.depth[0]-0.12 && depth01<=this.sp.depth[1]+0.12;
        if(inZone && d<300 && this.timer<0){ this.state='chase'; }
      }
    } else if(this.state==='chase'){
      if(!lure || !lure.inWater){ this.state='cruise'; this.timer=3; return; }
      const dx=lure.x-this.x, dy=lure.y-this.y, d=Math.max(1,Math.hypot(dx,dy));
      const sp=this.speed*2.6;
      this.x+=dx/d*sp*dt; this.y+=dy/d*sp*dt;
      this.dir=dx>=0?1:-1;
      if(d<26) this.state='inspect';
    } else if(this.state==='inspect'){
      if(!lure || !lure.inWater){ this.state='cruise'; this.timer=3; return; }
      const tx=lure.x-this.dir*34, ty=lure.y+Math.sin(t*3+this.phase)*5;
      this.x+=(tx-this.x)*2.2*dt; this.y+=(ty-this.y)*2.2*dt;
    }
    this.y=Math.max(water.top+16,Math.min(water.bottom-18,this.y));
  }
}
export function drawFish(ctx, fish, opts={}){
  const sp=fish.sp, s=fish.scale*(opts.scale||1), L=64*s, H=26*s;
  ctx.save(); ctx.translate(fish.x,fish.y);
  ctx.rotate(opts.angle||0); ctx.scale(fish.dir,1);
  if(opts.alpha!==undefined) ctx.globalAlpha=opts.alpha;
  const wag=Math.sin(fish.phase)*(opts.struggle?0.55:0.32);
  // tail fin
  ctx.fillStyle=sp.fin;
  ctx.beginPath();
  ctx.moveTo(-L*0.38,0);
  ctx.quadraticCurveTo(-L*0.62,-H*0.75+wag*H*0.7,-L*0.68,-H*0.62+wag*H);
  ctx.quadraticCurveTo(-L*0.55,0,-L*0.68,H*0.62+wag*H);
  ctx.quadraticCurveTo(-L*0.62,H*0.75+wag*H*0.7,-L*0.38,0);
  ctx.fill();
  // body
  const grad=ctx.createLinearGradient(0,-H/2,0,H/2);
  grad.addColorStop(0,sp.body); grad.addColorStop(0.62,sp.body); grad.addColorStop(1,sp.belly);
  ctx.fillStyle=grad;
  ctx.beginPath();
  ctx.moveTo(-L*0.42,0);
  ctx.quadraticCurveTo(-L*0.1,-H*0.62,L*0.28,-H*0.34);
  ctx.quadraticCurveTo(L*0.52,-H*0.12,L*0.52,0);
  ctx.quadraticCurveTo(L*0.52,H*0.14,L*0.26,H*0.36);
  ctx.quadraticCurveTo(-L*0.12,H*0.6,-L*0.42,0);
  ctx.fill();
  // pattern, clipped to body
  ctx.save(); ctx.clip();
  if(sp.pattern==='bars'){
    ctx.fillStyle='rgba(30,50,30,0.4)';
    for(let i=0;i<4;i++){ const bx=-L*0.25+i*L*0.17; ctx.fillRect(bx,-H*0.6,L*0.07,H*1.2); }
  } else if(sp.pattern==='stripe'){
    ctx.fillStyle='rgba(255,255,255,0.45)'; ctx.fillRect(-L*0.45,-H*0.1,L*0.95,H*0.2);
    ctx.fillStyle='rgba(0,0,0,0.18)'; ctx.fillRect(-L*0.45,H*0.12,L*0.95,H*0.08);
  } else if(sp.pattern==='spots'){
    ctx.fillStyle='rgba(40,30,40,0.5)';
    const spots=[[-0.25,-0.2],[-0.05,0.12],[0.12,-0.25],[0.28,0.05],[-0.15,0.28],[0.05,-0.02]];
    for(const [px,py] of spots){ ctx.beginPath(); ctx.arc(px*L,py*H,2.6*s,0,7); ctx.fill(); }
  } else if(sp.pattern==='scales'){
    ctx.strokeStyle='rgba(90,60,10,0.35)'; ctx.lineWidth=1.4*s;
    for(let r=0;r<3;r++) for(let i=0;i<6;i++){
      ctx.beginPath(); ctx.arc(-L*0.32+i*L*0.13,-H*0.28+r*H*0.28,L*0.075,0.15*Math.PI,0.85*Math.PI); ctx.stroke();
    }
  } else if(sp.pattern==='patches'){
    ctx.fillStyle='#e07a5f';
    ctx.beginPath(); ctx.ellipse(-L*0.12,-H*0.18,L*0.17,H*0.3,0.4,0,7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(L*0.24,H*0.16,L*0.13,H*0.24,-0.3,0,7); ctx.fill();
    ctx.fillStyle='#3d405b';
    ctx.beginPath(); ctx.ellipse(L*0.02,H*0.05,L*0.09,H*0.18,0.2,0,7); ctx.fill();
  }
  // sheen
  ctx.fillStyle='rgba(255,255,255,0.20)';
  ctx.beginPath(); ctx.ellipse(L*0.05,-H*0.3,L*0.34,H*0.13,-0.06,0,7); ctx.fill();
  ctx.restore();
  // dorsal + pectoral fins
  ctx.fillStyle=sp.fin;
  ctx.beginPath(); ctx.moveTo(-L*0.18,-H*0.42);
  ctx.quadraticCurveTo(L*0.02,-H*0.95,L*0.2,-H*0.36);
  ctx.quadraticCurveTo(0,-H*0.3,-L*0.18,-H*0.42); ctx.fill();
  ctx.save(); ctx.translate(L*0.16,H*0.22); ctx.rotate(0.7+wag*0.5);
  ctx.beginPath(); ctx.ellipse(0,H*0.22,L*0.09,H*0.3,0,0,7); ctx.fill(); ctx.restore();
  // gill + eye + mouth
  ctx.strokeStyle='rgba(0,0,0,0.28)'; ctx.lineWidth=1.6*s;
  ctx.beginPath(); ctx.arc(L*0.3,0,H*0.34,-1.1,1.1); ctx.stroke();
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(L*0.4,-H*0.12,3.4*s,0,7); ctx.fill();
  ctx.fillStyle='#14202b'; ctx.beginPath(); ctx.arc(L*0.415,-H*0.12,1.9*s,0,7); ctx.fill();
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(L*0.43,-H*0.18,0.8*s,0,7); ctx.fill();
  ctx.strokeStyle='rgba(0,0,0,0.4)'; ctx.lineWidth=1.4*s;
  ctx.beginPath(); ctx.arc(L*0.5,H*0.06,3*s,2.6,4.4); ctx.stroke();
  ctx.restore();
}
