import {blank,ids,keys,scales,degreesFor,drums} from './music.js';
import {Engine} from './audio.js';
import {arrangementAt,autoLength} from './arrangement.js';

const mixFields=['mute','solo','volume','filter','length','attack','decay','sustain','release','wave','octave','lfoRate','lfoDepth','direction','speed','tone'];
const mixFx=['reverb','delay','filter','chorus','distortion'];
const mixNumber=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const mixAssert=v=>{if(!v)throw new Error('Некорректные настройки композиции')};
export function encodeMix(state,automatic=false){
 const data=[1,automatic,state.preset,state.bpm,state.key,state.mode,state.master,state.progression,ids.map(id=>{
  const t=state.tracks[id];return [...mixFields.map(k=>t[k]),t.steps.map(x=>[x.on?1:0,x.degree]),drums.map(k=>t.kit[k].reduce((n,on,i)=>n+(on?2**i:0),0))];
 }),mixFx.map(k=>[state.effects[k].on,state.effects[k].amount])];
 return btoa(JSON.stringify(data)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
export function decodeMix(hash){
 if(!hash.startsWith('#mix='))return null;
 const code=hash.slice(5);mixAssert(code.length<12000&&/^[\w-]+$/.test(code));
 const data=JSON.parse(atob(code.replace(/-/g,'+').replace(/_/g,'/')));
 mixAssert(Array.isArray(data)&&data.length===10&&data[0]===1);
 const [,automatic,name,bpm,key,mode,master,progression,tracks,fx]=data;
 mixAssert(typeof automatic==='boolean'&&['custom','morning','day','evening'].includes(name)&&mixNumber(bpm,60,160)&&keys.includes(key)&&Object.hasOwn(scales,mode)&&mixNumber(master,0,100)&&Array.isArray(progression)&&progression.length===4&&progression.every(n=>Number.isInteger(n)&&n>=0&&n<7));
 mixAssert(Array.isArray(tracks)&&tracks.length===ids.length&&Array.isArray(fx)&&fx.length===mixFx.length);
 const s=blank();Object.assign(s,{preset:name,bpm,key,mode,master,progression});
 ids.forEach((id,i)=>{
  const row=tracks[i],t=s.tracks[id];mixAssert(Array.isArray(row)&&row.length===mixFields.length+2);
  mixFields.forEach((k,j)=>{const v=row[j];const valid=k==='mute'||k==='solo'?typeof v==='boolean':k==='wave'?['sine','triangle','square','sawtooth'].includes(v):k==='octave'?['2','3','4','5','6'].includes(String(v)):k==='direction'?['up','down','bounce'].includes(v):k==='speed'?['1','2','3','4'].includes(String(v)):mixNumber(v,0,100);mixAssert(valid);t[k]=v});
  const steps=row[mixFields.length],kit=row[mixFields.length+1];mixAssert(Array.isArray(steps)&&steps.length===8&&Array.isArray(kit)&&kit.length===5);
  t.steps=steps.map(x=>{mixAssert(Array.isArray(x)&&x.length===2&&[0,1].includes(x[0])&&degreesFor(id).includes(x[1]));return {on:!!x[0],degree:x[1]}});
  drums.forEach((k,j)=>{mixAssert(Number.isInteger(kit[j])&&mixNumber(kit[j],0,255));t.kit[k]=Array.from({length:8},(_,n)=>!!(kit[j]&(1<<n)))});
 });
 mixFx.forEach((k,i)=>{const x=fx[i];mixAssert(Array.isArray(x)&&x.length===2&&typeof x[0]==='boolean'&&mixNumber(x[1],0,100));s.effects[k]={on:x[0],amount:x[1]}});
 return {state:s,automatic};
}
export function encodeWav(buffer){
 const count=buffer.numberOfChannels,size=buffer.length*count*2,bytes=new ArrayBuffer(44+size),v=new DataView(bytes);
 const str=(offset,s)=>{for(let i=0;i<s.length;i++)v.setUint8(offset+i,s.charCodeAt(i))};
 str(0,'RIFF');v.setUint32(4,36+size,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,count,true);v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*count*2,true);v.setUint16(32,count*2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,size,true);
 const channels=Array.from({length:count},(_,i)=>buffer.getChannelData(i));let offset=44;
 for(let i=0;i<buffer.length;i++)for(const channel of channels){const x=Math.max(-1,Math.min(1,channel[i]||0));v.setInt16(offset,Math.round(x*(x<0?32768:32767)),true);offset+=2}
 return bytes;
}
export async function renderMixWav(state,bars=8,automatic=false){
 const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;if(!Offline)throw new Error('Браузер не поддерживает экспорт звука');
 const steps=automatic?autoLength:bars*8,beat=30/state.bpm,rate=44100,start=.15;
 const ctx=new Offline(2,Math.ceil((start+steps*beat+3)*rate),rate);
 const engine=new Engine(()=>state,()=>{},automatic?step=>arrangementAt(state,step):null);engine.ctx=ctx;engine.buildGraph();engine.running=true;
 for(let i=0;i<steps;i++)engine.tick(start+i*beat);
 engine.running=false;const rendered=await ctx.startRendering();return new Blob([encodeWav(rendered)],{type:'audio/wav'});
}
