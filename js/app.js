import { STRINGS, centsBetween, nearestString, noteFromHz, detectPitch } from './pitch.js';

const $ = id => document.getElementById(id);
const screen = document.querySelector('.screen');
const ui = Object.fromEntries(['note','frequency','target','meter','needle','status','cents','auto','manual','strings','mode-help','mic','mic-label','tone','message'].map(id=>[id,$(id)]));
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const state = { mode:'auto', selected:STRINGS[0], target:null, tuned:new Set(), active:false, busy:false, context:null, stream:null, analyser:null, samples:null, frame:0, history:[], lastGood:0, lastAnalysis:0, lastTarget:null, streak:0, muteUntil:0, toneNodes:null, listeningGeneration:0 };
const stringButtons = new Map();

for (const string of STRINGS) {
  const button = document.createElement('button');
  button.type='button'; button.className='string'; button.setAttribute('aria-label',`Cuerda ${string.number}, ${string.solfege}, ${string.note}`);
  button.innerHTML=`<span class="num">${string.number}</span><span class="name">${string.note[0]}</span><span class="solfege">${string.solfege}</span>`;
  button.addEventListener('click',()=>{ state.selected=string; setMode('manual'); });
  ui.strings.append(button); stringButtons.set(string.number,button);
}
function refreshStrings(){
  for(const [number,button] of stringButtons){
    const target=(state.mode==='manual'?state.selected:state.target)?.number===number;
    button.classList.toggle('is-target',target); button.classList.toggle('is-tuned',state.tuned.has(number));
    button.setAttribute('aria-pressed',String(target));
  }
  const ref=state.mode==='manual'?state.selected:(state.target||state.selected);
  $('tone-label').textContent=`Escuchar ${ref.solfege} (${ref.note})`;
}
function setMode(mode){
  state.mode=mode; state.target=null; state.history=[]; state.lastTarget=null; state.streak=0;
  ui.auto.setAttribute('aria-pressed',String(mode==='auto'));
  ui.manual.setAttribute('aria-pressed',String(mode==='manual'));
  ui['mode-help'].textContent=mode==='auto'?'En automático, toca una cuerda a la vez. Puedes elegir una cuerda manualmente.':`Modo manual: cuerda ${state.selected.number} (${state.selected.solfege}). Tócala al aire.`;
  clearReading(state.active?'Toca una cuerda':'Activa el micrófono');
}
ui.auto.addEventListener('click',()=>setMode('auto'));
ui.manual.addEventListener('click',()=>setMode('manual'));
const frogImages = {idle:'frog-idle', wave:'frog-wave', heart:'frog-heart', hearts:'frog-hearts'};
let frogState = '';
function updateFrog(mode, text){
  if(frogState!==mode){$('lcd-frog').src=`./assets/sprites/${frogImages[mode]}.png`;frogState=mode;}
  if($('frog-message').textContent!==text) $('frog-message').textContent=text;
}
function setStatus(text){
  if(ui.status.textContent!==text) ui.status.textContent=text;
  if(text==='¡Afinada!') updateFrog('hearts',state.tuned.size===6?'¡Las seis cuerdas!':'¡Muy bien, Meri!');
  else if(text==='Sube la afinación ↑'||text==='Baja la afinación ↓') updateFrog('idle','¡Tú puedes!');
  else if(text==='Toca una cuerda') updateFrog('wave','Te estoy escuchando…');
  else if(text==='Escucha la referencia') updateFrog('heart','Escucha con atención');
  else updateFrog('heart','¡Hola, Miss Meri!');
}
function clearReading(text){
  state.history=[]; state.streak=0; state.lastTarget=null; state.target=null;
  ui.note.textContent='—'; ui.frequency.textContent='— Hz'; ui.cents.textContent='— ¢';
  ui.target.textContent=state.mode==='manual'?`Objetivo: ${state.selected.hz.toFixed(2)} Hz`:'Objetivo: —';
  ui.needle.hidden=true; ui.meter.setAttribute('aria-valuenow','0'); ui.meter.setAttribute('aria-valuetext','Sin señal');
  screen.classList.remove('in-tune'); setStatus(text); refreshStrings();
}
function renderPitch(hz){
  const target=state.mode==='manual'?state.selected:nearestString(hz);
  state.target=target;
  const cents=centsBetween(hz,target.hz); const rounded=Math.round(cents); const inTune=Math.abs(cents)<=5;
  if(state.lastTarget!==target.number){state.streak=0;state.lastTarget=target.number;}
  state.streak=inTune?state.streak+1:0;
  if(state.streak>=3) state.tuned.add(target.number);
  ui.note.textContent=noteFromHz(hz); ui.frequency.textContent=`${hz.toFixed(2)} Hz`;
  ui.target.textContent=`Objetivo: ${target.hz.toFixed(2)} Hz`;
  ui.cents.textContent=`${rounded>0?'+':''}${rounded} ¢`;
  const clamped=Math.max(-50,Math.min(50,cents));
  ui.needle.hidden=false; ui.needle.style.left=`${50+clamped}%`;
  ui.meter.setAttribute('aria-valuenow',String(Math.round(clamped))); ui.meter.setAttribute('aria-valuetext',`${rounded} cents`);
  screen.classList.toggle('in-tune',inTune);
  setStatus(inTune?'¡Afinada!':cents<0?'Sube la afinación ↑':'Baja la afinación ↓');
  refreshStrings();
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
  if(now<state.muteUntil)return;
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
  state.listeningGeneration++; state.active=false; cancelAnimationFrame(state.frame);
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
    state.active=true;state.tuned.clear();state.lastGood=0;state.lastAnalysis=0;micUI(true);clearReading('Toca una cuerda');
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
ui.mic.addEventListener('click',()=>{if(state.busy)return;if(state.active){stopMic();ui.message.textContent='Micrófono detenido. Puedes escuchar una nota de referencia.';}else startMic();});
function stopTone(){
  if(!state.toneNodes)return;
  const nodes=state.toneNodes;state.toneNodes=null;
  nodes.oscillators.forEach(o=>{try{o.stop();}catch{} o.disconnect();});nodes.gain.disconnect();
}
ui.tone.addEventListener('click',async()=>{
  try{
    const context=await getContext();stopTone();
    const target=state.mode==='manual'?state.selected:(state.target||state.selected);
    const time=context.currentTime;const gain=context.createGain();
    gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(.17,time+.025);gain.gain.exponentialRampToValueAtTime(.0001,time+1.65);gain.connect(context.destination);
    const oscillators=[1,2,3].map((harmonic,i)=>{const oscillator=context.createOscillator();const level=context.createGain();level.gain.value=[1,.16,.06][i];oscillator.frequency.value=target.hz*harmonic;oscillator.connect(level).connect(gain);oscillator.start(time);oscillator.stop(time+1.7);oscillator.addEventListener('ended',()=>{oscillator.disconnect();level.disconnect();});return oscillator;});
    const nodes={oscillators,gain};state.toneNodes=nodes;oscillators[0].addEventListener('ended',()=>{if(state.toneNodes===nodes){gain.disconnect();state.toneNodes=null;}});
    state.muteUntil=performance.now()+1950;clearReading('Escucha la referencia');
    const playbackEnd=state.muteUntil;
    setTimeout(()=>{if(state.muteUntil!==playbackEnd)return;if(!state.active){clearReading('Activa el micrófono');ui.message.textContent='Puedes escuchar otra referencia o activar el micrófono.';}else if(ui.needle.hidden){setStatus('Toca una cuerda');ui.message.textContent='Escuchando. Toca una cuerda a la vez.';}},1950);
    ui.message.textContent=`Reproduciendo ${target.solfege} (${target.note}, ${target.hz.toFixed(2)} Hz). La detección se pausa brevemente.`;
  }catch(error){ui.message.textContent=`No se pudo reproducir el tono: ${error.message}`;}
});
window.addEventListener('pagehide',()=>{stopMic();stopTone();});
clearReading('Activa el micrófono');
// Evitamos el caché PWA durante el desarrollo local para ver cambios inmediatamente.
if('serviceWorker' in navigator && !['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.warn));
}
