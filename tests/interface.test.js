import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
class Element{
 constructor(){this.children=[];this.dataset={};this.attrs={};this.textContent='';this.style={};this.events={};this.hidden=false;const classes=new Set();this.classList={toggle:(n,on)=>on?classes.add(n):classes.delete(n),contains:n=>classes.has(n)};}
 addEventListener(n,fn){this.events[n]=fn;}setAttribute(k,v){this.attrs[k]=v;}append(el){this.children.push(el);}click(){this.events.click();}
}
test('Cada botón selecciona, resalta y reproduce directamente; fin, repetición y fallback',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');const els=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]));
 const screen=new Element(),lines=Array.from({length:6},(_,i)=>Object.assign(new Element(),{dataset:{line:String(i+1)}})),audio=els.get('reference-audio');
 let plays=[];audio.pause=()=>{};audio.play=()=>{plays.push(audio.src);return Promise.resolve();};
 globalThis.window={addEventListener(){}};Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});
 globalThis.document={getElementById:id=>{assert.ok(els.has(id),`ID ausente: ${id}`);return els.get(id);},querySelector:()=>screen,querySelectorAll:()=>lines,createElement:()=>new Element()};
 await import('../js/app.js');const buttons=els.get('strings').children;assert.equal(buttons.length,6);
 for(const [i,note] of ['E2','A2','D3','G3','B3','E4'].entries()){buttons[i].click();assert.match(plays.at(-1),new RegExp(`${note}\\.mp3`));assert.match(els.get('target-note').textContent,new RegExp(note));assert.ok(lines[5-i].classList.contains('is-target'));await Promise.resolve();assert.match(els.get('audio-status').textContent,/Sonando/);audio.onended();assert.match(els.get('audio-status').textContent,/repetir/);}
 buttons[5].click();assert.match(plays.at(-1),/E4\.mp3/);audio.onended();
 buttons[0].click();audio.onerror();assert.match(plays.at(-1),/E2\.wav/);audio.onerror();assert.match(els.get('error').textContent,/No se pudo/);assert.equal(els.get('error').hidden,false);
 els.get('auto').click();assert.equal(buttons.filter(b=>b.classList.contains('is-target')).length,0);
 els.get('reset').click();assert.ok(buttons[0].classList.contains('is-target'));assert.equal(els.get('error').hidden,true);
});
