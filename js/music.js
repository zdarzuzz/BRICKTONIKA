export const keys=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
export const scales={major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10],dorian:[0,2,3,5,7,9,10]};
export const voiceIds=['voice1','voice2'];
export const ids=[...voiceIds,'bass','lead','chords','arp','drums','texture'];
export const drums=['kick','snare','hat','clap','perc'];
export const meta={voice1:['ГОЛОС 01','Синтезатор А'],voice2:['ГОЛОС 02','Синтезатор Б'],bass:['БАС','Мягкий электронный бас'],lead:['МЕЛОДИЯ','Калимба'],chords:['АККОРДЫ','Тёплый синтезатор'],arp:['АРПЕДЖИО','Цифровой пульс'],drums:['УДАРНЫЕ','Электронный ритм'],texture:['ТЕКСТУРА','Воздушные колокольчики']};
export const degreesFor=id=>voiceIds.includes(id)?[0,1,2,3,4,5,6,7]:[0,2,4];
export const octaveFor=(id,t)=>voiceIds.includes(id)?Number(t.octave):id==='bass'?2:id==='lead'?4:id==='chords'?3:5;
export const degreeMidi=(key,mode,degree,octave=4)=>12*(octave+1)+keys.indexOf(key)+scales[mode][((degree%7)+7)%7]+12*Math.floor(degree/7);
// Voice rows are absolute scale pitches, independent of the current chord.
export const voiceMidi=(s,id,degree)=>degreeMidi(s.key,s.mode,degree,octaveFor(id,s.tracks[id]));
export const freq=midi=>440*2**((midi-69)/12);
export const noteName=midi=>keys[midi%12]+(Math.floor(midi/12)-1);
export const chord=(root)=>[root,root+2,root+4];
const sequence=(values)=>Array.from({length:8},(_,i)=>({on:values[i]!=null,degree:values[i]??0}));
const rhythm=(indices)=>Array.from({length:8},(_,i)=>indices.includes(i));
export function preset(name='morning'){
 const defs={
 morning:{bpm:92,key:'C',mode:'major',progression:[0,4,5,3],bass:[0,null,null,2,0,null,2,null],lead:[2,null,4,2,null,4,2,null],chords:[0,null,null,null,0,null,null,null],arp:[0,2,4,null,2,4,null,2],texture:[null,null,null,4,null,null,null,2],kit:[[0,4],[4],[2,6],[],[7]],fx:[22,16,90,14,0]},
 day:{bpm:122,key:'D',mode:'major',progression:[0,3,5,4],bass:[0,null,0,2,0,2,null,4],lead:[2,4,null,2,4,null,2,4],chords:[0,null,0,null,0,null,0,null],arp:[0,2,4,2,0,2,4,2],texture:[null,4,null,null,null,2,null,null],kit:[[0,2,4,6],[4],[1,3,5,7],[4],[3,7]],fx:[12,12,100,9,6]},
 evening:{bpm:76,key:'A',mode:'minor',progression:[0,5,2,6],bass:[0,null,null,null,0,null,2,null],lead:[null,2,null,4,null,2,null,null],chords:[0,null,null,null,0,null,null,null],arp:[0,null,2,null,4,null,2,null],texture:[4,null,null,2,null,null,4,null],kit:[[0,4],[4],[2,6],[],[7]],fx:[42,26,66,24,0]}
 };
 const d=defs[name]||defs.morning;
 const s={version:2,preset:name,bpm:d.bpm,key:d.key,mode:d.mode,master:70,progression:d.progression,tracks:{},effects:{}};
 for(const id of ids)s.tracks[id]={mute:false,solo:false,volume:{voice1:38,voice2:32,bass:72,lead:58,chords:48,arp:43,drums:68,texture:38}[id],filter:68,length:65,attack:12,decay:28,sustain:45,release:40,wave:id==='voice2'?'triangle':'sine',octave:id==='voice2'?'5':'4',lfoRate:24,lfoDepth:0,direction:'up',speed:'2',tone:45,steps:sequence(d[id]||[]),kit:Object.fromEntries(drums.map((k,i)=>[k,rhythm(d.kit[i])]))};
 // Sparse voices leave space for the existing six instruments.
 s.tracks.voice1.steps=sequence(name==='day'?[null,0,null,4,null,2,null,4]:[null,0,null,null,4,null,null,null]);
 s.tracks.voice2.steps=sequence(name==='evening'?[null,null,2,null,null,null,4,null]:[null,null,null,null,null,null,null,2]);
 s.tracks.voice2.attack=30;s.tracks.voice2.release=55;
 if(name==='evening'){s.tracks.chords.attack=45;s.tracks.texture.release=75;s.tracks.lead.release=55}
 ['reverb','delay','filter','chorus','distortion'].forEach((id,i)=>s.effects[id]={on:d.fx[i]>0,amount:d.fx[i]});
 return s;
}
export function rootFor(s,absoluteStep){return s.progression[Math.floor(absoluteStep/8)%s.progression.length]}
export function blank(){
 const s=preset();s.preset='custom';s.bpm=108;s.key='C';s.mode='major';
 for(const id of ids){s.tracks[id].steps=sequence([]);for(const k of drums)s.tracks[id].kit[k].fill(false)}
 for(const fx of Object.values(s.effects)){fx.on=false;fx.amount=0}
 return s;
}
export function seedVoice(s,id){
 if(!voiceIds.includes(id)||s.tracks[id].steps.some(x=>x.on))return false;
 s.tracks[id].steps=sequence(id==='voice1'?[0,null,2,null,4,null,2,null]:[null,4,null,7,null,4,null,2]);
 return true;
}
export function randomize(s,rng=Math.random){
 for(const id of ids){
 const t=s.tracks[id];
 if(id==='drums'){t.kit.kick=rhythm([0,4]);t.kit.snare=rhythm([4]);t.kit.hat=rhythm([2,6]);t.kit.clap=rhythm(rng()>.5?[4]:[]);t.kit.perc=rhythm([Math.floor(rng()*4)+4]);continue}
 const degrees=degreesFor(id);
 t.steps=Array.from({length:8},(_,i)=>({on:id==='chords'?[0,4].includes(i):id==='bass'?i===0||i===4||rng()<.22:rng()<(id==='arp'?.7:voiceIds.includes(id)?.25:.42),degree:degrees[Math.floor(rng()*degrees.length)]}));
 if(id==='bass'||id==='chords')t.steps[0].degree=0;
 }
 s.preset='custom';
}
export function audible(s,id){return !s.tracks[id].mute&&(!ids.some(x=>s.tracks[x].solo)||s.tracks[id].solo)}
