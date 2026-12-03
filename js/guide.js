import {preset,drums,meta,voiceIds,voiceMidi,noteName} from './music.js';

export const recipes=[
 {id:'morning',name:'Утро',number:'01',description:'Мягкая светлая мелодия · 92 уд/мин'},
 {id:'day',name:'День',number:'02',description:'Бодрый электронный ритм · 122 уд/мин'},
 {id:'evening',name:'Вечер',number:'03',description:'Атмосферная минорная мелодия · 76 уд/мин'}
];
const tourSteps=[
 {target:'#instructions',title:'Соберите свою музыку',text:'Это BRICKTONICA — музыкальный конструктор. Выберите мелодию, соберите её по шагам или посмотрите автосборку. Можно пропустить инструкцию и экспериментировать.'},
 {target:'[data-disc="voice1"]',title:'01 / Запустите голос',text:'Нажмите на большой диск. Он начнёт вращаться, создаст базовую партию и запустит звук. Повторное нажатие приглушит голос.'},
 {target:'[data-id="voice1"] .sequence',title:'02 / Выберите ноты',text:'Строки — восемь фиксированных нот, столбцы — восемь шагов. Нажмите на ячейку, чтобы поставить ноту. Повторное нажатие удалит её.'},
 {target:'[data-settings="voice1"]',title:'03 / Настройте тембр',text:'Здесь раскрываются форма волны, громкость, октава, атака, затухание и вибрато. Меняйте звук, не меняя выбранные ноты.'},
 {target:'[data-id="voice1"] .track-actions',title:'Управляйте отдельным звуком',text:'«Тихо» отключает голос, сохраняя партию. «Соло» позволяет услышать только выбранные модули.'},
 {target:'[data-disc="voice2"]',title:'04 / Добавьте второй голос',text:'У второго диска независимая мелодия и свой тембр. Оба голоса играют синхронно.'},
 {target:'[data-id="bass"]',title:'05 / Добавьте бас',text:'Бас задаёт основу композиции. Выберите ступени аккорда и шаги, на которых они звучат.'},
 {target:'[data-id="lead"]',title:'06 / Добавьте мелодию',text:'Этот модуль звучит как калимба и дополняет основные голоса.'},
 {target:'[data-id="chords"]',title:'07 / Соберите гармонию',text:'Аккорды дают объём. Основная форма и обращения позволяют менять расположение нот.'},
 {target:'[data-id="arp"]',title:'08 / Арпеджио',text:'Разложите аккорд на быстрые последовательные ноты. В настройках можно менять скорость и направление.'},
 {target:'[data-id="drums"]',title:'09 / Создайте ритм',text:'Каждая строка — отдельный ударный звук. Отмечайте ячейки: бочка, малый барабан, хэт, хлопок и перкуссия.'},
 {target:'[data-id="texture"]',title:'10 / Добавьте текстуру',text:'Воздушные звуки делают композицию более объёмной и разнообразной.'},
 {target:'#effects',title:'11 / Добавьте эффекты',text:'Включите эхо, реверберацию, фильтр, хорус или мягкое искажение. Интенсивность появится после включения эффекта.'},
 {target:'.master',title:'12 / Управляйте всей сборкой',text:'Здесь находятся пуск, пауза, стоп, темп, тональность, лад и общая громкость. Все модули синхронизированы.'},
 {target:'.scene',title:'13 / Соберите готовую композицию',text:'Утро, День и Вечер — готовые композиции. Случайно создаёт новую партию, Очистить возвращает пустой инструмент. Инструкции доступны вверху в любой момент.'},
 {target:'#download',title:'Сохраните мелодию',text:'Скачайте свою композицию в формате WAV. Выберите длительность или сохраните автосборку целиком.'},
 {target:'#share',title:'Поделитесь сборкой',text:'Скопируйте ссылку: другой человек сможет послушать мелодию и изменить любые её настройки.'}
];
const guideTrackOrder=['voice1','voice2','bass','lead','chords','arp','drums','texture'];
const guidePitchNames={C:'До','C#':'До♯',D:'Ре','D#':'Ре♯',E:'Ми',F:'Фа','F#':'Фа♯',G:'Соль','G#':'Соль♯',A:'Ля','A#':'Ля♯',B:'Си'};
const guideModeNames={major:'мажор',minor:'минор',dorian:'дорийский'};
const guideDrumNames={kick:'Бочка',snare:'Малый',hat:'Хэт',clap:'Хлопок',perc:'Перкуссия'};
const guideFxNames={reverb:'Реверберация',delay:'Эхо',filter:'Фильтр',chorus:'Хорус',distortion:'Искажение'};
function recipeTrackText(target,track){
 const t=target.tracks[track];
 if(track==='drums')return 'Включите отмеченные ячейки.\n'+drums.map(k=>guideDrumNames[k]+': '+(t.kit[k].map((v,i)=>v?i+1:null).filter(Boolean).join(', ')||'нет')).join(' · ');
 const labels=track==='chords'?{0:'осн.',2:'обр. 1',4:'обр. 2'}:{0:'осн.',2:'терция',4:'квинта'};
 const entries=t.steps.flatMap((v,i)=>{if(!v.on)return [];let n=labels[v.degree];if(voiceIds.includes(track)){const name=noteName(voiceMidi(target,track,v.degree));n=name.replace(/^[A-G]#?/,k=>guidePitchNames[k])}return [(i+1)+' — '+n]});
 return 'Поставьте ноты в отмеченные ячейки.\n'+entries.join(' · ')+'.\nПунктир — нужная ячейка, красный — включённая.';
}
export function recipeSteps(id){
 const target=preset(id);
 return [
 {kind:'master',target:'.master',title:'Настройте основу',text:'Темп: '+target.bpm+' уд/мин. Тональность: '+guidePitchNames[target.key]+'. Лад: '+guideModeNames[target.mode]+'. Установите эти значения вручную или нажмите «Заполнить шаг».'},
 ...guideTrackOrder.map(track=>({kind:'track',track,target:'[data-id="'+track+'"] .sequence',title:meta[track][0],text:recipeTrackText(target,track)})),
 {kind:'effects',target:'#effects',title:'Добавьте объём',text:Object.entries(target.effects).map(([k,v])=>guideFxNames[k]+': '+(v.on?v.amount+'%':'выкл.')).join(' · ')},
 {kind:'finish',target:'#play',title:'Сборка готова!',text:'Нажмите «Сыграть мелодию» и послушайте результат. Теперь можно менять ноты и звуки самостоятельно.'}
 ];
}
export function recipeMatches(s,t,step){
 if(step.kind==='master')return s.bpm===t.bpm&&s.key===t.key&&s.mode===t.mode;
 if(step.kind==='track'){
 const a=s.tracks[step.track],b=t.tracks[step.track];
 if(a.mute||a.solo)return false;
 return step.track==='drums'?drums.every(k=>a.kit[k].every((v,i)=>v===b.kit[k][i])):a.steps.every((v,i)=>v.on===b.steps[i].on&&(!v.on||v.degree===b.steps[i].degree));
 }
 if(step.kind==='effects')return Object.keys(t.effects).every(k=>s.effects[k].on===t.effects[k].on&&(!t.effects[k].on||s.effects[k].amount===t.effects[k].amount));
 return true;
}
export function applyRecipeStep(s,t,step){
 if(step.kind==='master'){s.bpm=t.bpm;s.key=t.key;s.mode=t.mode;return}
 if(step.kind==='track'){const a=s.tracks[step.track],b=t.tracks[step.track];a.mute=false;a.solo=false;if(step.track==='drums')a.kit=Object.fromEntries(drums.map(k=>[k,[...b.kit[k]]]));else a.steps=b.steps.map(v=>({...v}));return}
 if(step.kind==='effects')s.effects=Object.fromEntries(Object.entries(t.effects).map(([k,v])=>[k,{...v}]));
}
export function createGuide(bridge){
 const get=id=>document.getElementById(id),menu=get('instruction-menu'),card=get('guide-card'),spot=get('guide-spotlight');
 let active=null,index=0,targetState=null,recipeName='',anchor=null;
 function clearMarks(){document.querySelectorAll('.guide-needed,.guide-extra').forEach(b=>b.classList.remove('guide-needed','guide-extra'))}
 function close(){active=null;anchor=null;clearMarks();spot.hidden=true;card.hidden=true}
 function position(){
 if(!active||!anchor)return;
 const rect=anchor.getBoundingClientRect(),vw=innerWidth,vh=innerHeight,pad=5;
 const top=Math.max(0,rect.top-pad),left=Math.max(0,rect.left-pad),right=Math.min(vw,rect.right+pad),bottom=Math.min(vh,rect.bottom+pad);
 if(bottom<=top||right<=left){spot.hidden=true;card.style.left='12px';card.style.top='12px';return}
 spot.hidden=false;Object.assign(spot.style,{top:top+'px',left:left+'px',width:(right-left)+'px',height:(bottom-top)+'px'});
 const cw=card.offsetWidth,ch=card.offsetHeight,gap=12;
 let x=Math.min(vw-cw-gap,Math.max(gap,rect.left)),y=rect.bottom+gap;
 if(rect.right+cw+gap*2<=vw){x=rect.right+gap;y=Math.max(gap,Math.min(rect.top,vh-ch-gap))}
 else if(rect.left-cw-gap>=gap){x=rect.left-cw-gap;y=Math.max(gap,Math.min(rect.top,vh-ch-gap))}
 else if(y+ch>vh-gap){y=rect.top-ch-gap;if(y<gap)y=rect.top<vh/2?vh-ch-gap:gap}
 card.style.left=Math.max(gap,x)+'px';card.style.top=Math.max(gap,Math.min(y,vh-ch-gap))+'px';
 }
 function mark(){
 clearMarks();if(!active||!targetState)return;
 const step=active[index];if(step.kind!=='track')return;
 const t=targetState.tracks[step.track];
 document.querySelectorAll('[data-track="'+step.track+'"][data-step]').forEach(b=>{
 const i=Number(b.dataset.step),want=step.track==='drums'?t.kit[b.dataset.drum][i]:t.steps[i].on&&t.steps[i].degree===Number(b.dataset.degree);
 b.classList.toggle('guide-needed',want);b.classList.toggle('guide-extra',!want&&b.classList.contains('active'));
 });
 }
 function refresh(){
 if(!active)return;const step=active[index];anchor=document.querySelector(step.target);mark();
 const check=get('guide-check'),next=get('guide-next'),apply=get('guide-apply');
 const guided=!!targetState&&step.kind!=='finish',complete=!guided||recipeMatches(bridge.state(),targetState,step);
 check.hidden=!guided;check.textContent=complete?'✓ Шаг выполнен':'Включите нужные элементы, чтобы продолжить.';
 next.disabled=!complete;apply.hidden=!guided||complete;position();
 }
 function show(){
 const step=active[index];card.hidden=false;
 get('guide-counter').textContent=(targetState?recipeName+' · ':'')+'Шаг '+(index+1)+' из '+active.length;
 get('guide-progress').style.width=((index+1)/active.length*100)+'%';
 get('guide-title').textContent=step.title.replace(/^\d+\s*\/\s*/,'');get('guide-text').textContent=step.text;
 get('guide-back').disabled=index===0;get('guide-next').textContent=step.kind==='finish'?'СЫГРАТЬ МЕЛОДИЮ':index===active.length-1?'ГОТОВО':'ДАЛЕЕ →';
 get('guide-skip').textContent=targetState?'Выйти из сборки':'Пропустить инструкцию';
 refresh();anchor?.scrollIntoView({block:'center',behavior:'instant'});requestAnimationFrame(position);
 }
 function tour(){if(menu.open)menu.close();close();targetState=null;active=tourSteps;index=0;show()}
 function startRecipe(id){
 if(!bridge.reset(id))return;
 if(menu.open)menu.close();close();targetState=preset(id);recipeName=recipes.find(r=>r.id===id).name;active=recipeSteps(id);index=0;show();
 }
 get('recipe-list').innerHTML=recipes.map(r=>'<article class="recipe-card"><strong>'+r.name+'</strong><span>'+r.description+'</span><button data-recipe="'+r.id+'">Собрать самому →</button><button data-auto-recipe="'+r.id+'">▶ Автосборка</button></article>').join('');
 get('instructions').onclick=()=>{close();menu.showModal()};
 get('close-instructions').onclick=()=>menu.close();get('restart-tour').onclick=tour;
 get('recipe-list').onclick=e=>{const b=e.target.closest('[data-recipe],[data-auto-recipe]');if(!b)return;if(b.dataset.recipe)startRecipe(b.dataset.recipe);else{if(menu.open)menu.close();close();bridge.auto(b.dataset.autoRecipe)}};
 get('guide-close').onclick=close;get('guide-skip').onclick=close;
 get('guide-back').onclick=()=>{if(active&&index>0){index--;show()}};
 get('guide-apply').onclick=()=>{if(active&&targetState){bridge.apply(targetState,active[index]);refresh()}};
 get('guide-next').onclick=()=>{if(!active||get('guide-next').disabled)return;if(active[index].kind==='finish'){close();bridge.play();return}if(index===active.length-1){close();return}index++;show()};
 window.addEventListener('scroll',position,{passive:true});window.addEventListener('resize',position);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active){close();e.preventDefault()}});
 return {refresh,startOnEntry:tour};
}
