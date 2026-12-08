import test from 'node:test';
import assert from 'node:assert/strict';
import { guidanceFor, nextUnfinished, CUES, nearbyFrequencies, distanceLabel } from '../js/guidance.js';
import { STRINGS } from '../js/pitch.js';
test('margen de afinación inclusivo',()=>{for(const c of [-5,0,5])assert.equal(guidanceFor(c),'tuned');});
test('dirección clara fuera del margen',()=>{assert.equal(guidanceFor(-5.01),'low');assert.equal(guidanceFor(-100),'low');assert.equal(guidanceFor(5.01),'high');assert.equal(guidanceFor(100),'high');});
test('evitar recomendar tensión para notas muy lejanas',()=>{assert.equal(guidanceFor(-101),'check');assert.equal(guidanceFor(101),'check');assert.equal(guidanceFor(NaN),'waiting');});
test('siguiente cuerda sin completar, incluyendo vuelta al inicio',()=>{assert.equal(nextUnfinished(STRINGS,STRINGS[0],new Set([6,5])).number,4);assert.equal(nextUnfinished(STRINGS,STRINGS[5],new Set([1,6])).number,5);assert.equal(nextUnfinished(STRINGS,STRINGS[0],new Set([1,2,3,4,5,6])),null);});
test('melodías de orientación distinguibles',()=>{assert.ok(CUES.low[0]<CUES.low[1]);assert.ok(CUES.high[0]>CUES.high[1]);assert.ok(CUES.complete.length>CUES.tuned.length);});

test('referencias cromáticas ordenadas alrededor del objetivo',()=>{const a=nearbyFrequencies(110);assert.equal(a.length,5);assert.equal(a[2],110);assert.ok(a.every((x,i)=>i===0||x>a[i-1]));});
test('distancia expresada en palabras',()=>{assert.match(distanceLabel(0),/correcta/);assert.match(distanceLabel(10),/casi/);assert.match(distanceLabel(-110),/comprueba/);});
