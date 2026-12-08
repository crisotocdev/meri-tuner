import test from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS, detectPitch, centsBetween, nearestString, noteFromHz } from '../js/pitch.js';
function signal(hz, rate, harmonic=false){return Float32Array.from({length:4096},(_,i)=>{const phase=2*Math.PI*hz*i/rate;return .18*Math.sin(phase)+(harmonic?.09*Math.sin(2*phase)+.04*Math.sin(3*phase):0);});}
for(const rate of [44100,48000]){
  for(const s of STRINGS){
    test(`${s.note} @ ${rate} Hz, seno y armónicos`,()=>{
      for(const harmonic of [false,true]){
        const result=detectPitch(signal(s.hz,rate,harmonic),rate);
        assert.ok(result);assert.ok(Math.abs(centsBetween(result.hz,s.hz))<2,`${result.hz}`);assert.equal(nearestString(result.hz).note,s.note);assert.equal(noteFromHz(result.hz),s.note);
      }
    });
  }
}
test('silencio, nivel mínimo y ruido',()=>{
  assert.equal(detectPitch(new Float32Array(4096),48000),null);
  assert.equal(detectPitch(Float32Array.from(signal(110,48000),x=>x*.001),48000),null);
  let seed=123456;const noise=Float32Array.from({length:4096},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/2**32-.5)*.4;});
  assert.equal(detectPitch(noise,48000),null);
});
test('cents positivos y negativos',()=>{for(const cents of [-35,35]){const hz=110*2**(cents/1200);const result=detectPitch(signal(hz,48000,true),48000);assert.ok(result);assert.ok(Math.abs(centsBetween(result.hz,110)-cents)<2);}});
