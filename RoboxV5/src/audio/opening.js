// Stereo sound design for the cold open. Times are shared with the camera cuts.
export const STRIKE=4.34, HEART=6.36, PERIOD=1.42, END=12.8;
const TAU=2*Math.PI;
export function renderOpening(ctx) {
  const hz=32000, frames=Math.ceil(hz*END);
  const buffer=ctx.createBuffer(2,frames,hz);
  const left=buffer.getChannelData(0), right=buffer.getChannelData(1);
  let seed=2301;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1;

  function layer(time,seconds,pan,fn) {
    const L=Math.sqrt((1-pan)/2),R=Math.sqrt((1+pan)/2);
    const start=Math.round(time*hz),len=Math.min(frames-start,Math.floor(seconds*hz));
    for(let i=0;i<len;i++) {
      const v=fn(i/hz,i/len)*Math.min(1,i/24,(len-i)/180);
      left[start+i]+=L*v;
      right[start+i]+=R*v;
    }
  }
  // Filtered airflow and a motor with slightly slipping bearings.
  for(const side of [-1,1]) {
    let air=0,rumble=0;
    layer(0,END,side,(t)=>{
      air+=.06*(noise()-air);
      rumble+=.013*(air-rumble);
      const room=.72+.18*Math.sin(t*1.4+side);
      const duck=t>STRIKE+.28 && t<HEART ? .15:1;
      return duck*room*(.21*air+.69*rumble+.05*Math.sin(TAU*49.85*t+side*.31)
        +.028*Math.sin(TAU*99.81*t+.4*Math.sin(t))+.021*Math.sin(TAU*151*t));
    });
  }
  function metal(at,base,strength,pan) {
    // Inharmonic resonances decay at different rates.
    for(const [ratio,life] of [[1,.36],[1.58,.48],[2.72,.24],[4.36,.16],[6.9,.08]]) {
      layer(at,life*5,pan,t=>strength*Math.exp(-t/life)*Math.sin(TAU*base*ratio*t)/Math.sqrt(ratio));
    }
    layer(at,.056,pan,t=>noise()*strength*2.4*Math.exp(-t*80));
  }
  function arc(at,energy,pan,count) {
    for(let j=0;j<count;j++) {
      let lp=0;
      const hit=energy*(.62+.36*noise());
      layer(at+j*.029+.011*noise(),.065,pan,t=>{
        const n=noise();
        lp+=.32*(n-lp);
        return hit*(n-lp)*Math.exp(-t*80);
      });
    }
  }
  metal(.47,284,.105,-.71);
  metal(.79,419,.05,-.49);
  metal(1.64,128,.09,.33);
  arc(1.19,.21,-.45,4);
  arc(2.76,.35,.65,6);
  arc(3.55,.28,.44,3);
  arc(4.03,.38,.33,5);
  // Charge rises into the contact, then drops to the sub-bass thud and ringing shell.
  layer(2.35,1.99,.36,(t,q)=>q*q*(.11*Math.sin(TAU*(88*t+32*t*t))+.09*noise()));
  arc(STRIKE,.95,.17,16);
  arc(STRIKE+.46,.41,-.12,12);
  metal(STRIKE+.02,179,.25,-.1);
  layer(STRIKE,.84,0,t=>.98*Math.exp(-t*6)*Math.sin(TAU*(43*t+6*(1-Math.exp(-20*t)))));
  layer(STRIKE,1.71,0,t=>.06*Math.exp(-1.65*t)*Math.sin(TAU*2150*t));
  for(let i=0;i<8;i++) metal(STRIKE+.26+i*.078,520+i*61,.045/(1+i*.3),noise()*.84);
  // Two separate valve transients. The upper harmonic carries the pulse on phone speakers.
  for(let n=0;n<5;n++) {
    const at=HEART+PERIOD*n;
    for(const [lag,amp,base] of [[0,.84,53],[.213,.56,68]]) {
      let low=0;
      layer(at+lag,.61,0,t=>{
        low+=.036*(noise()-low);
        const phase=TAU*(base*t+1.85*(1-Math.exp(-28*t)));
        return amp*Math.exp(-t*9)*(Math.sin(phase)+.37*Math.sin(phase*2)+.23*Math.sin(phase*3)+low*1.3);
      });
    }
  }
  layer(HEART+.24,5.9,0,(t,q)=>Math.min(t*.7,1)*(.08*Math.sin(TAU*(55*t+2*q*q))+.047*Math.sin(TAU*110*t)));
  for(const [at,len,pan] of [[7.01,.34,-.45],[8.36,.64,-.23],[9.3,.75,.28]]) {
    layer(at,len,pan,(t,q)=>Math.sin(Math.PI*q)*(.035*noise()+.095*Math.sin(TAU*(325*t-93*t*q))+.05*Math.sin(TAU*104*t)));
    metal(at+len,127,.082,pan);
  }
  // Cross-channel early reflections and a subdued late industrial tail.
  for(const [ms,g] of [[37,.17],[71,.15],[113,.13],[193,.09],[311,.062]]) {
    const d=Math.floor(ms*hz);
    let l=0,r=0;
    for(let i=d+41;i<frames;i++) {
      l+=.28*(right[i-d]-l); r+=.26*(left[i-d-41]-r);
      left[i]+=l*g; right[i]+=r*g;
    }
  }
  for(let i=0;i<frames;i++) {
    const fade=Math.min(1,i/(hz*.3),(frames-i)/(hz*.65));
    left[i]=fade*Math.tanh(left[i]*1.37);
    right[i]=fade*Math.tanh(right[i]*1.37);
  }
  return buffer;
}

