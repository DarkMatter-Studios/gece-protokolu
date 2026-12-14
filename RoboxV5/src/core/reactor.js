import {act} from './engine.js';

// Percent of nominal reactor output. One socket is reserved for the next module.
export function reaktor(w) {
  const n=w.i+Number(w.done);
  return {kapasite:[1,2,4,8,16][n], hiz:[.06,.11,.18,.28,.42][n],
    takili:n+1, sinir:Math.min(5,n+2)};
}

export function sarj(w,seconds) {
  const r=reaktor(w);
  w.charge=Math.min(r.kapasite,w.charge+Math.max(0,seconds)*r.hiz);
}

// Validate on a trial world so failed commands and low power never advance the press.
export function uygula(w,cmd,arg) {
  const next={...w};
  act(next,cmd,arg);
  const r=reaktor(w);
  if (next.done && r.takili>=r.sinir) throw Error('Modül sınırı doldu.');
  const cost=next.done ? .55 : ['push','pull'].includes(cmd) ? .46 :
    next.x!==w.x || next.y!==w.y ? [.30,.26,.24,.18][w.i] :
    ['wait','scan'].includes(cmd) ? 0 : .1;
  if (w.charge<cost) return (cost-w.charge)/r.hiz;
  Object.assign(w,next,{charge:w.charge-cost});
  return 0;
}
