import {keys,ids,voiceIds,degreesFor,voiceMidi,drums,meta,preset,blank,seedVoice,randomize,degreeMidi,noteName,audible} from './music.js';
import {Engine} from './audio.js';
import {createGuide,applyRecipeStep} from './guide.js';
import {arrangementAt,makeAutoTarget} from './arrangement.js';
import {encodeMix,decodeMix,renderMixWav} from './export.js';
const $=id=>document.getElementById(id);
const storage='bricktonica-session-v3';
let state=blank(),playing=false,busy=false,playhead=-1,guide=null,auto=null,autoSerial=0;
let incoming=null;
try{incoming=decodeMix(location.hash);if(incoming)state=incoming.state}catch(e){console.warn('Некорректная ссылка на композицию',e)}
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#mix='))location.reload()});
const expanded=new Set();
const waves={sine:'Синус',triangle:'Треугольник',square:'Меандр',sawtooth:'Пила'};
const drumNames={kick:'Бочка',snare:'Малый',hat:'Хэт',clap:'Хлопок',perc:'Перкуссия'};
const fxNames={reverb:'Реверберация',delay:'Эхо',filter:'Фильтр',chorus:'Хорус',distortion:'Искажение'};
const russianNotes={C:'До',D:'Ре',E:'Ми',F:'Фа',G:'Соль',A:'Ля',B:'Си'};
const ruNote=n=>n.replace(/^[A-G]/,k=>russianNotes[k]).replace('#','♯');
const engine=new Engine(()=>state,(i,root,snapshot)=>{playhead=i;if(auto&&snapshot?.token===auto.token){state=snapshot.state;paintAuto(snapshot)}paintHead()},absolute=>auto?{...arrangementAt(auto.target,absolute),token:auto.token}:null);
const save=()=>{try{localStorage.setItem(storage,JSON.stringify(state))}catch{}};
const change=()=>{endAuto();state.preset='custom';engine.update();save();paintPresets();paintDiscs();guide?.refresh()};
function range(id,key,label,value){return '<label>'+label+'<input type="range" data-track="'+id+'" data-param="'+key+'" min="0" max="100" value="'+value+'"><output>'+value+'%</output></label>'}
function choice(id,key,label,value,options){return '<label>'+label+'<select data-track="'+id+'" data-param="'+key+'">'+options.map(([v,l])=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+l+'</option>').join('')+'</select><output>&nbsp;</output></label>'}
const stepButton=(id,i,on,drum)=>'<button class="step '+(on?'active':'')+'" data-track="'+id+'" data-step="'+i+'" data-drum="'+drum+'" aria-label="'+drumNames[drum]+', шаг '+(i+1)+'" aria-pressed="'+on+'">'+String(i+1).padStart(2,'0')+'</button>';
const rowLabel=(id,d)=>voiceIds.includes(id)?String(d+1):id==='chords'?({0:'Осн.',2:'Обр. 1',4:'Обр. 2'}[d]):({0:'Осн.',2:'Терция',4:'Квинта'}[d]);
function waveformPath(wave){
 const values={sine:x=>Math.sin(x*2*Math.PI),triangle:x=>1-4*Math.abs(x-.5),square:x=>x<.5?1:-1,sawtooth:x=>2*x-1};
 const fn=values[wave]||values.sine;
 return Array.from({length:161},(_,i)=>(i?'L':'M')+(i*1.5).toFixed(1)+' '+(28-19*fn((i%80)/80)).toFixed(1)).join(' ');
}
function voiceControls(id,t){
 return '<div class="wave-editor"><div class="wave-label">ФОРМА ВОЛНЫ <strong data-wave-name="'+id+'">'+waves[t.wave]+'</strong></div><svg viewBox="0 0 240 56" preserveAspectRatio="none" role="img" aria-label="Форма звуковой волны"><path d="M0 28H240" class="wave-axis"/><path data-wave-path="'+id+'" d="'+waveformPath(t.wave)+'" class="wave-line"/></svg><div class="wave-buttons">'+Object.keys(waves).map(w=>'<button data-track="'+id+'" data-wave="'+w+'" class="'+(w===t.wave?'active':'')+'" aria-pressed="'+(w===t.wave)+'" title="'+waves[w]+'">'+({sine:'СИН',triangle:'ТРЕ',square:'МЕА',sawtooth:'ПИЛ'}[w])+'</button>').join('')+'</div></div>';
}
function disc(id,n){
 return '<button class="disc-button" data-disc="'+id+'" aria-label="Запустить '+meta[id][0].toLowerCase()+'" aria-pressed="false"><span class="disc-rotor"><span class="disc-groove groove-one"></span><span class="disc-groove groove-two"></span><span class="disc-groove groove-three"></span><span class="disc-mark"></span><span class="disc-center">'+n+'</span></span></button>';
}
const gridHeader=()=>'<div class="note-row note-header"><span></span><div class="steps">'+Array.from({length:8},(_,i)=>'<span class="step-index">'+String(i+1).padStart(2,'0')+'</span>').join('')+'</div></div>';
function noteGrid(id,t){
 return gridHeader()+degreesFor(id).slice().reverse().map(d=>'<div class="note-row"><span class="note-label"><small>'+rowLabel(id,d)+'</small><strong data-note-label="'+id+'" data-degree="'+d+'"></strong></span><div class="steps">'+t.steps.map((v,i)=>'<button class="step note-cell '+(v.on&&v.degree===d?'active':'')+'" data-track="'+id+'" data-step="'+i+'" data-degree="'+d+'" aria-label="'+meta[id][0]+', '+rowLabel(id,d)+', шаг '+(i+1)+'" aria-pressed="'+(v.on&&v.degree===d)+'"></button>').join('')+'</div></div>').join('');
}
function render(){
 $('key').innerHTML=keys.map(k=>'<option value="'+k+'">'+ruNote(k)+'</option>').join('');
 $('key').value=state.key;$('mode').value=state.mode;$('bpm').value=state.bpm;$('master').value=state.master;$('masterValue').value=state.master+'%';
 $('tracks').innerHTML=ids.map((id,n)=>{
 const t=state.tracks[id],voice=voiceIds.includes(id),open=expanded.has(id);
 const seq=id==='drums'?gridHeader()+drums.map(k=>'<div class="drum-row"><span class="drum-label">'+drumNames[k]+'</span><div class="steps">'+t.kit[k].map((v,i)=>stepButton(id,i,v,k)).join('')+'</div></div>').join(''):noteGrid(id,t);
 let ctr=range(id,'volume','ГРОМКОСТЬ',t.volume);
 if(voice)ctr=voiceControls(id,t)+ctr+choice(id,'octave','ОКТАВА',String(t.octave),['2','3','4','5','6'].map(o=>[o,o]))+range(id,'filter','ФИЛЬТР',t.filter)+range(id,'attack','АТАКА',t.attack)+range(id,'decay','СПАД',t.decay)+range(id,'sustain','УДЕРЖАНИЕ',t.sustain)+range(id,'release','ЗАТУХАНИЕ',t.release)+range(id,'lfoRate','СКОРОСТЬ ВИБРАТО',t.lfoRate)+range(id,'lfoDepth','ГЛУБИНА ВИБРАТО',t.lfoDepth);
 if(id==='bass')ctr+=range(id,'filter','ФИЛЬТР',t.filter)+range(id,'length','ДЛИНА',t.length);
 if(id==='lead')ctr+=range(id,'attack','АТАКА',t.attack)+range(id,'release','ЗАТУХАНИЕ',t.release);
 if(id==='chords')ctr+=range(id,'filter','ФИЛЬТР',t.filter)+range(id,'attack','АТАКА',t.attack);
 if(id==='arp')ctr+=choice(id,'direction','НАПРАВЛЕНИЕ',t.direction,[['up','Вверх'],['down','Вниз'],['bounce','Туда-обратно']])+choice(id,'speed','СКОРОСТЬ',t.speed,[['1','1 ×'],['2','2 ×'],['3','3 ×'],['4','4 ×']]);
 if(id==='texture')ctr+=range(id,'tone','ТЕМБР',t.tone)+range(id,'release','ЗАТУХАНИЕ',t.release);
 return '<article class="track '+(voice?'voice-track ':'')+(open?'settings-open':'')+'" data-id="'+id+'"><div class="identity"><div class="track-title"><h3>'+meta[id][0]+'</h3></div>'+(voice?disc(id,String(n+1).padStart(2,'0')):'')+'<div class="track-actions"><button data-track="'+id+'" data-action="mute" aria-pressed="'+t.mute+'" class="'+(t.mute?'muted':'')+'">ТИХО</button><button data-track="'+id+'" data-action="solo" aria-pressed="'+t.solo+'" class="'+(t.solo?'active':'')+'">СОЛО</button></div><button class="settings-toggle" data-settings="'+id+'" aria-expanded="'+open+'">'+(open?'СВЕРНУТЬ':'НАСТРОЙКИ')+'</button></div><div class="sequence">'+seq+'</div><div class="controls" '+(open?'':'hidden')+'>'+ctr+'</div></article>';
 }).join('');
 $('effects').innerHTML=Object.entries(state.effects).map(([id,v])=>'<article class="effect"><h3>'+fxNames[id]+'</h3><button data-fx="'+id+'" aria-pressed="'+v.on+'" class="'+(v.on?'active':'')+'">'+(v.on?'ВКЛ':'ВЫКЛ')+'</button><label '+(v.on?'':'hidden')+'>ИНТЕНСИВНОСТЬ<input type="range" data-fx-amount="'+id+'" min="0" max="100" value="'+v.amount+'"><output>'+v.amount+'%</output></label></article>').join('');
 refreshNotes();paintPresets();paintHead();paintDiscs();guide?.refresh();
}
function refreshNotes(){
 // Only called on explicit edits (key, scale, octave or scene), never on a playback tick.
 $('currentChord').textContent=state.progression.map(d=>ruNote(noteName(degreeMidi(state.key,state.mode,d,4)).replace(/\d+$/,''))).join(' · ');
 document.querySelectorAll('[data-note-label]').forEach(el=>{
 const id=el.dataset.noteLabel,d=Number(el.dataset.degree),voice=voiceIds.includes(id);
 const label=voice?ruNote(noteName(voiceMidi(state,id,d))):rowLabel(id,d);
 el.textContent=label;
 el.previousElementSibling.textContent=voice?String(d+1):'';
 document.querySelectorAll('[data-track="'+id+'"][data-degree="'+d+'"]').forEach(b=>b.setAttribute('aria-label',meta[id][0]+', '+label+', шаг '+(Number(b.dataset.step)+1)));
 });
}
function paintHead(){document.querySelectorAll('[data-step]').forEach(el=>el.classList.toggle('playhead',playing&&Number(el.dataset.step)===playhead));$('clock').textContent=(playhead<0?'00':String(playhead+1).padStart(2,'0'))+' / 08'}
function paintPresets(){document.querySelectorAll('[data-preset]').forEach(el=>el.classList.toggle('active',el.dataset.preset===state.preset))}
function paintDiscs(){
 for(const id of voiceIds){const b=document.querySelector('[data-disc="'+id+'"]');if(!b)continue;
 const hasNotes=state.tracks[id].steps.some(x=>x.on),spinning=playing&&hasNotes&&audible(state,id);
 b.classList.toggle('spinning',spinning);b.setAttribute('aria-pressed',String(spinning));
 b.setAttribute('aria-label',(spinning?'Приглушить ':'Запустить ')+meta[id][0].toLowerCase());
 }
}
function showSettings(id,open=true){
 if(open)expanded.add(id);else expanded.delete(id);
 const track=document.querySelector('[data-id="'+id+'"]'),toggle=track.querySelector('[data-settings]');
 track.classList.toggle('settings-open',open);track.querySelector('.controls').hidden=!open;
 toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'СВЕРНУТЬ':'НАСТРОЙКИ';
 guide?.refresh();
}
function transport(label){$('status').textContent=label;$('status').classList.toggle('sr-only',!label.startsWith('ОШИБКА'));$('play').classList.toggle('active',playing);$('play').setAttribute('aria-pressed',String(playing));$('pause').classList.toggle('active',!playing&&playhead>=0);paintDiscs();paintHead()}
async function play(){if(busy||playing)return;busy=true;$('status').textContent='ЗАПУСК ЗВУКА…';try{await engine.play();playing=true;transport('ВОСПРОИЗВЕДЕНИЕ')}catch(e){console.error(e);transport('ОШИБКА ЗВУКА · ПОВТОРИТЕ ПУСК')}finally{busy=false}}
function pause(){if(busy)return;engine.halt(false);playing=false;transport('ПАУЗА')}
function stop(){if(busy)return;endAuto();engine.halt(true);playing=false;playhead=-1;transport('ОСТАНОВЛЕНО')}
function hasSound(id){const t=state.tracks[id];return audible(state,id)&&(id==='drums'?drums.some(k=>t.kit[k].some(Boolean)):t.steps.some(x=>x.on))}
function syncVoice(id){
 const t=state.tracks[id],track=document.querySelector('[data-id="'+id+'"]');
 track.querySelectorAll('[data-step]').forEach(el=>{const step=t.steps[Number(el.dataset.step)],on=step.on&&step.degree===Number(el.dataset.degree);el.classList.toggle('active',on);el.setAttribute('aria-pressed',String(on))});
 for(const action of ['mute','solo']){const el=track.querySelector('[data-action="'+action+'"]');el.classList.toggle(action==='mute'?'muted':'active',t[action]);el.setAttribute('aria-pressed',String(t[action]))}
}
async function toggleDisc(id){
 if(busy)return;endAuto();
 const t=state.tracks[id];
 if(playing&&hasSound(id)){t.mute=true;syncVoice(id);change();if(!ids.some(hasSound))pause();return}
 seedVoice(state,id);t.mute=false;
 if(ids.some(k=>state.tracks[k].solo))t.solo=true;
 showSettings(id);syncVoice(id);change();await play();
}
function endAuto(){
 if(!auto)return;
 const target=auto.target;auto=null;$('auto-panel').hidden=true;
 // Empty layers remain editable and audible when the player adds new cells.
 for(const id of ids){const t=state.tracks[id],empty=id==='drums'?!drums.some(k=>t.kit[k].some(Boolean)):!t.steps.some(x=>x.on);
 if(empty&&t.volume===0){t.volume=target.tracks[id].volume;const input=document.querySelector('[data-track="'+id+'"][data-param="volume"]');if(input){input.value=t.volume;input.nextElementSibling.value=t.volume+'%'}}}
 document.querySelectorAll('.auto-focus').forEach(el=>el.classList.remove('auto-focus'));
 engine.update();save();
}
function paintAuto(snapshot){
 if(!auto)return;
 $('auto-section').textContent=snapshot.section;
 $('auto-progress').style.width=(snapshot.progress*100)+'%';
 $('auto-progress').parentElement.setAttribute('aria-valuenow',String(Math.round(snapshot.progress*100)));
 for(const b of document.querySelectorAll('[data-step]')){
 const t=state.tracks[b.dataset.track],i=Number(b.dataset.step);
 const on=b.dataset.drum?t.kit[b.dataset.drum][i]:t.steps[i].on&&t.steps[i].degree===Number(b.dataset.degree);
 b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));
 }
 for(const input of document.querySelectorAll('[data-param="volume"]')){
 const v=state.tracks[input.dataset.track].volume;input.value=Math.round(v);input.nextElementSibling.value=Math.round(v)+'%';
 }
 for(const b of document.querySelectorAll('[data-fx]')){
 const v=state.effects[b.dataset.fx],slider=document.querySelector('[data-fx-amount="'+b.dataset.fx+'"]');
 b.classList.toggle('active',v.on);b.setAttribute('aria-pressed',String(v.on));b.textContent=v.on?'ВКЛ':'ВЫКЛ';
 slider.closest('label').hidden=!v.on;slider.value=v.amount;slider.nextElementSibling.value=v.amount+'%';
 }
 paintDiscs();
 const marker=snapshot.cycle+':'+snapshot.bar;
 if(auto.lastBar!==marker){
 auto.lastBar=marker;
 document.querySelectorAll('.auto-focus').forEach(el=>el.classList.remove('auto-focus'));
 if(snapshot.focus){const el=document.querySelector('[data-id="'+snapshot.focus+'"]');el?.classList.add('auto-focus');
 if(snapshot.cycle===0&&snapshot.bar<8)el?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
 }
}
async function startAuto(id){
 if(busy)return;
 stop();const target=makeAutoTarget(id);
 state=blank();Object.assign(state,{bpm:target.bpm,key:target.key,mode:target.mode,progression:[...target.progression],master:target.master});
 // Keep the chosen recipe's actual timbres while starting with empty grids.
 for(const track of ids){const empty=state.tracks[track];state.tracks[track]={...target.tracks[track],steps:empty.steps,kit:empty.kit,volume:0}}
 expanded.clear();auto={target,token:++autoSerial,lastBar:null};render();
 $('auto-name').textContent='Автосборка · '+({morning:'Утро',day:'День',evening:'Вечер'}[id]);
 $('auto-section').textContent='Вступление';$('auto-progress').style.width='0%';$('auto-progress').parentElement.setAttribute('aria-valuenow','0');$('auto-panel').hidden=false;
 await play();if(!playing)endAuto();
}
const exportDialog=$('export-dialog');let exportMode='download',exportSnapshot=null,exportAutomatic=false,exportBusy=false;
function openExport(mode){
 if(exportBusy)return;exportMode=mode;exportAutomatic=!!auto;exportSnapshot=structuredClone(auto?.target||state);
 const sharing=mode==='share';$('export-title').textContent=sharing?'Поделиться мелодией':'Скачать мелодию';
 $('export-description').textContent=sharing?'По ссылке откроются все ноты, тембры, эффекты и настройки твоей сборки.':exportAutomatic?'Полная автосборка от вступления до завершения.':'Сохрани текущую сборку в аудиофайл с эффектами.';
 $('export-length').hidden=sharing||exportAutomatic;$('share-link').hidden=!sharing;$('export-message').textContent='';$('export-confirm').textContent=sharing?'Копировать ссылку':'Скачать WAV';
 if(sharing){const url=new URL(location.protocol==='file:'?'https://zdarzuzz.github.io/BRICKTONIKA/':location.href);url.hash='mix='+encodeMix(exportSnapshot,exportAutomatic);$('share-link').value=url.href;if(location.protocol==='file:')$('export-message').textContent='Ссылка заработает после публикации этой версии сайта.'}
 exportDialog.showModal();
}
$('download').onclick=()=>openExport('download');$('share').onclick=()=>openExport('share');$('export-close').onclick=()=>{if(!exportBusy)exportDialog.close()};
exportDialog.addEventListener('cancel',e=>{if(exportBusy)e.preventDefault()});
$('export-confirm').onclick=async()=>{
 if(exportBusy)return;
 if(exportMode==='share'){const input=$('share-link');try{await navigator.clipboard.writeText(input.value);$('export-message').textContent='Ссылка скопирована.'}catch{input.focus();input.select();$('export-message').textContent='Скопируй выделенную ссылку.'}return}
 if(!exportAutomatic&&!ids.some(id=>audible(exportSnapshot,id)&&exportSnapshot.tracks[id].volume>0&&(id==='drums'?drums.some(k=>exportSnapshot.tracks[id].kit[k].some(Boolean)):exportSnapshot.tracks[id].steps.some(x=>x.on)))){$('export-message').textContent='Добавь хотя бы одну звучащую партию.';return}
 exportBusy=true;$('export-confirm').disabled=true;$('export-close').disabled=true;$('export-message').textContent='Подготовка аудиофайла…';
 try{const blob=await renderMixWav(exportSnapshot,Number($('export-bars').value),exportAutomatic);const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='BRICKTONICA-'+(exportAutomatic?'autobuild':exportSnapshot.preset)+'.wav';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);$('export-message').textContent='Аудиофайл готов.'}catch(e){console.error(e);$('export-message').textContent='Не удалось сохранить звук: '+e.message}finally{exportBusy=false;$('export-confirm').disabled=false;$('export-close').disabled=false}
};
$('auto-manual').onclick=()=>endAuto();
$('play').addEventListener('click',play);$('pause').addEventListener('click',pause);$('stop').addEventListener('click',stop);
function adjustTempo(delta){state.bpm=Math.min(160,Math.max(60,state.bpm+delta));$('bpm').value=state.bpm;change()}
$('bpmDown').onclick=()=>adjustTempo(-1);$('bpmUp').onclick=()=>adjustTempo(1);
for(const id of ['key','mode','bpm','master'])$(id).addEventListener(id==='master'?'input':'change',e=>{const v=e.target.value;if(id==='bpm'){state.bpm=Math.max(60,Math.min(160,Number(v)||108));e.target.value=state.bpm}else if(id==='master'){state.master=Number(v);$('masterValue').value=v+'%'}else{state[id]=v;refreshNotes()}change()});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.disc){toggleDisc(d.disc);return}
 if(d.settings){showSettings(d.settings,!expanded.has(d.settings));return}
 if(d.preset){if(busy)return;const was=playing;stop();state=preset(d.preset);for(const id of ids)expanded.add(id);engine.update();save();render();if(was)play();return}
 if(d.wave||d.step!==undefined||d.action||d.fx)endAuto();
 if(d.wave){const t=state.tracks[d.track];t.wave=d.wave;document.querySelectorAll('[data-track="'+d.track+'"][data-wave]').forEach(el=>{const active=el.dataset.wave===t.wave;el.classList.toggle('active',active);el.setAttribute('aria-pressed',active)});document.querySelector('[data-wave-path="'+d.track+'"]').setAttribute('d',waveformPath(t.wave));document.querySelector('[data-wave-name="'+d.track+'"]').textContent=waves[t.wave];change()}
 if(d.step!==undefined){const t=state.tracks[d.track],i=Number(d.step);if(d.drum){const v=t.kit[d.drum][i]=!t.kit[d.drum][i];b.classList.toggle('active',v);b.setAttribute('aria-pressed',v)}else{const step=t.steps[i],degree=Number(d.degree);step.on=!(step.on&&step.degree===degree);step.degree=degree;document.querySelectorAll('[data-track="'+d.track+'"][data-step="'+i+'"]').forEach(el=>{const active=step.on&&Number(el.dataset.degree)===degree;el.classList.toggle('active',active);el.setAttribute('aria-pressed',active)})}showSettings(d.track);change()}
 if(d.action){const t=state.tracks[d.track],v=t[d.action]=!t[d.action];b.classList.toggle(d.action==='mute'?'muted':'active',v);b.setAttribute('aria-pressed',v);change()}
 if(d.fx){const f=state.effects[d.fx];f.on=!f.on;const slider=document.querySelector('[data-fx-amount="'+d.fx+'"]');slider.closest('label').hidden=!f.on;if(f.on&&f.amount===0){f.amount=25;slider.value=25;slider.nextElementSibling.value='25%'}b.textContent=f.on?'ВКЛ':'ВЫКЛ';b.classList.toggle('active',f.on);b.setAttribute('aria-pressed',f.on);change()}
});
document.addEventListener('input',e=>{const d=e.target.dataset;if(d.param&&e.target.type==='range'){const v=Number(e.target.value);endAuto();state.tracks[d.track][d.param]=v;e.target.value=v;e.target.nextElementSibling.value=v+'%';change()}if(d.fxAmount){const v=Number(e.target.value);endAuto();state.effects[d.fxAmount].amount=v;e.target.nextElementSibling.value=v+'%';change()}});
document.addEventListener('change',e=>{const d=e.target.dataset;if(d.param&&e.target.tagName==='SELECT'){state.tracks[d.track][d.param]=e.target.value;refreshNotes();change()}});
$('random').onclick=()=>{endAuto();randomize(state);for(const id of ids)expanded.add(id);change();render()};
$('clear').onclick=()=>{if(busy)return;stop();state=blank();expanded.clear();change();render()};
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!['INPUT','SELECT','BUTTON'].includes(e.target.tagName)){e.preventDefault();playing?pause():play()}if(e.code==='KeyM'&&!['INPUT','SELECT'].includes(e.target.tagName))stop()});
function frame(){const peak=engine.frame();$('meter').style.width=Math.min(100,peak*100)+'%';$('db').value=peak>.0001?(20*Math.log10(peak)).toFixed(1)+' дБ':'−∞ дБ';requestAnimationFrame(frame)}
render();
guide=createGuide({
 state:()=>state,
 reset(id){if(busy)return false;stop();state=blank();state.progression=[...preset(id).progression];expanded.clear();change();render();return true},
 apply(target,step){applyRecipeStep(state,target,step);if(step.kind==='track')expanded.add(step.track);change();render()},
 play,auto:startAuto
});
if(incoming?.automatic){auto={target:incoming.state,token:++autoSerial,lastBar:null};state=arrangementAt(auto.target,0).state;render();$('auto-panel').hidden=false;$('auto-name').textContent='Автосборка';$('auto-section').textContent='Вступление'}
guide.startOnEntry();frame();
