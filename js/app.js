import { STRINGS, centsBetween, nearestString, noteFromHz, detectPitch } from './pitch.js?v=0.4.0';

import { guidanceFor, nextUnfinished, CUES, nearbyFrequencies, distanceLabel } from './guidance.js?v=0.4.0';

const $ = id => document.getElementById(id);
const screen = document.querySelector('.screen');
const ui = Object.fromEntries(['note','frequency','target','meter','needle','status','cents','auto','manual','strings','mode-help','mic','mic-label','message'].map(id=>[id,$(id)]));
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const state = { mode:'manual', selected:STRINGS[0], target:null, tuned:new Set(), active:false, busy:false, context:null, stream:null, analyser:null, samples:null, frame:0, history:[], lastGood:0, lastAnalysis:0, lastTarget:null, streak:0, muteUntil:0, reference:null,referenceGeneration:0, listeningGeneration:0, sound:true, cueNodes:null, lastCueKey:null, lastCueTime:-Infinity, guidanceKey:null, guidanceStreak:0 };
const stringButtons = new Map();
const referenceAudio = new Map(STRINGS.map(string=>{const audio=new Audio(`./assets/audio/${string.note}.wav`);audio.preload='auto';return [string.number,audio];}));
let nearbyTarget = null;
for (const string of STRINGS) {
  const button=document.createElement('button');
  button.type='button';button.className='string';button.dataset.string=string.number;
  button.setAttribute('aria-label',`Seleccionar y escuchar cuerda ${string.number}, ${string.solfege} ${string.note}`);
  button.innerHTML=`<span class="name">${string.note}</span><span class="num">${string.number}ª ${string.solfege}</span><img src="./assets/sprites/speaker.png" alt="">`;
  button.addEventListener('click',()=>{state.selected=string;setMode('manual');playReference(string);});
  ui.strings.append(button);stringButtons.set(string.number,button);
}
function refreshLocator(target){
  for(const line of document.querySelectorAll('[data-line]')){
    const number=Number(line.dataset.line);
    line.classList.toggle('is-target',target?.number===number);
    line.classList.toggle('is-tuned',state.tuned.has(number)&&target?.number!==number);
  }
  if(!target){setText('locator-caption','Modo automático · esperando cuerda');setText('locator-tip','Toca una sola cuerda al aire o pulsa una nota para escucharla.');return;}
  const side=target.number>=4?'izquierda':'derecha';
  const vertical=[4,3].includes(target.number)?'arriba':[5,2].includes(target.number)?'al centro':'abajo';
  setText('locator-caption',`${target.number}.ª cuerda · ${target.solfege} (${target.note})`);
  const thickness=target.number===6?' (la más gruesa)':target.number===1?' (la más fina)':'';
  setText('locator-tip',`Toca la cuerda ${target.number}${thickness}. En este clavijero: ${vertical}, ${side}. Sigue la cuerda en tu guitarra.`);
}
function refreshStrings(){
  for(const [number,button] of stringButtons){
    const target=(state.mode==='manual'?state.selected:state.target)?.number===number;
    button.classList.toggle('is-target',target); button.classList.toggle('is-tuned',state.tuned.has(number));
    button.setAttribute('aria-pressed',String(target));
  }
  const target=state.mode==='manual'?state.selected:state.target;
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
  refreshLocator(target);
  $('next-string').disabled=state.mode!=='manual'||!state.tuned.has(state.selected.number)||state.tuned.size===6;
}
function setMode(mode){
  stopReference(); stopCue(); state.lastCueKey=null; state.guidanceKey=null; state.guidanceStreak=0; state.mode=mode; state.target=null; state.history=[]; state.lastTarget=null; state.streak=0;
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
  if(state.reference||now<state.muteUntil)return;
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
ui.mic.addEventListener('click',()=>{if(state.busy)return;stopReference();if(state.active){stopMic();ui.message.textContent='Micrófono detenido. Puedes escuchar una nota de referencia.';}else startMic();});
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
  if(!state.sound||state.context?.state!=='running'||state.reference||state.lastCueKey===key)return;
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
  try{stopReference();const context=await getContext();playCue(button.dataset.cue,context);}
  catch(error){ui.message.textContent=`No se pudo reproducir el sonido: ${error.message}`;}
});
// HTMLAudioElement.play() se invoca directamente en el clic, sin esperar permisos ni AudioContext.
function stopReference(){
  state.referenceGeneration++;
  if(state.reference){const audio=state.reference.audio;audio.pause();audio.currentTime=0;audio.onended=null;audio.onerror=null;state.reference=null;state.muteUntil=Math.max(state.muteUntil,performance.now()+220);}
  for(const button of stringButtons.values())button.classList.remove('is-playing');
  setText('audio-status','♪ Pulsa una nota para escucharla.');
}
function playReference(string){
  stopReference();stopCue();
  const audio=referenceAudio.get(string.number),generation=state.referenceGeneration;
  state.reference={audio,string};
  const button=stringButtons.get(string.number);button.classList.add('is-playing');
  clearReading('Escucha la referencia');
  setText('audio-status',`♪ Preparando ${string.solfege} (${string.note})…`);
  const finish=(error=false)=>{
    if(generation!==state.referenceGeneration)return;
    stopReference();
    clearReading(state.active?'Toca una cuerda':'Activa el micrófono');
    setText('audio-status',error?'No se pudo reproducir. Pulsa de nuevo y comprueba el volumen.':`✓ ${string.note} · pulsa otra vez para repetir.`);
  };
  audio.onended=()=>finish();audio.onerror=()=>finish(true);
  try{
    audio.currentTime=0;audio.volume=1;
    const playing=audio.play();
    Promise.resolve(playing).then(()=>{if(generation===state.referenceGeneration)setText('audio-status',`♪ Sonando ${string.solfege} (${string.note}) · ${string.hz.toFixed(2)} Hz`);}).catch(()=>finish(true));
  }catch{finish(true);}
}
window.addEventListener('pagehide',()=>{stopReference();stopMic();});
setMode('manual');
// Evitamos el caché PWA durante el desarrollo local para ver cambios inmediatamente.
if('serviceWorker' in navigator && !['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.warn));
}
