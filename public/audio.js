import {audioState,audioEvents} from './assets/audio-state.js';
const chords=[[110,130.81,164.81],[87.31,110,130.81],[130.81,164.81,196],[98,123.47,146.83]];
export class Sound {
 constructor(){this.ctx=null;this.on=false;this.timer=null;this.state=null;this.lastUpdate=0;this.nextBeat=0;this.step=0;this.duckUntil=0;this.sleepTimer=null;this.offline=false;this.voices=new Set();}
 init(ctx){
  this.ctx=ctx;this.master=ctx.createGain();this.master.gain.value=0;
  const compressor=ctx.createDynamicsCompressor();compressor.threshold.value=-12;compressor.knee.value=12;compressor.ratio.value=8;compressor.attack.value=.005;compressor.release.value=.18;
  const limiter=ctx.createWaveShaper();limiter.curve=Float32Array.from({length:2048},(_,i)=>.9*Math.tanh((i/2047*2-1)*1.5));
  this.master.connect(compressor).connect(limiter).connect(ctx.destination);
  this.music=ctx.createGain();this.musicFilter=ctx.createBiquadFilter();this.musicFilter.type='lowpass';this.music.connect(this.musicFilter).connect(this.master);
  this.noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const data=this.noise.getChannelData(0);let seed=123456;
  for(let i=0;i<data.length;i++){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;data[i]=(seed>>>0)/2147483648-1;}
  this.engines=[0,1].map(t=>{
   const gain=ctx.createGain(),filter=ctx.createBiquadFilter(),pan=ctx.createStereoPanner();gain.gain.value=0;filter.type='lowpass';pan.pan.value=t?.2:-.2;
   filter.connect(gain).connect(pan).connect(this.master);
   const fundamental=ctx.createOscillator(),harmonic=ctx.createOscillator(),low=ctx.createOscillator(),h=ctx.createGain(),l=ctx.createGain();
   fundamental.type='triangle';harmonic.type='sawtooth';low.type='square';h.gain.value=.16;l.gain.value=.07;
   fundamental.frequency.value=t?29:41;harmonic.frequency.value=t?58:82;low.frequency.value=t?14.5:20.5;
   fundamental.connect(filter);harmonic.connect(h).connect(filter);low.connect(l).connect(filter);[fundamental,harmonic,low].forEach(o=>o.start());
   return {gain,filter,pan,fundamental,harmonic,low};
  });
  this.road=ctx.createGain();this.road.gain.value=0;const roadFilter=ctx.createBiquadFilter();roadFilter.type='bandpass';roadFilter.frequency.value=700;roadFilter.Q.value=.5;
  const road=ctx.createBufferSource();road.buffer=this.noise;road.loop=true;road.connect(roadFilter).connect(this.road).connect(this.master);road.start();
  this.turbos=[0,1].map(t=>{
   const gain=ctx.createGain(),filter=ctx.createBiquadFilter(),pan=ctx.createStereoPanner(),source=ctx.createBufferSource(),whistle=ctx.createOscillator(),level=ctx.createGain();
   gain.gain.value=0;filter.type='bandpass';filter.frequency.value=2400;filter.Q.value=.7;pan.pan.value=t?.2:-.2;level.gain.value=.12;whistle.frequency.value=t?720:850;
   source.buffer=this.noise;source.loop=true;source.connect(filter).connect(gain);whistle.connect(level).connect(gain);gain.connect(pan).connect(this.master);source.start();whistle.start();return {gain,whistle};
  });
 }
 target(param,value,timeConstant=.1){const now=this.ctx.currentTime;param.cancelScheduledValues(now);param.setTargetAtTime(value,now,timeConstant);}
 async toggle(){
  clearTimeout(this.sleepTimer);
  if(this.on){this.on=false;for(const voice of this.voices){try{voice.stop();}catch{}}this.voices.clear();clearInterval(this.timer);this.timer=null;this.target(this.master.gain,0,.015);this.sleepTimer=setTimeout(()=>{if(!this.on)void this.ctx.suspend();},90);return false;}
  if(!this.ctx)this.init(new AudioContext());await this.ctx.resume();this.on=true;this.target(this.master.gain,.72,.035);this.nextBeat=this.ctx.currentTime+.03;this.step=0;
  this.mix();this.pump();this.timer=setInterval(()=>this.pump(),25);return true;
 }
 mix(){
  if(!this.ctx||!this.on)return;
  const stale=!this.offline&&Date.now()-this.lastUpdate>1500;
  const m=audioState(stale?{phase:'offline'}:this.state||{}),now=this.ctx.currentTime;
  this.target(this.music.gain,m.music*(now<this.duckUntil?.4:1));this.target(this.musicFilter.frequency,m.cutoff,.18);this.target(this.road.gain,m.road,.15);
  this.engines.forEach((e,t)=>{const a=m.engines[t];this.target(e.fundamental.frequency,a.pitch,.12);this.target(e.harmonic.frequency,a.pitch*2,.12);this.target(e.low.frequency,a.pitch/2,.12);this.target(e.gain.gain,a.gain,.12);this.target(e.filter.frequency,a.cutoff,.14);this.target(this.turbos[t].gain.gain,m.boost[t]?.035:0,.08);});
  this.mixState=m;return m;
 }
 tone(freq,duration=.18,gain=.08,type='sine',when=this.ctx?.currentTime,bus=this.master,endFreq=null){
  if(!this.on||!this.ctx)return;
  const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,when);if(endFreq)o.frequency.exponentialRampToValueAtTime(endFreq,when+duration);
  g.gain.setValueAtTime(.0001,when);g.gain.linearRampToValueAtTime(gain,when+.008);g.gain.exponentialRampToValueAtTime(.0001,when+duration);o.connect(g).connect(bus);this.voices.add(o);o.onended=()=>{this.voices.delete(o);o.disconnect();g.disconnect();};o.start(when);o.stop(when+duration+.01);
 }
 hiss(duration,gain,frequency,endFrequency,when=this.ctx.currentTime,bus=this.master){
  if(!this.on)return;
  const n=this.ctx.createBufferSource(),f=this.ctx.createBiquadFilter(),g=this.ctx.createGain();n.buffer=this.noise;f.type='bandpass';f.Q.value=.7;f.frequency.setValueAtTime(frequency,when);f.frequency.exponentialRampToValueAtTime(endFrequency,when+duration);
  g.gain.setValueAtTime(.0001,when);g.gain.linearRampToValueAtTime(gain,when+.025);g.gain.exponentialRampToValueAtTime(.0001,when+duration);n.connect(f).connect(g).connect(bus);this.voices.add(n);n.onended=()=>{this.voices.delete(n);n.disconnect();f.disconnect();g.disconnect();};n.start(when);n.stop(when+duration+.01);
 }
 cue(event){
  const now=this.ctx.currentTime;this.duckUntil=now+.65;
  if(event.startsWith('count:')){const go=event==='count:0';this.tone(go?880:440,go?.28:.12,.12);}
  if(event==='start'||event==='resume'){this.tone(220,.45,.12,'triangle',now,this.master,880);this.hiss(.45,.09,300,1600);}
  if(event.startsWith('turbo:')){this.hiss(.65,.2,450,3500);this.tone(180,.5,.09,'sine',now,this.master,620);}
  if(event==='brake'){this.hiss(.85,.18,2200,180);this.tone(523,.22,.07,'sine',now+.25);this.tone(659,.3,.06,'sine',now+.45);}
  if(event.startsWith('rest:'))this.tone(660,.1,.07);
  if(event==='finish'){[523.25,659.25,783.99,1046.5,783.99,1046.5].forEach((f,i)=>this.tone(f,.45,.1,'triangle',now+i*.14));this.hiss(.65,.12,1800,500);}
 }
 beat(when){
  const m=this.mixState||audioState(this.state||{}),i=this.step++,chord=chords[Math.floor(i/16)%4],note=chord[[0,1,2,1,2,1,0,2][i%8]],bus=this.music;
  if(i%16===0)for(const f of chord)this.tone(f,1.8,.07,'sine',when,bus);
  if(m.moving){
   if(i%4===0)this.tone(135,.18,.36,'sine',when,bus,43);
   if(i%8===4)this.hiss(.13,.15,1500,1000,when,bus);
   this.hiss(.035,m.boost.some(Boolean)?.07:.045,6500,5000,when,bus);
   if(i%2===0)this.tone(chord[0]/2,.22,.17,'triangle',when,bus);
   if(i%2===0||m.progress>.85||m.boost.some(Boolean))this.tone(note*2,.14,.065,'triangle',when,bus);
  }else if(i%4===0)this.tone(note,.38,.055,'sine',when,bus);
 }
 pump(){
  if(!this.on)return;const m=this.mix(),now=this.ctx.currentTime;
  if(this.nextBeat<now-.2)this.nextBeat=now;
  for(let guard=0;this.nextBeat<now+.12&&guard<8;guard++){this.beat(this.nextBeat);this.nextBeat+=30/m.tempo;}
 }
 update(s){
  const events=audioEvents(this.state,s);this.state={...s,positions:[...s.positions],activity:[...s.activity],turbo:[...s.turbo]};this.lastUpdate=Date.now();
  if(!this.on)return;for(const event of events)this.cue(event);this.mix();
 }
 dispose(){clearInterval(this.timer);clearTimeout(this.sleepTimer);this.timer=null;this.on=false;return this.ctx?.close?.();}
}
