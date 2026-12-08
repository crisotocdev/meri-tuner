// Motor de detección de tono (YIN simplificado). No depende del navegador.
export const STRINGS = [
  { number: 6, note: 'E2', solfege: 'Mi', hz: 82.406889 },
  { number: 5, note: 'A2', solfege: 'La', hz: 110 },
  { number: 4, note: 'D3', solfege: 'Re', hz: 146.832384 },
  { number: 3, note: 'G3', solfege: 'Sol', hz: 195.997718 },
  { number: 2, note: 'B3', solfege: 'Si', hz: 246.941651 },
  { number: 1, note: 'E4', solfege: 'Mi', hz: 329.627557 },
];
export function centsBetween(hz, target) { return 1200 * Math.log2(hz / target); }
export function nearestString(hz) {
  return STRINGS.reduce((best, string) => Math.abs(centsBetween(hz, string.hz)) < Math.abs(centsBetween(hz, best.hz)) ? string : best);
}
export function noteFromHz(hz) {
  const midi = Math.round(69 + 12 * Math.log2(hz / 440));
  const names = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  return names[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}
export function detectPitch(samples, sampleRate, {minHz=55,maxHz=550,threshold=.12,minRms=.006}={}) {
  if (!samples.length || !Number.isFinite(sampleRate) || sampleRate <= 0) return null;
  // Promediar muestras adyacentes reduce trabajo y suaviza ruido de alta frecuencia.
  const factor = Math.max(1, Math.floor(sampleRate / 12000));
  const rate = sampleRate / factor;
  const n = Math.floor(samples.length / factor);
  const x = new Float32Array(n);
  let mean = 0;
  for (let i=0;i<n;i++) {
    let v=0; for(let k=0;k<factor;k++) v+=samples[i*factor+k];
    x[i]=v/factor; mean+=x[i];
  }
  mean/=n;
  let power=0;
  for(let i=0;i<n;i++){x[i]-=mean;power+=x[i]*x[i];}
  if(Math.sqrt(power/n)<minRms) return null;
  const minLag = Math.max(2,Math.floor(rate/maxHz));
  const maxLag = Math.min(Math.ceil(rate/minHz),Math.floor(n/2)-1);
  if(maxLag<=minLag) return null;
  const window = n-maxLag-1;
  const d = new Float32Array(maxLag+2);
  let running=0;
  d[0]=1;
  for(let lag=1;lag<=maxLag+1;lag++){
    let sum=0;
    for(let i=0;i<window;i++){const delta=x[i]-x[i+lag];sum+=delta*delta;}
    running+=sum;
    d[lag]=running>0?sum*lag/running:1;
  }
  let lag=minLag;
  while(lag<=maxLag && d[lag]>=threshold) lag++;
  if(lag>maxLag) return null;
  while(lag<maxLag && d[lag+1]<d[lag]) lag++;
  // Interpolación parabólica: estima el período con precisión submuestra.
  const left=d[lag-1],middle=d[lag],right=d[lag+1];
  const denominator=2*(left-2*middle+right);
  const offset=denominator===0?0:Math.max(-.5,Math.min(.5,(left-right)/denominator));
  const hz=rate/(lag+offset);
  return hz>=minHz && hz<=maxHz ? {hz,confidence:1-middle} : null;
}
