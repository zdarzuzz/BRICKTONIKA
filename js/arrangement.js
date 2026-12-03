import {ids,drums,preset} from './music.js';

// One bar = eight eighth-note steps. Sixteen bars form a repeating musical story.
const buildOrder=['voice1','voice2','bass','drums','chords','lead','arp','texture'];
const mix=(tracks,level=1)=>Object.fromEntries(tracks.map(id=>[id,level]));
const buildMix=(n)=>mix(buildOrder.slice(0,n));
export const autoBars=[
 {section:'Вступление',mix:buildMix(1),focus:'voice1',fx:.45},
 {section:'Вступление',mix:buildMix(2),focus:'voice2',fx:.5},
 {section:'Развитие',mix:buildMix(3),focus:'bass',fx:.55},
 {section:'Развитие',mix:buildMix(4),focus:'drums',fx:.6},
 {section:'Развитие',mix:buildMix(5),focus:'chords',fx:.65},
 {section:'Развитие',mix:buildMix(6),focus:'lead',fx:.75},
 {section:'Кульминация',mix:buildMix(7),focus:'arp',fx:.85},
 {section:'Кульминация',mix:buildMix(8),focus:'texture',fx:1},
 {section:'Кульминация',mix:mix(ids),fx:1},
 {section:'Кульминация',mix:mix(ids),fx:1.15,variation:true},
 {section:'Бридж',mix:{voice2:.85,chords:.8,arp:.65,texture:.9},fx:1.25,variation:true,focus:'chords'},
 {section:'Бридж',mix:{voice1:.55,voice2:.8,chords:.6,texture:1},fx:1.2,variation:true},
 {section:'Возвращение',mix:{voice1:1,voice2:1,bass:.85,drums:.8,lead:.8,chords:.9},fx:.9,focus:'drums'},
 {section:'Завершение',mix:{voice1:.85,voice2:.7,bass:.4,texture:.65},fx:.75},
 {section:'Завершение',mix:{voice1:.65,texture:.35},fx:.6},
 {section:'Завершение',mix:{voice1:.4},fx:.45}
];
export const autoLength=autoBars.length*8;
export const easeMix=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)};
const blend=(a,b,f)=>a+(b-a)*f;
const rotate=(values,shift)=>values.map((_,i)=>values[(i+shift)%values.length]);
export function makeAutoTarget(id){return preset(id)}
export function arrangementAt(target,absolute){
 const local=absolute%autoLength,barIndex=Math.floor(local/8),step=local%8;
 const bar=autoBars[barIndex],prev=absolute<8?{mix:{},fx:0}:autoBars[(barIndex+autoBars.length-1)%autoBars.length];
 const easing=easeMix((step+1)/8),state={...target,preset:'custom',tracks:{},effects:{}};
 for(const id of ids){
  const t=target.tracks[id],from=prev.mix[id]||0,to=bar.mix[id]||0,weight=blend(from,to,easing);
  const enabled=weight>0.0001;
  let steps=t.steps.map(v=>({...v,on:enabled&&v.on})),kit=Object.fromEntries(drums.map(k=>[k,t.kit[k].map(v=>enabled&&v)]));
  if(bar.variation&&enabled){
   if(['voice1','voice2','lead','arp'].includes(id))steps=rotate(steps,2);
   if(id==='drums')kit={...kit,hat:rotate(kit.hat,1),perc:rotate(kit.perc,2)};
  }
  state.tracks[id]={...t,mute:false,solo:false,volume:Math.round(t.volume*weight*10)/10,steps,kit};
 }
 const fxAmount=blend(prev.fx,bar.fx,easing);
 for(const [id,v] of Object.entries(target.effects))state.effects[id]={on:v.on,amount:Math.min(100,Math.round(v.amount*fxAmount))};
 return {state,section:bar.section,bar:barIndex,step,progress:(local+1)/autoLength,focus:bar.focus||null,cycle:Math.floor(absolute/autoLength)};
}
