import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
class Element {
  constructor(){this.children=[];this.dataset={};this.attrs={};this.textContent='';this.style={};this.events={};const classes=new Set();this.classList={toggle:(n,on)=>on?classes.add(n):classes.delete(n),add:n=>classes.add(n),remove:n=>classes.delete(n),contains:n=>classes.has(n)};}
  addEventListener(name,fn){this.events[name]=fn;}setAttribute(k,v){this.attrs[k]=v;}append(el){this.children.push(el);}replaceChildren(...els){this.children=els;}click(){this.events.click();}
}
test('Las seis notas seleccionan, iluminan y reproducen el WAV directamente; errores y fin se reflejan',async()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const elements=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  const screen=new Element(),nearby=new Element(),lines=Array.from({length:6},(_,i)=>Object.assign(new Element(),{dataset:{line:String(i+1)}}));
  const audio=[];
  globalThis.window={addEventListener(){}};
  Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});
  globalThis.document={getElementById:id=>{assert.ok(elements.has(id),`ID ausente: ${id}`);return elements.get(id);},querySelector:s=>s==='.screen'?screen:nearby,querySelectorAll:s=>s==='[data-line]'?lines:[],createElement:()=>new Element()};
  globalThis.Audio=class{constructor(src){this.src=src;this.playCount=0;audio.push(this);}pause(){this.paused=true;}play(){this.playCount++;this.paused=false;return Promise.resolve();}};
  await import('../js/app.js');
  const buttons=elements.get('strings').children;assert.equal(buttons.length,6);
  for(const [i,note] of ['E2','A2','D3','G3','B3','E4'].entries()){
    buttons[i].click();assert.equal(audio[i].playCount,1);assert.ok(audio[i].src.endsWith(`${note}.wav`));assert.equal(elements.get('target-note').textContent,note);assert.ok(lines[5-i].classList.contains('is-target'));if(i>0)assert.ok(audio[i-1].paused);await Promise.resolve();assert.match(elements.get('audio-status').textContent,/Sonando/);
  }
  audio[5].onended();assert.match(elements.get('audio-status').textContent,/pulsa otra vez/);
  buttons[5].click();assert.equal(audio[5].playCount,2);audio[5].onerror();assert.match(elements.get('audio-status').textContent,/No se pudo/);
  elements.get('auto').click();assert.equal(buttons.filter(b=>b.classList.contains('is-target')).length,0);
});
