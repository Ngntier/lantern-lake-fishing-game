// audio.js — every sound is synthesized with WebAudio: no files, no network.
// Cast whoosh, splash, bite plip, reel clicks, catch chime, gentle lake ambience.
export class LakeAudio {
  constructor(){ this.ctx=null; this.muted=false; this.ambientNodes=null; }
  ensure(){
    if(this.ctx) { if(this.ctx.state==='suspended') this.ctx.resume(); return; }
    try{ this.ctx=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ this.ctx=null; }
    if(this.ctx) this.startAmbience();
  }
  toggleMute(){ this.muted=!this.muted; if(this.master) this.master.gain.value=this.muted?0:0.9; return this.muted; }
  out(){ if(!this.master){ this.master=this.ctx.createGain(); this.master.gain.value=this.muted?0:0.9; this.master.connect(this.ctx.destination);} return this.master; }
  tone(freq,dur,type='sine',vol=0.15,slideTo=null,delay=0){
    if(!this.ctx||this.muted) return;
    const t=this.ctx.currentTime+delay, o=this.ctx.createOscillator(), g=this.ctx.createGain();
    o.type=type; o.frequency.setValueAtTime(freq,t);
    if(slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30,slideTo),t+dur);
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+0.012);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g); g.connect(this.out()); o.start(t); o.stop(t+dur+0.05);
  }
  noise(dur,vol=0.12,filterFreq=900,delay=0){
    if(!this.ctx||this.muted) return;
    const t=this.ctx.currentTime+delay, len=Math.floor(this.ctx.sampleRate*dur);
    const buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate), d=buf.getChannelData(0);
    for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*(1-i/len);
    const src=this.ctx.createBufferSource(); src.buffer=buf;
    const f=this.ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=filterFreq; f.Q.value=0.8;
    const g=this.ctx.createGain(); g.gain.value=vol;
    src.connect(f); f.connect(g); g.connect(this.out()); src.start(t);
  }
  cast(){ this.noise(0.35,0.10,1400); this.tone(700,0.3,'sine',0.03,180); }
  splash(big=false){ this.noise(big?0.5:0.3,big?0.22:0.13,big?600:900); this.tone(220,0.25,'sine',0.06,90); }
  nibble(){ this.tone(880,0.09,'sine',0.08,660); }
  bite(){ this.tone(1320,0.14,'triangle',0.16,990); this.tone(1760,0.18,'triangle',0.12,null,0.09); this.splash(); }
  hookSet(perfect){ this.tone(perfect?990:660,0.16,'triangle',0.16,perfect?1480:880); if(perfect) this.tone(1980,0.25,'sine',0.1,null,0.1); }
  reelClick(){ this.noise(0.04,0.05,2600); }
  strain(){ this.tone(140,0.2,'sawtooth',0.035,110); }
  lineSnap(){ this.noise(0.18,0.2,3200); this.tone(900,0.3,'sawtooth',0.08,120); }
  catchChime(rare){ const base=rare?784:587; [0,4,7,12].forEach((n,i)=>this.tone(base*Math.pow(2,n/12),0.35,'triangle',0.13,null,i*0.09)); }
  coin(){ this.tone(1568,0.12,'square',0.05); this.tone(2093,0.22,'square',0.045,null,0.07); }
  questDone(){ [523,659,784,1047].forEach((f,i)=>this.tone(f,0.3,'triangle',0.12,null,i*0.1)); }
  uiClick(){ this.tone(740,0.07,'triangle',0.07); }
  startAmbience(){
    if(!this.ctx||this.ambientNodes) return;
    // Soft filtered-noise water wash, very quiet, LFO-swelled.
    const len=this.ctx.sampleRate*2, buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate), d=buf.getChannelData(0);
    let last=0; for(let i=0;i<len;i++){ const w=Math.random()*2-1; last=(last+0.02*w)/1.02; d[i]=last*3.2; }
    const src=this.ctx.createBufferSource(); src.buffer=buf; src.loop=true;
    const f=this.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=480;
    const g=this.ctx.createGain(); g.gain.value=0.035;
    const lfo=this.ctx.createOscillator(); lfo.frequency.value=0.13;
    const lfoGain=this.ctx.createGain(); lfoGain.gain.value=0.016;
    lfo.connect(lfoGain); lfoGain.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(this.out()); src.start(); lfo.start();
    this.ambientNodes={src,lfo};
  }
  birdChirp(){ if(Math.random()<0.5){ this.tone(2400+Math.random()*800,0.12,'sine',0.025,3200); this.tone(2800,0.1,'sine',0.02,2200,0.16);} }
}
