import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../js/audio.js';
import {preset,ids} from '../js/music.js';
import {makeAutoTarget,arrangementAt} from '../js/arrangement.js';
import {renderMixWav} from '../js/export.js';
// A structural Web Audio double: verifies graph, scheduling and cleanup,
// not waveform quality or the native browser audio implementation.
class Param{value=0;setValueAtTime(v){this.value=v}exponentialRampToValueAtTime(v){this.value=v}setTargetAtTime(v){this.value=v}cancelScheduledValues(){}}
class Node{
 constructor(){this.outputs=[];for(const k of ['gain','frequency','detune','Q','delayTime','threshold','knee','ratio','attack','release'])this[k]=new Param()}
 connect(n){this.outputs.push(n);return n}disconnect(){this.outputs=[]}
 start(t){this.startTime=t}stop(t){this.stopTime=t}getFloatTimeDomainData(a){a.fill(0)}
}
class Context{
 currentTime=0;sampleRate=8000;destination=new Node();
 async resume(){}
 createGain(){return new Node()}createBiquadFilter(){return new Node()}createWaveShaper(){return new Node()}createDelay(){return new Node()}createConvolver(){return new Node()}createOscillator(){return new Node()}createDynamicsCompressor(){return new Node()}createAnalyser(){return new Node()}createBufferSource(){return new Node()}
 createBuffer(n,len){const arrays=Array.from({length:n},()=>new Float32Array(len));return {getChannelData:i=>arrays[i]}}
}
globalThis.window={AudioContext:Context};
test('offline export builds the same graph and schedules a full composition',async()=>{
 let context;class Offline extends Context{constructor(channels,length,rate){super();this.sampleRate=rate;this.length=length;this.channels=channels;this.started=[];context=this}createOscillator(){const n=super.createOscillator();const start=n.start.bind(n);n.start=t=>{this.started.push(t);start(t)};return n}async startRendering(){const data=new Float32Array(this.length);return {numberOfChannels:this.channels,length:this.length,sampleRate:this.sampleRate,getChannelData:()=>data}}}
 globalThis.OfflineAudioContext=Offline;
 try{const s=preset('day'),blob=await renderMixWav(s,4);assert.equal(blob.type,'audio/wav');assert.equal(blob.size,44+context.length*4);assert.ok(context.started.length>32);assert.ok(Math.max(...context.started.filter(Number.isFinite))>6);const auto=await renderMixWav(s,4,true);assert.ok(auto.size>blob.size);assert.ok(Math.max(...context.started.filter(Number.isFinite))>25)}finally{delete globalThis.OfflineAudioContext}
});
test('each solo instrument schedules sources and cleanup',async()=>{
 const s=preset('day');const e=new Engine(()=>s,()=>{});
 await e.init();assert.equal(e.analyser.outputs[0],e.ctx.destination);
 for(const id of ids){for(const k of ids)s.tracks[k].solo=k===id;e.running=true;e.index=0;for(let i=0;i<8;i++)e.tick(1+i*.25);assert.ok(e.voices.size>0,id);for(const v of e.voices)assert.ok(v.source.stopTime>v.source.startTime);e.halt(true);assert.equal(e.index,0);for(const v of [...e.voices])v.source.onended();assert.equal(e.voices.size,0)}
});
test('all effects change connected AudioParams, master and mute update',async()=>{
 const s=preset(),e=new Engine(()=>s,()=>{});await e.init();
 for(const x of Object.values(s.effects)){x.on=true;x.amount=50}e.update();
 assert.ok(e.reverbWet.gain.value>0);assert.ok(e.delayWet.gain.value>0);assert.ok(e.chorusWet.gain.value>0);assert.ok(e.distWet.gain.value>0);assert.ok(e.filter.frequency.value<20000);
 for(const x of Object.values(s.effects))x.on=false;e.update();assert.equal(e.reverbWet.gain.value,0);assert.equal(e.delayWet.gain.value,0);assert.equal(e.chorusWet.gain.value,0);assert.equal(e.distWet.gain.value,0);assert.equal(e.filter.frequency.value,20000);
 s.master=0;s.tracks.lead.mute=true;e.update();assert.equal(e.master.gain.value,0);assert.equal(e.channels.lead.gain.gain.value,0);
});
test('custom voice waveforms, ADSR and vibrato use independent audio nodes',async()=>{
 const s=preset(),e=new Engine(()=>s,()=>{});await e.init();
 const a=s.tracks.voice1,b=s.tracks.voice2;a.wave='square';a.lfoDepth=60;a.lfoRate=50;b.wave='sawtooth';b.lfoDepth=0;
 e.customVoice('voice1',60,1,.3,a);e.customVoice('voice2',64,1,.3,b);
 const [x,y]=[...e.voices];assert.equal(x.source.type,'square');assert.equal(y.source.type,'sawtooth');
 assert.equal(x.extra.frequency.value,5.1000000000000005);assert.equal(x.nodes[3].gain.value,21);assert.equal(y.nodes[3].gain.value,0);
 assert.ok(x.source.stopTime>1.3);e.halt(true);assert.equal(x.extra.stopTime,.005);assert.equal(y.source.stopTime,.005);
});
test('the same voice cell sounds the same pitch across all four chord roots',async()=>{
 const s=preset(),e=new Engine(()=>s,()=>{});await e.init();
 for(const id of ids)s.tracks[id].mute=!['voice1','voice2'].includes(id);
 for(const id of ['voice1','voice2'])s.tracks[id].steps=Array.from({length:8},(_,i)=>({on:i===0,degree:3}));
 const scheduled=[];e.customVoice=(id,midi)=>scheduled.push({id,midi});
 e.running=true;for(let i=0;i<32;i++)e.tick(1+i*.25);
 for(const id of ['voice1','voice2']){const notes=scheduled.filter(n=>n.id===id);assert.equal(notes.length,4);assert.equal(new Set(notes.map(n=>n.midi)).size,1)}
});
test('automatic arrangement is applied before audio scheduling and emitted at the audible step',async()=>{
 const t=makeAutoTarget('day'),frames=[],base=preset(),e=new Engine(()=>base,(i,root,snapshot)=>frames.push(snapshot),i=>arrangementAt(t,i));
 await e.init();e.running=true;
 const played=[];e.customVoice=(id,midi)=>played.push(id);
 e.tick(1);e.tick(1.25);
 assert.ok(played.every(id=>id==='voice1'));
 assert.equal(frames.length,0);e.ctx.currentTime=1.25;e.frame();
 assert.equal(frames.length,2);assert.equal(frames[0].section,'Вступление');
 assert.equal(frames[0].state.tracks.bass.volume,0);
});
