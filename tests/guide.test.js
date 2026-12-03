import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank,preset,ids,drums} from '../js/music.js';
import {recipes,recipeSteps,recipeMatches,applyRecipeStep} from '../js/guide.js';
test('three recipes have ordered master, all eight module steps, effects and playback',()=>{
 for(const recipe of recipes){const steps=recipeSteps(recipe.id);assert.equal(steps[0].kind,'master');assert.equal(steps.at(-1).kind,'finish');assert.deepEqual(steps.filter(s=>s.kind==='track').map(s=>s.track).sort(),[...ids].sort());assert.equal(steps.at(-2).kind,'effects')}
});
test('every recipe step can reconstruct its target while preserving other tracks',()=>{
 for(const recipe of recipes){const target=preset(recipe.id),s=blank();s.progression=[...target.progression];
 for(const step of recipeSteps(recipe.id)){const before=structuredClone(s.tracks);applyRecipeStep(s,target,step);assert.ok(recipeMatches(s,target,step));for(const id of ids.filter(id=>id!==step.track))assert.deepEqual(s.tracks[id],before[id])}
 for(const id of ids){if(id==='drums')for(const k of drums)assert.deepEqual(s.tracks[id].kit[k],target.tracks[id].kit[k]);else assert.deepEqual(s.tracks[id].steps,target.tracks[id].steps)}
 assert.deepEqual(s.effects,target.effects);assert.equal(s.bpm,target.bpm);
 }
});
test('manual validation detects missing notes, extra beats and incorrect effect amounts',()=>{
 const t=preset('day'),s=blank(),steps=recipeSteps('day'),voice=steps.find(x=>x.track==='voice1'),kit=steps.find(x=>x.track==='drums'),fx=steps.find(x=>x.kind==='effects');
 assert.equal(recipeMatches(s,t,voice),false);applyRecipeStep(s,t,voice);assert.equal(recipeMatches(s,t,voice),true);s.tracks.voice1.steps[0].on=true;assert.equal(recipeMatches(s,t,voice),false);
 applyRecipeStep(s,t,kit);s.tracks.drums.kit.hat[0]=true;assert.equal(recipeMatches(s,t,kit),false);
 applyRecipeStep(s,t,fx);s.effects.reverb.amount++;assert.equal(recipeMatches(s,t,fx),false);
});
