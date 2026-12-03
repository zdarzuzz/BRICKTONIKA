import {test} from 'node:test';
import assert from 'node:assert/strict';
import {encodeMix,decodeMix,encodeWav} from '../js/export.js';
import {blank,preset,randomize} from '../js/music.js';

test('sharing preserves every editable setting and pattern',()=>{
 for(const s of [blank(),preset('morning'),preset('day'),preset('evening')]){
  s.tracks.voice1.wave='square';s.tracks.voice2.octave='6';s.tracks.arp.speed='4';s.tracks.drums.solo=true;s.tracks.bass.mute=true;s.effects.distortion={on:true,amount:43};
  const code=encodeMix(s,true);assert.match(code,/^[\w-]+$/);assert.ok(code.length<3000);assert.deepEqual(decodeMix('#mix='+code),{state:s,automatic:true});
  randomize(s);assert.deepEqual(decodeMix('#mix='+encodeMix(s)),{state:s,automatic:false});
 }
});
test('invalid shared data is rejected before reaching the audio engine',()=>{
 assert.equal(decodeMix('#other'),null);assert.throws(()=>decodeMix('#mix=bad!'));
 const s=preset();s.bpm=0;assert.throws(()=>decodeMix('#mix='+encodeMix(s)));
 s.bpm=100;s.tracks.voice1.steps[0].degree=99;assert.throws(()=>decodeMix('#mix='+encodeMix(s)));
});
test('WAV is stereo PCM 16-bit, correct sample rate and interleaving',()=>{
 const channels=[Float32Array.of(-1,.5),Float32Array.of(1,-.5)];const v=new DataView(encodeWav({numberOfChannels:2,length:2,sampleRate:44100,getChannelData:i=>channels[i]}));
 assert.equal(v.byteLength,52);assert.equal(v.getUint32(0),0x52494646);assert.equal(v.getUint32(8),0x57415645);assert.equal(v.getUint16(20,true),1);assert.equal(v.getUint16(22,true),2);assert.equal(v.getUint32(24,true),44100);assert.equal(v.getUint16(34,true),16);assert.equal(v.getUint32(40,true),8);assert.deepEqual([44,46,48,50].map(i=>v.getInt16(i,true)),[-32768,32767,16384,-16384]);
});
