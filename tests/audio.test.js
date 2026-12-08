import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STRINGS,detectPitch,centsBetween} from '../js/pitch.js';
for(const string of STRINGS)test(`WAV de referencia ${string.note}: frecuencia y amplitud`,()=>{
  const b=readFileSync(new URL(`../assets/audio/${string.note}.wav`,import.meta.url));
  assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WAVE');
  assert.equal(b.readUInt16LE(22),1);assert.equal(b.readUInt16LE(34),16);
  const rate=b.readUInt32LE(24),samples=new Float32Array(4096);
  for(let i=0;i<samples.length;i++)samples[i]=b.readInt16LE(44+(i+1000)*2)/32768;
  const pitch=detectPitch(samples,rate);assert.ok(pitch);assert.ok(Math.abs(centsBetween(pitch.hz,string.hz))<5);
  assert.ok(samples.some(s=>Math.abs(s)>.25));
});
