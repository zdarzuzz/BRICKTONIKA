import {ids,voiceIds,drums,audible,degreeMidi,voiceMidi,freq,rootFor,chord} from './music.js';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export class Engine{
 constructor(getState,onStep,beforeStep=null){this.state=getState;this.onStep=onStep;this.beforeStep=beforeStep;this.index=0;this.running=false;this.voices=new Set();this.queue=[]}
 async init(){
  if(this.ctx){await this.ctx.resume();return}
  if(this.initializing)return this.initializing;
  this.initializing=this.initialize();
  try{await this.initializing}finally{this.initializing=null}
 }
 async initialize(){
  const T=window.Tone;
  if(T){await T.start();this.tone=T;this.ctx=T.getContext().rawContext}
  else this.ctx=new (window.AudioContext||window.webkitAudioContext)();
  await this.ctx.resume();
  this.buildGraph();
  if(this.tone)this.event=this.tone.Transport.scheduleRepeat(t=>this.tick(t),'8n');
 }
 buildGraph(){
  const c=this.ctx;
  this.bus=c.createGain();this.channels={};
  for(const id of ids){const gain=c.createGain(),filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=18000;gain.connect(filter).connect(this.bus);this.channels[id]={gain,filter}}
  this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=20000;
  this.bus.connect(this.filter);
  this.dist=c.createWaveShaper();this.dist.oversample='2x';this.distDry=c.createGain();this.distWet=c.createGain();this.mix=c.createGain();
  this.filter.connect(this.distDry).connect(this.mix);this.filter.connect(this.dist).connect(this.distWet).connect(this.mix);
  this.delay=c.createDelay(2);this.delayFeedback=c.createGain();this.delayWet=c.createGain();this.delay.connect(this.delayFeedback).connect(this.delay);this.mix.connect(this.delay).connect(this.delayWet);
  this.reverb=c.createConvolver();const impulse=c.createBuffer(2,c.sampleRate*2,c.sampleRate);
  for(let channel=0;channel<2;channel++){const d=impulse.getChannelData(channel);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)**3}
  this.reverb.buffer=impulse;this.reverbWet=c.createGain();this.mix.connect(this.reverb).connect(this.reverbWet);
  this.chorus=c.createDelay(.1);this.chorus.delayTime.value=.018;this.lfo=c.createOscillator();this.lfo.frequency.value=.65;this.depth=c.createGain();this.depth.gain.value=.003;this.lfo.connect(this.depth).connect(this.chorus.delayTime);this.lfo.start();this.chorusWet=c.createGain();this.mix.connect(this.chorus).connect(this.chorusWet);
  this.master=c.createGain();for(const x of [this.mix,this.delayWet,this.reverbWet,this.chorusWet])x.connect(this.master);
  this.limiter=c.createDynamicsCompressor();Object.assign(this.limiter.threshold,{value:-8});this.limiter.knee.value=0;this.limiter.ratio.value=20;this.limiter.attack.value=.001;this.limiter.release.value=.08;
  this.analyser=c.createAnalyser();this.analyser.fftSize=512;this.master.connect(this.limiter).connect(this.analyser).connect(c.destination);this.samples=new Float32Array(512);
  this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);const data=this.noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  this.update();
 }
 ramp(p,v,time=this.ctx.currentTime,smoothing=.025){p.cancelScheduledValues(time);p.setTargetAtTime(v,time,smoothing)}
 update(s=this.state(),time=this.ctx?.currentTime,smoothing=.025){
  if(!this.ctx||!this.master)return;
  const r=(p,v)=>this.ramp(p,v,time,smoothing);
  for(const id of ids){const t=s.tracks[id];r(this.channels[id].gain.gain,audible(s,id)?t.volume/100:0);r(this.channels[id].filter.frequency,id==='bass'||id==='chords'||voiceIds.includes(id)?180*(100**(t.filter/100)):18000)}
  r(this.master.gain,s.master/100*.8);
  const fx=(id)=>s.effects[id].on?s.effects[id].amount/100:0;
  r(this.filter.frequency,s.effects.filter.on?220*90**fx('filter'):20000);
  r(this.reverbWet.gain,fx('reverb')*.55);r(this.delayWet.gain,fx('delay')*.45);r(this.delayFeedback.gain,.12+fx('delay')*.36);
  r(this.delay.delayTime,60/s.bpm*.75);r(this.chorusWet.gain,fx('chorus')*.65);r(this.depth.gain,.001+fx('chorus')*.007);
  const d=fx('distortion');r(this.distDry.gain,1-d*.3);r(this.distWet.gain,d*.3);
  const curve=new Float32Array(1024);for(let i=0;i<curve.length;i++){const x=i*2/(curve.length-1)-1;curve[i]=Math.tanh(x*(1+d*3))/Math.tanh(1+d*3)}this.dist.curve=curve;
  if(this.tone&&this.lastBpm!==s.bpm){this.tone.Transport.bpm.rampTo(s.bpm,.08);this.lastBpm=s.bpm}
 }
 envelope(source,output,time,duration,attack,release,amp,filter){
  const c=this.ctx,g=c.createGain();const nodes=[source,g];let end=time+duration+release;
  g.gain.setValueAtTime(.00001,time);g.gain.exponentialRampToValueAtTime(Math.max(.00002,amp),time+Math.min(attack,duration*.7));g.gain.exponentialRampToValueAtTime(Math.max(.00002,amp*.48),time+duration);g.gain.exponentialRampToValueAtTime(.00001,end);
  if(filter){source.connect(filter);filter.connect(g);nodes.push(filter)}else source.connect(g);
  g.connect(output);const v={source,g,nodes};this.voices.add(v);
  source.onended=()=>{for(const n of nodes)n.disconnect();this.voices.delete(v)};
  source.start(time);source.stop(end+.02);
 }
 osc(id,midi,time,duration,type,amp,attack=.009,release=.1,ratio=1,detune=0,endFreq=null){
  const o=this.ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(freq(midi)*ratio,time);o.detune.value=detune;if(endFreq)o.frequency.exponentialRampToValueAtTime(endFreq,time+.12);
  this.envelope(o,this.channels[id].gain,time,duration,attack,release,amp);
 }
 // Independent ADSR and vibrato LFO per custom oscillator note.
 customVoice(id,midi,time,duration,t){
  const c=this.ctx,o=c.createOscillator(),g=c.createGain(),lfo=c.createOscillator(),depth=c.createGain();
  const attack=.003+t.attack/100*.24,decay=.015+t.decay/100*.36,release=.025+t.release/100*.65;
  const a=Math.min(attack,duration*.7),d=Math.min(decay,Math.max(.001,duration-a)),end=time+duration+release;
  const amp={sine:.17,triangle:.13,square:.067,sawtooth:.075}[t.wave]||.12;
  o.type=t.wave;o.frequency.setValueAtTime(freq(midi),time);
  lfo.type='sine';lfo.frequency.value=.2+t.lfoRate/100*9.8;depth.gain.value=t.lfoDepth/100*35;
  lfo.connect(depth).connect(o.detune);o.connect(g).connect(this.channels[id].gain);
  g.gain.setValueAtTime(.00001,time);g.gain.exponentialRampToValueAtTime(amp,time+a);
  g.gain.exponentialRampToValueAtTime(Math.max(.00002,amp*t.sustain/100),time+a+d);
  g.gain.setValueAtTime(Math.max(.00002,amp*t.sustain/100),time+duration);g.gain.exponentialRampToValueAtTime(.00001,end);
  const v={source:o,g,nodes:[o,g,lfo,depth],extra:lfo};this.voices.add(v);
  o.onended=()=>{try{lfo.stop()}catch{}for(const n of v.nodes)n.disconnect();this.voices.delete(v)};
  lfo.start(time);o.start(time);lfo.stop(end+.02);o.stop(end+.02);
 }
 noiseHit(time,amp,duration,frequency,type='highpass'){
  const n=this.ctx.createBufferSource(),f=this.ctx.createBiquadFilter();n.buffer=this.noise;f.type=type;f.frequency.value=frequency;f.Q.value=.8;this.envelope(n,this.channels.drums.gain,time,duration,.002,.035,amp,f)
 }
 drum(k,t){
  if(k==='kick')this.osc('drums',39,t,.14,'sine',.28,.003,.08,1,0,43);
  if(k==='snare'){this.noiseHit(t,.095,.09,1700,'bandpass');this.osc('drums',50,t,.055,'triangle',.07,.002,.04)}
  if(k==='hat')this.noiseHit(t,.046,.035,6500);
  if(k==='clap'){for(let i=0;i<3;i++)this.noiseHit(t+i*.012,.043,.028,1250,'bandpass')}
  if(k==='perc'){this.osc('drums',76,t,.045,'sine',.09,.002,.075,1,0,550)}
 }
 tick(time){
  if(!this.running)return;
  const absolute=this.index++,automation=this.beforeStep?.(absolute,time),s=automation?.state||this.state(),i=absolute%8,root=rootFor(s,absolute),beat=30/s.bpm;
  if(automation)this.update(s,time,.09);
  this.queue.push({time,i,root,automation});
  for(const id of ids){
   if(!audible(s,id))continue;
   const t=s.tracks[id];if(id==='drums'){for(const k of drums)if(t.kit[k][i])this.drum(k,time);continue}
   const step=t.steps[i];if(!step.on)continue;
   const note=(d,o)=>degreeMidi(s.key,s.mode,d,o),d=root+step.degree;
   if(voiceIds.includes(id)){this.customVoice(id,voiceMidi(s,id,step.degree),time,beat*.8,t);continue}
   if(id==='bass'){const len=beat*(.25+t.length/100*.72);this.osc(id,note(d,2),time,len,'sine',.21,.012,.08);this.osc(id,note(d,2),time,len,'triangle',.065,.012,.07)}
   if(id==='lead'){const a=.004+t.attack/100*.07,r=.06+t.release/100*.36;this.osc(id,note(d,4),time,beat*.42,'sine',.15,a,r);this.osc(id,note(d,4),time,beat*.10,'sine',.065,.003,.035,2.76);this.osc(id,note(d,4),time,beat*.07,'sine',.024,.002,.025,5.4)}
   if(id==='chords'){const tones=chord(root);const inversion=[0,2,4].indexOf(step.degree);for(let j=0;j<Math.max(0,inversion);j++)tones.push(tones.shift()+7);for(const n of tones){this.osc(id,note(n,3),time,beat*1.65,'triangle',.055,.04+t.attack*.002,.18,1,-3);this.osc(id,note(n,3),time,beat*1.65,'sawtooth',.018,.06,.22,1,5)}}
   if(id==='arp'){let tones=[d,d+2,d+4].map(x=>root+((x-root)%7));tones=tones.map(x=>[root,root+2,root+4].reduce((a,b)=>Math.abs(b-x)<Math.abs(a-x)?b:a));const order=t.direction==='down'?[2,1,0]:t.direction==='bounce'?[0,2,1]:[0,1,2];const count=Number(t.speed);for(let n=0;n<count;n++){const m=note(tones[order[n%3]],5);this.osc(id,m,time+n*beat/count,beat/count*.45,'sine',.078,.003,.085);this.osc(id,m,time+n*beat/count,beat/count*.25,'square',.012,.003,.045)}}
   if(id==='texture'){const r=.12+t.release/100*.75;this.osc(id,note(d,5),time,beat*.6,'sine',.055,.035,r);this.osc(id,note(d,5),time,beat*.3,'sine',.022,.02,r,2.01+t.tone/100*.4);this.osc(id,note(d,5),time,beat*.12,'sine',.011,.012,r*.55,4.1)}
  }
 }
 async play(){
  if(this.running)return;await this.init();if(this.running)return;
  this.running=true;this.update();this.queue=[];
  if(this.tone){this.tone.Transport.start('+0.05');return}
  this.next=this.ctx.currentTime+.045;this.pump();
 }
 pump(){
  if(!this.running)return;
  const now=this.ctx.currentTime;
  if(this.next<now-.1)this.next=now+.03;
  while(this.next<now+.12){this.tick(this.next);this.next+=30/this.state().bpm}
  this.timer=setTimeout(()=>this.pump(),25);
 }
 halt(reset=false){
  this.running=false;clearTimeout(this.timer);
  if(this.tone){if(reset)this.tone.Transport.stop();else this.tone.Transport.pause()}
  if(this.ctx){const now=this.ctx.currentTime;for(const v of this.voices){try{v.g.gain.cancelScheduledValues(now);v.g.gain.setValueAtTime(.00001,now);v.extra?.stop(now+.005);v.source.stop(now+.005)}catch{}}}
  if(!reset&&this.queue.length)this.index=Math.max(0,this.index-this.queue.filter(x=>x.time>this.ctx.currentTime).length);
  this.queue=[];if(reset)this.index=0;
 }
 frame(){if(!this.ctx)return 0;while(this.queue.length&&this.queue[0].time<=this.ctx.currentTime){const x=this.queue.shift();this.onStep(x.i,x.root,x.automation)}this.analyser.getFloatTimeDomainData(this.samples);return Math.max(...this.samples.map(Math.abs))}
}
