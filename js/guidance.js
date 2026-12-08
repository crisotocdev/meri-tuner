// Instrucciones independientes de la interfaz; se pueden probar con Node.
export const TOLERANCE = 5;
export const MAX_SAFE_GUIDANCE = 100;
export function guidanceFor(cents) {
  if (!Number.isFinite(cents)) return 'waiting';
  if (Math.abs(cents) > MAX_SAFE_GUIDANCE) return 'check';
  if (Math.abs(cents) <= TOLERANCE) return 'tuned';
  return cents < 0 ? 'low' : 'high';
}
export function nextUnfinished(strings, selected, tuned) {
  const index = strings.findIndex(s => s.number === selected.number);
  return [...strings.slice(index + 1), ...strings.slice(0,index + 1)].find(s => !tuned.has(s.number)) || null;
}
export const CUES = {
  low: [440, 660], // Ascendente: tensar un poco.
  high: [660, 440], // Descendente: aflojar un poco.
  tuned: [523.25, 659.25, 783.99], // Acorde/arpegio alegre.
  complete: [523.25, 659.25, 783.99, 1046.5],
};

// Cinco notas cromáticas alrededor del objetivo; la central es la correcta.
export function nearbyFrequencies(targetHz) {
  return [-2,-1,0,1,2].map(step => targetHz * 2 ** (step/12));
}
export function distanceLabel(cents) {
  const kind=guidanceFor(cents);
  if(kind==='waiting') return 'Toca una cuerda para ver tu posición.';
  if(kind==='check') return 'Muy lejos: comprueba la cuerda y escucha la referencia.';
  if(kind==='tuned') return 'Estás en la zona correcta.';
  return Math.abs(cents)<=15?'¡Ya casi! Ajusta muy poquito.':'Ajusta poco a poco y vuelve a tocar.';
}
