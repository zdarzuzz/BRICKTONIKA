import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ids,drums} from '../js/music.js';
import {makeAutoTarget,arrangementAt,autoLength,easeMix} from '../js/arrangement.js';
const active=(s,id)=>id==='drums'?drums.some(k=>s.tracks[id].kit[k].some(Boolean)):s.tracks[id].steps.some(x=>x.on);
test('automatic assembly introduces all eight layers in order and reaches the recipe',()=>{
 for(const id of ['morning','day','evening']){
  const t=makeAutoTarget(id),first=arrangementAt(t,0),full=arrangementAt(t,63);
  assert.deepEqual(ids.filter(k=>active(first.state,k)),['voice1']);
  assert.equal(ids.filter(k=>active(full.state,k)).length,8);
  for(const k of ids){assert.deepEqual(full.state.tracks[k].steps,t.tracks[k].steps);assert.deepEqual(full.state.tracks[k].kit,t.tracks[k].kit);assert.equal(full.state.tracks[k].volume,t.tracks[k].volume)}
  assert.deepEqual(full.state.effects,t.effects);
 }
});
test('arrangement develops through six distinct sections, varies patterns, fades out and loops',()=>{
 const t=makeAutoTarget('day'),sections=new Set();
 for(let i=0;i<autoLength;i++)sections.add(arrangementAt(t,i).section);
 assert.deepEqual([...sections],['Вступление','Развитие','Кульминация','Бридж','Возвращение','Завершение']);
 const full=arrangementAt(t,71).state,variation=arrangementAt(t,79).state;
 assert.notDeepEqual(full.tracks.voice1.steps,variation.tracks.voice1.steps);
 assert.equal(active(arrangementAt(t,87).state,'drums'),false);
 const end=arrangementAt(t,autoLength-1),next=arrangementAt(t,autoLength);
 assert.equal(end.progress,1);assert.equal(next.cycle,1);assert.equal(next.section,'Вступление');assert.deepEqual(ids.filter(k=>active(end.state,k)),['voice1']);
 assert.ok(next.state.tracks.voice1.volume>=end.state.tracks.voice1.volume);
});
test('easing increases and volumes remain bounded; generating snapshots never mutates preset',()=>{
 const t=makeAutoTarget('evening'),copy=structuredClone(t);
 assert.equal(easeMix(0),0);assert.equal(easeMix(1),1);assert.equal(easeMix(.5),.5);
 for(let i=0;i<autoLength*2;i++){const s=arrangementAt(t,i).state;for(const k of ids)assert.ok(s.tracks[k].volume>=0&&s.tracks[k].volume<=t.tracks[k].volume);for(const f of Object.values(s.effects))assert.ok(f.amount>=0&&f.amount<=100)}
 assert.deepEqual(t,copy);
});
