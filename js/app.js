import { STRINGS, centsBetween, nearestString, noteFromHz, detectPitch } from './pitch.js';

import { guidanceFor, nextUnfinished, CUES, nearbyFrequencies, distanceLabel } from './guidance.js';

const $ = id => document.getElementById(id);
const screen = document.querySelector('.screen');
const ui = Object.fromEntries(['note','frequency','target','meter','needle','status','cents','auto','manual','strings','mode-help','mic','mic-label','tone','message'].map(id=>[id,$(id)]));
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const state = { mode:'manual', selected:STRINGS[0], target:null, tuned:new Set(), active:false, busy:false, context:null, stream:null, analyser:null, samples:null, frame:0, history:[], lastGood:0, lastAnalysis:0, lastTarget:null, streak:0, muteUntil:0, toneNodes:null, listeningGeneration:0, sound:true, cueNodes:null, lastCueKey:null, lastCueTime:-Infinity, guidanceKey:null, guidanceStreak:0, repeat:false, repeatTimer:null };
const stringButtons = new Map();
const referenceButtons = new Map();
const locatorPegs = new Map();
let nearbyTarget = null;

for (const string of STRINGS) {
  const button = document.createElement('button');
  button.type='button'; button.className='string'; button.setAttribute('aria-label',`Cuerda ${string.number}, ${string.solfege}, ${string.note}`);
  button.innerHTML=`<span class="num">${string.number}</span><span class="name">${string.note[0]}</span><span class="solfege">${string.solfege}</span>`;
  button.addEventListener('click',()=>{ state.selected=string; setMode('manual'); });
  ui.strings.append(button); stringButtons.set(string.number,button);
  const reference=document.createElement('button');
  reference.type='button'; reference.className='reference-string';
  reference.setAttribute('aria-label',`Escuchar cuerda ${string.number}, ${string.solfege} ${string.note}`);
  reference.innerHTML=`<span>${string.number}ª</span><strong>${string.note}</strong><small>${string.solfege}</small><i style="--thickness:${string.number*.55+1}px" aria-hidden="true"></i><img src="./assets/sprites/speaker.png" alt="">`;
  reference.addEventListener('click',()=>{const repeat=state.repeat;state.selected=string;setMode('manual');if(repeat)setRepeat(true);playReference();});
  $('reference-strings').append(reference);referenceButtons.set(string.number,reference);
}
for(const peg of document.querySelectorAll('.peg[data-string]')) locatorPegs.set(Number(peg.dataset.string), peg);
function stringLocationText(string){
  const side = string.number >= 4 ? 'lado izquierdo' : 'lado derecho';
  const vertical = string.number === 6 || string.number === 3 ? 'arriba' : string.number === 5 || string.number === 2 ? 'al centro' : 'abajo';
  const thickness = string.number === 6 ? 'la más gruesa' : string.number === 1 ? 'la más delgada' : string.number === 5 ? 'gruesa' : string.number === 2 ? 'fina' : 'intermedia';
  return { side, vertical, thickness, text: `${string.number}.ª cuerda · ${string.solfege} (${string.note}) · ${vertical} a la ${side.replace('lado ','')}` };
}
function refreshLocator(target, detected){
  for(const [number, peg] of locatorPegs){
    peg.classList.toggle('is-target', target?.number === number);
    peg.classList.toggle('is-detected', detected?.number === number);
  }
  if(!target){
    setText('locator-caption','Toca una cuerda para ver su lugar');
    setText('locator-tip','Cuando elijas o toques una cuerda, aquí verás qué clavija corresponde.');
    return;
  }
  const loc = stringLocationText(target);
  setText('locator-caption', `${target.number}.ª cuerda · ${target.solfege} (${target.note}) · ${loc.vertical} · ${loc.side}`);
  setText('locator-tip', `Toca la ${target.number}.ª cuerda, ${loc.thickness}. Su clavija está ${loc.vertical} en el ${loc.side}.`);
}

function refreshStrings(){
  for(const [number,button] of stringButtons){
    const target=(state.mode==='manual'?state.selected:state.target)?.number===number;
    button.classList.toggle('is-target',target); button.classList.toggle('is-tuned',state.tuned.has(number));
    button.setAttribute('aria-pressed',String(target));
  }
  const ref=state.mode==='manual'?state.selected:(state.target||state.selected);
  $('tone-label').textContent=`Escuchar ${ref.solfege} (${ref.note})`;
  const target=state.mode==='manual'?state.selected:state.target;
  for(const [number,button] of referenceButtons)button.classList.toggle('is-target',target?.number===number);
  setText('target-note',target?.note||'—');setText('target-solfege',target?.solfege||'Toca una cuerda');
  if(nearbyTarget!==target?.note){
    nearbyTarget=target?.note;
    $('nearby-notes').replaceChildren(...(target?nearbyFrequencies(target.hz).map((hz,i)=>{const el=document.createElement('span');el.className=i===2?'nearby-note goal':'nearby-note';el.textContent=noteFromHz(hz);return el;}):[]));
    document.querySelector('.nearby-notes').hidden=!target;
  }
  const detail=target?.number===6?' · la más gruesa':target?.number===1?' · la más delgada':'';
  setText('current-string',target?`${target.number}.ª cuerda · ${target.solfege} (${target.note})${detail}`:'Modo automático · toca una sola cuerda');
  setText('progress-text',`${state.tuned.size} de 6 cuerdas afinadas`);
  $('progress').value=state.tuned.size;
  refreshLocator(target||state.selected, state.target);
  $('next-string').disabled=state.mode!=='manual'||!state.tuned.has(state.selected.number)||state.tuned.size===6;
}
function setMode(mode){
  setRepeat(false); stopTone(); stopCue(); state.lastCueKey=null; state.guidanceKey=null; state.guidanceStreak=0; state.mode=mode; state.target=null; state.history=[]; state.lastTarget=null; state.streak=0;
  ui.auto.setAttribute('aria-pressed',String(mode==='auto'));
  ui.manual.setAttribute('aria-pressed',String(mode==='manual'));
  ui['mode-help'].textContent=mode==='auto'?'En automático, toca una cuerda a la vez. Puedes elegir una cuerda manualmente.':`Modo manual: cuerda ${state.selected.number} (${state.selected.solfege}). Tócala al aire.`;
  clearReading(state.active?'Toca una cuerda':'Activa el micrófono');
}
ui.auto.addEventListener('click',()=>setMode('auto'));
ui.manual.addEventListener('click',()=>setMode('manual'));
$('next-string').addEventListener('click',()=>{
  const next=nextUnfinished(STRINGS,state.selected,state.tuned);
  if(next){state.selected=next;setMode('manual');}
});
$('reset-progress').addEventListener('click',()=>{state.tuned.clear();state.selected=STRINGS[0];setMode('manual');});
function setText(id,text){const el=$(id);if(el.textContent!==text)el.textContent=text;}
function instruction(kind,title,body){
  $('instruction').dataset.state=kind;setText('instruction-title',title);setText('instruction-body',body);
}
function waitingInstruction(text){
  if(text==='Escucha la referencia'){instruction('waiting','Escucha la nota','Espera a que termine el sonido y vuelve a tocar tu cuerda.');return;}
  if(state.tuned.size===6){instruction('complete','¡Las seis cuerdas!','¡Lo lograste, Miss Meri! Puedes volver a comprobarlas o reiniciar.');return;}
  if(!state.active){instruction('waiting','Activa el micrófono','Elige una cuerda y permite el acceso al micrófono.');return;}
  if(state.mode==='manual'&&state.tuned.has(state.selected.number)){instruction('tuned','¡Cuerda completada!','Pulsa Siguiente cuerda o tócala de nuevo para comprobarla.');return;}
  instruction('waiting','Toca una sola cuerda',state.mode==='manual'?`Toca la cuerda ${state.selected.number} (${state.selected.solfege}) al aire, sin pisar trastes.`:'Toca una cuerda al aire, sin pisar trastes.');
}
function showGuidance(kind,confirmed){
  if(kind==='check'){instruction(kind,'Comprueba la cuerda','La nota está muy lejos. Escucha la referencia y confirma que elegiste la cuerda correcta. No fuerces la clavija.');return;}
  if(kind==='low'){instruction(kind,'↑ Tensa un poquito','Suena demasiado grave. Aumenta apenas la tensión y vuelve a tocar.');return;}
  if(kind==='high'){instruction(kind,'↓ Afloja un poquito','Suena demasiado aguda. Reduce apenas la tensión y vuelve a tocar.');return;}
  if(!confirmed){instruction('waiting','¡Casi está!','Deja que la cuerda suene un instante para confirmar.');return;}
  if(state.tuned.size===6){instruction('complete','¡Las seis cuerdas afinadas!','¡Lo lograste, Miss Meri!');return;}
  instruction('tuned','✓ ¡Cuerda afinada!',state.mode==='manual'?'¡Muy bien! Pulsa Siguiente cuerda.':'¡Muy bien! Toca otra cuerda.');
}
const frogImages = {idle:'frog-idle', wave:'frog-wave', heart:'frog-heart', hearts:'frog-hearts'};
let frogState = '';
function updateFrog(mode, text){
  if(frogState!==mode){$('lcd-frog').src=`./assets/sprites/${frogImages[mode]}.png`;frogState=mode;}
  if($('frog-message').textContent!==text) $('frog-message').textContent=text;
}
function setStatus(text){
  if(ui.status.textContent!==text) ui.status.textContent=text;
  if(text==='¡Afinada!') updateFrog('hearts',state.tuned.size===6?'¡Las seis cuerdas!':'¡Muy bien, Meri!');
  else if(text==='Tensa un poquito ↑'||text==='Afloja un poquito ↓'||text==='Comprueba la cuerda') updateFrog('idle','¡Tú puedes!');
  else if(text==='Toca una cuerda') updateFrog('wave','Te estoy escuchando…');
  else if(text==='Escucha la referencia') updateFrog('heart','Escucha con atención');
  else updateFrog('heart','¡Hola, Miss Meri!');
}
function clearReading(text){
  state.history=[]; state.streak=0; state.lastTarget=null; state.target=null; state.guidanceKey=null;state.guidanceStreak=0;
  ui.note.textContent='—'; ui.frequency.textContent='— Hz'; ui.cents.textContent='— ¢';
  ui.target.textContent=state.mode==='manual'?`Objetivo: ${state.selected.hz.toFixed(2)} Hz`:'Objetivo: —';
  ui.needle.hidden=true; setText('distance-hint',distanceLabel(NaN)); for(const n of $('nearby-notes').children)n.classList.remove('detected'); ui.meter.setAttribute('aria-valuenow','0'); ui.meter.setAttribute('aria-valuetext','Sin señal');
  screen.classList.remove('in-tune'); setStatus(text); waitingInstruction(text); refreshStrings();
}
function renderPitch(hz){
  const target=state.mode==='manual'?state.selected:nearestString(hz);
  state.target=target;
  const cents=centsBetween(hz,target.hz); const rounded=Math.round(cents); const kind=guidanceFor(cents); const inTune=kind==='tuned';
  if(state.lastTarget!==target.number){state.streak=0;state.lastTarget=target.number;}
  state.streak=inTune?state.streak+1:0;
  const confirmed=state.streak>=3;
  const wasComplete=state.tuned.size===6;
  if(confirmed) state.tuned.add(target.number);
  const justCompleted=!wasComplete&&state.tuned.size===6;
  const key=`${target.number}:${kind}`;
  if(state.guidanceKey===key)state.guidanceStreak++;else{state.guidanceKey=key;state.guidanceStreak=1;}
  // Si el usuario vuelve a comprobar una cuerda y está desafinada, retira su check.
  if(state.guidanceStreak>=3&&(kind==='low'||kind==='high'))state.tuned.delete(target.number);
  ui.note.textContent=noteFromHz(hz); ui.frequency.textContent=`${hz.toFixed(2)} Hz`;
  ui.target.textContent=`Objetivo: ${target.hz.toFixed(2)} Hz`;
  ui.cents.textContent=`${rounded>0?'+':''}${rounded} ¢`;
  const clamped=Math.max(-50,Math.min(50,cents));
  ui.needle.hidden=false; ui.needle.style.left=`${50+clamped}%`;
  ui.meter.setAttribute('aria-valuenow',String(Math.round(clamped))); ui.meter.setAttribute('aria-valuetext',`${rounded} cents`);
  screen.classList.toggle('in-tune',confirmed);
  setStatus(confirmed?'¡Afinada!':inTune?'Confirmando…':kind==='check'?'Comprueba la cuerda':kind==='low'?'Tensa un poquito ↑':'Afloja un poquito ↓');
  showGuidance(kind,confirmed);
  setText('distance-hint',distanceLabel(cents));
  refreshStrings();
  refreshLocator(target, target);
  for(const n of $('nearby-notes').children)n.classList.toggle('detected',n.textContent===noteFromHz(hz));
  if(state.guidanceStreak>=3 && kind!=='check' && (kind!=='tuned'||confirmed)) maybeCue(justCompleted?'complete':kind,key);
}
async function getContext(){
  if(!AudioContextClass) throw new Error('Este navegador no permite analizar audio.');
  if(!state.context||state.context.state==='closed') state.context=new AudioContextClass();
  if(state.context.state==='suspended') await state.context.resume();
  return state.context;
}
function loop(now){
  if(!state.active)return;
  state.frame=requestAnimationFrame(loop);
  if(state.repeat||now<state.muteUntil)return;
  if(now-state.lastAnalysis<65)return;
  state.lastAnalysis=now;
  state.analyser.getFloatTimeDomainData(state.samples);
  const result=detectPitch(state.samples,state.context.sampleRate);
  if(!result){if(now-state.lastGood>400 && !ui.needle.hidden)clearReading('Toca una cuerda');else if(now-state.lastGood>400)setStatus('Toca una cuerda');return;}
  state.lastGood=now;
  const previous=state.history.at(-1);
  if(previous && Math.abs(centsBetween(result.hz,previous))>80)state.history=[];
  state.history.push(result.hz); if(state.history.length>5)state.history.shift();
  const sorted=[...state.history].sort((a,b)=>a-b);
  renderPitch(sorted[Math.floor(sorted.length/2)]);
}
function micUI(active){ui.mic.setAttribute('aria-pressed',String(active));ui['mic-label'].textContent=active?'DETENER MICRÓFONO':'ACTIVAR MICRÓFONO';}
function stopMic(){
  stopCue(); state.listeningGeneration++; state.active=false; cancelAnimationFrame(state.frame);
  state.stream?.getTracks().forEach(track=>track.stop()); state.stream=null;
  state.analyser?.disconnect(); state.analyser=null; state.samples=null;
  micUI(false); clearReading('Micrófono apagado');
}
async function startMic(){
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){ui.message.textContent='El micrófono necesita HTTPS o localhost y un navegador compatible.';return;}
  state.busy=true;ui.mic.disabled=true;ui.message.textContent='Solicitando permiso para usar el micrófono…';
  const generation=++state.listeningGeneration;
  let stream;
  try{
    const context=await getContext();
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
    if(generation!==state.listeningGeneration){stream.getTracks().forEach(t=>t.stop());return;}
    if(context.state==='suspended')await context.resume();
    if(generation!==state.listeningGeneration){stream.getTracks().forEach(t=>t.stop());return;}
    state.stream=stream;
    const source=context.createMediaStreamSource(stream);
    state.analyser=context.createAnalyser();state.analyser.fftSize=4096;
    source.connect(state.analyser); // Sin conexión a los altavoces: evita el acople.
    state.samples=new Float32Array(state.analyser.fftSize);
    state.active=true;state.lastCueKey=null;state.guidanceKey=null;state.guidanceStreak=0;state.lastGood=0;state.lastAnalysis=0;micUI(true);clearReading('Toca una cuerda');
    stream.getAudioTracks().forEach(track=>track.addEventListener('ended',()=>{if(state.stream===stream){stopMic();ui.message.textContent='El micrófono se desconectó.';}}));
    ui.message.textContent='Escuchando. Acerca la guitarra y toca una cuerda a la vez.';
    state.frame=requestAnimationFrame(loop);
  }catch(error){
    stream?.getTracks().forEach(t=>t.stop()); if(generation!==state.listeningGeneration)return;
    stopMic();
    const messages={NotAllowedError:'Permiso denegado. Habilita el micrófono en los ajustes del navegador.',NotFoundError:'No se encontró un micrófono.',NotReadableError:'No se pudo acceder al micrófono. Comprueba si otra aplicación lo está usando.'};
    ui.message.textContent=messages[error.name]||`No se pudo activar el micrófono: ${error.message}`;
  }finally{state.busy=false;ui.mic.disabled=false;}
}
ui.mic.addEventListener('click',()=>{if(state.busy)return;setRepeat(false);stopTone();if(state.active){stopMic();ui.message.textContent='Micrófono detenido. Puedes escuchar una nota de referencia.';}else startMic();});
// Los avisos no se repiten cada frame y la escucha se pausa para no captar el altavoz.
function stopCue(){
  const nodes=state.cueNodes;if(!nodes)return;state.cueNodes=null;
  for(const o of nodes){try{o.stop();}catch{}o.disconnect();}
}
function playCue(kind,context){
  const notes=CUES[kind];if(!notes)return;
  stopCue();
  const start=context.currentTime+.02,step=.14,length=.12;
  const nodes=notes.map((frequency,i)=>{
    const o=context.createOscillator(),g=context.createGain(),t=start+i*step;
    o.type='triangle';o.frequency.value=frequency;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.065,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+length);
    o.connect(g).connect(context.destination);o.start(t);o.stop(t+length+.02);
    o.addEventListener('ended',()=>{o.disconnect();g.disconnect();});return o;
  });
  state.cueNodes=nodes;
  nodes.at(-1).addEventListener('ended',()=>{if(state.cueNodes===nodes)state.cueNodes=null;});
  state.muteUntil=Math.max(state.muteUntil,performance.now()+notes.length*step*1000+220);
}
function maybeCue(kind,key){
  if(!state.sound||state.context?.state!=='running'||state.toneNodes||state.lastCueKey===key)return;
  // El éxito se prioriza; los demás cambios esperan al menos 1,3 s.
  if(!['tuned','complete'].includes(kind)&&performance.now()-state.lastCueTime<1300)return;
  state.lastCueKey=key;state.lastCueTime=performance.now();playCue(kind,state.context);
}
$('sound-toggle').addEventListener('click',()=>{
  state.sound=!state.sound;$('sound-toggle').setAttribute('aria-pressed',String(state.sound));
  setText('sound-label',`Avisos sonoros: ${state.sound?'SÍ':'NO'}`);
  if(!state.sound)stopCue();else state.lastCueKey=null;
});
for(const button of document.querySelectorAll('[data-cue]'))button.addEventListener('click',async()=>{
  try{setRepeat(false);const context=await getContext();stopTone();playCue(button.dataset.cue,context);}
  catch(error){ui.message.textContent=`No se pudo reproducir el sonido: ${error.message}`;}
});
function stopTone(){
  if(!state.toneNodes)return;
  const nodes=state.toneNodes;state.toneNodes=null;
  nodes.oscillators.forEach(o=>{try{o.stop();}catch{} o.disconnect();});nodes.gain.disconnect();
}
async function playReference(){
  try{
    const context=await getContext();stopTone();stopCue();
    const target=state.mode==='manual'?state.selected:(state.target||state.selected);
    const time=context.currentTime;const gain=context.createGain();
    gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(.17,time+.025);gain.gain.exponentialRampToValueAtTime(.0001,time+1.65);gain.connect(context.destination);
    const oscillators=[1,2,3].map((harmonic,i)=>{const oscillator=context.createOscillator();const level=context.createGain();level.gain.value=[1,.16,.06][i];oscillator.frequency.value=target.hz*harmonic;oscillator.connect(level).connect(gain);oscillator.start(time);oscillator.stop(time+1.7);oscillator.addEventListener('ended',()=>{oscillator.disconnect();level.disconnect();});return oscillator;});
    const nodes={oscillators,gain};state.toneNodes=nodes;oscillators[0].addEventListener('ended',()=>{if(state.toneNodes===nodes){gain.disconnect();state.toneNodes=null;}});
    state.muteUntil=performance.now()+1950;clearReading('Escucha la referencia');
    const playbackEnd=state.muteUntil;
    setTimeout(()=>{if(state.repeat||state.muteUntil!==playbackEnd)return;if(!state.active){clearReading('Activa el micrófono');ui.message.textContent='Puedes escuchar otra referencia o activar el micrófono.';}else if(ui.needle.hidden){setStatus('Toca una cuerda');waitingInstruction('Toca una cuerda');ui.message.textContent='Escuchando. Toca una cuerda a la vez.';}},1950);
    ui.message.textContent=`Reproduciendo ${target.solfege} (${target.note}, ${target.hz.toFixed(2)} Hz). La detección se pausa brevemente.`;
  }catch(error){ui.message.textContent=`No se pudo reproducir el tono: ${error.message}`;}
}
function setRepeat(enabled){
  state.repeat=enabled;clearInterval(state.repeatTimer);state.repeatTimer=null;
  $('repeat-tone').setAttribute('aria-pressed',String(enabled));setText('repeat-tone',`Repetir nota: ${enabled?'SÍ · detener':'NO'}`);
  if(enabled){state.repeatTimer=setInterval(()=>playReference(),2600);}
  else if(state.toneNodes){stopTone();}
}
ui.tone.addEventListener('click',()=>playReference());
$('repeat-tone').addEventListener('click',()=>{
  const enabled=!state.repeat;setRepeat(enabled);
  if(enabled){if(state.mode==='auto'){const target=state.target||state.selected;state.selected=target;setMode('manual');setRepeat(true);}playReference();}else{state.muteUntil=performance.now()+200;clearReading(state.active?'Toca una cuerda':'Activa el micrófono');ui.message.textContent='Repetición detenida.';}
});
window.addEventListener('pagehide',()=>{setRepeat(false);stopMic();stopTone();});
setMode('manual');
// Evitamos el caché PWA durante el desarrollo local para ver cambios inmediatamente.
if('serviceWorker' in navigator && !['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.warn));
}
