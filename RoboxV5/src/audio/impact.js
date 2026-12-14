// Procedural stereo masters. The low end stays centred for mono speakers.
// Higher layers have independent timing, motion and early reflections.
import {pressureTime} from '../field/pressure.js';
export const impactLengths={gather:.64,skycut:6.28,horizon:5.88,rupture:7.32,ascend:2.34,ringShot:1.46,turbine:1.12};
export function renderImpact(name,rate=44100){
 const duration=impactLengths[name],length=Math.ceil(duration*rate);
 let seed=8376+name.charCodeAt(0)*373;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const L=new Float32Array(length),R=new Float32Array(length);
 // Exponential pitch slides, and band-limited noise through a damped resonator.
 function voice(t,d,gain,from,to,attack=.002,decay=5,pan=0,sweep=0,noise=false){
   const offset=Math.round(t*rate),n=Math.floor(d*rate);
   const step=Math.pow(to/from,1/n);
   let f=from,phase=0,lo=0,bp=0;
   for(let i=0;i<n&&offset+i<length;i++){
     const p=i/n;
     const env=Math.min(1,i/(rate*attack))*Math.exp(-decay*p)*Math.min(1,(1-p)*15);
     let value;
     if(noise){
       const k=Math.min(.84,f*6.2831853/rate);
       lo+=bp*k;bp+=k*(rand()*2-1-lo-.55*bp);
       value=bp;
     }else{
       phase+=f*6.2831853/rate;
       value=Math.sin(phase)+.14*Math.sin(2*phase)+.052*Math.sin(3*phase);
     }
     f*=step;
     const x=gain*env*value,balance=Math.max(-1,Math.min(1,pan+sweep*p));
     L[offset+i]+=x*Math.sqrt(1-balance);
     R[offset+i]+=x*Math.sqrt(1+balance);
   }
 }
 const air=(t,d,g,a,b,rise=.001,fall=5,pan=0,sweep=0)=>voice(t,d,g,a,b,rise,fall,pan,sweep,true);
 const slam=(t,power,base)=>{
   voice(t,.115,.64*power,248,base*1.4,.001,3.8);
   voice(t+.009,.71,.52*power,base*1.87,base*.76,.009,3.8);
   voice(t+.049,1.48,.38*power,base,base*.71,.042,4.7);
   air(t,.083,1.32*power,4950,310);
   air(t+.011,.32,1.61*power,870,86,.008);
   air(t+.037,1.16,1.31*power,338,68,.019,3.9);
 };
 const alloy=(t,f,power,pan)=>{
   for(const [i,h] of [1,1.49,2.06,2.74,4.39,6.17].entries()){
     const pitch=f*h;
     voice(t+i*.0007,1.91/(1+i*.31),power/(1+i*.74),pitch,pitch*.992,.0014,4.8,pan*(i%2?-.68:1));
   }
   air(t,.056,power*2,5110,750,.0005,5,pan);
 };
 const scatter=(t,span,count,g,stones=false)=>{
   for(let j=0;j<count;j++){
     const p=rand(),at=t+span*p,pan=(rand()-.5)*1.83;
     const hz=stones?120+rand()*564:1100+rand()*4390;
     const v=(.31+rand()*.69)*(1-.82*p)*g;
     air(at,.014+rand()*(stones?.17:.055),v,hz,hz*.43,.0004,4,pan);
     if(stones&&j%3===0){
       voice(at,.075,v*.26,hz*.8,hz*.34,.001,5,pan);
       air(at+.045+p*.08,.04,v*.52,hz*2,hz,.001,5,pan);
     }else if(!stones)voice(at,.013,v*.33,hz*1.45,hz*.21,.0004,4,pan);
   }
 };
 if(name==='gather'){
   // Leave a brief vacuum before the animation reaches the contact frame.
   voice(0,.51,.182,42,68,.27,.01);
   voice(.074,.445,.059,156,195,.35,.3);
   air(0,.5,.66,320,1200,.33,.35,-.76,1.5);
   air(.19,.324,.37,1890,6000,.29,.45,.59,-1.28);
   for(const side of [-1,1])voice(.1,.393,.046,310+side*14,316+side*2,.34,.27,side*.61);
   scatter(.21,.27,19,.19);
 }else if(name==='skycut'){
   // Hot metal, air splitting above the impact and a delayed thunder roll.
   slam(.028,1.03,57);alloy(.001,484,.248,-.43);
   air(0,.54,.91,5950,224,.017,3,-.6,1.44);
   voice(.008,.33,.19,1330,104,.006,5,.33);
   voice(.071,1.76,.13,878,853,.045,3.3,.57);
   alloy(.183,235,.16,.84);slam(.295,.48,48);
   for(const side of [-1,1])for(const [i,h] of [110,165,220,330,443,660].entries()){
     voice(.042+i*.017,3.21,.096/(1+i*.39),h*1.021+side,h+side*1.4,.145,3.91,.74*side);
   }
   scatter(.002,1.34,107,.39);scatter(.35,1.59,56,.56,true);
   air(.29,2.94,1.21,249,82,.13,4,-.3,.71);
 }else if(name==='horizon'||name==='ringShot'){
   const full=name==='horizon';
   const d=full?.64:.33;
   for(let i=0;i<3;i++){
     const dir=i%2?1:-1;
     air(.033*i,d,.67,393,4990,.084,2.1,.91*dir,-1.86*dir);
     air(.039*i+.05,d,.57,4810,93,.025,3,-.69*dir,1.43*dir);
     voice(.032*i,d,.14,677+i*83,51,.036,3,.66*dir,-1.32*dir);
   }
   slam(.079,full?1.12:.67,full?56:74);
   alloy(.063,full?328:617,full?.184:.115,.47);
   scatter(.094,full?1.12:.68,full?92:44,.28);
   if(full){
     slam(.196,.44,83);
     alloy(.264,603,.116,-.55);
     for(const side of [-1,1])voice(.25,2.56,.096,193+side*2,126,.06,4,side*.74);
     for(const side of [-1,1])air(.24+side*.028,1.93,.92,1251,125,.09,4,side*.79);
     scatter(.32,1.72,51,.58,true);
   }
 }else if(name==='rupture'){
   // Staggered ground failure and ricocheting rubble.
   slam(0,1.2,51);slam(.127,.71,67);slam(.43,.45,48);
   air(.022,1.73,1.56,1990,79,.023,3.72);
   for(const [t,f] of [[.68,91],[.83,72],[1.21,102],[1.99,89]])voice(t,1.33,.16,f,32,.043,5);
   air(1.16,2.88,1.1,330,58,.075,3.38);
   for(let j=0;j<7;j++){
     const t=.106+j*.153+rand()*.08;
     air(t,.63,1.16-j*.067,573,62,.004,4,(j%2?1:-1)*(.39+rand()*.49));
   }
   scatter(.044,2.52,164,.97,true);scatter(.047,1.7,86,.32);
   for(const side of [-1,1])air(.57,3.28,1.17,189,55,.14,3.5,.64*side);
 }else if(name==='ascend'){
   slam(.015,.85,61);scatter(0,1.65,98,.37);
   for(const [i,hz] of [82,123,164,247,330].entries())voice(.013*i,2.02,.175-i*.013,hz*.63,hz,.38,2.29,i%2?.41:-.41);
   air(.11,1.73,1.04,830,142,.09,3);
   alloy(.32,330,.151,.36);slam(.38,.69,54);
 }else if(name==='turbine'){
   voice(0,.81,.17,72,298,.094,2.74);
   air(0,.94,.96,360,1884,.085,3);
   air(.03,.75,.98,2212,202,.02,3.1);scatter(.02,.58,27,.21);
 }
 if(['skycut','rupture','horizon'].includes(name)){
   // The initial fracture snaps shut into a very brief vacuum. The air
   // pressure reaches the listener later, followed by broad terrain echoes.
   const quake=name==='rupture',vertical=name==='skycut';
   const arrival=pressureTime[name];
   for(let i=0;i<length;i++){
     const t=i/rate;
     const hush=Math.max(0,Math.min(1,(t-.072)/.067,(arrival-t)*95));
     const scale=(1-.948*hush)*(t<arrival?.82:.48);
     L[i]*=scale;R[i]*=scale;
   }
   const base=quake?43:vertical?49:54;
   const shock=arrival;
   slam(shock,1.37,base);
   air(shock,.17,1.12,6120,184,.0004,6.2);
   air(shock+.015,.88,2.39,1720,87,.017,3.7);
   voice(shock,.245,.51,133,base,.002,4.7);
   voice(shock+.037,1.67,.34,base*1.45,base*.68,.031,4.75);
   // Common sub layer plus audible second and third partials on small speakers.
   for(const [i,k] of [1,2.04,3.08].entries()){
     voice(shock+.011*i,3.61,.224/(1+.78*i),base*k,base*.63*k,.068,4.24);
   }
   // Long, evolving low-frequency roar. Interpolate the gust amplitude
   // separately from the noise so the aftershock breaks into rolling swells.
   const span=duration-shock;
   for(let ch=0;ch<3;ch++){
     let low=0,mid=0,top=0,dc=0,from=.73,to=1,cycle=0;
     const offset=Math.round((shock+ch*.012)*rate);
     const freq=ch===0?69:ch===1?168:221;
     for(let i=offset;i<length;i++){
       const t=(i-offset)/rate;
       const p=t/span;
       cycle+=(4+4*(1-p))/rate;
       if(cycle>1){cycle--;from=to;to=.44+rand()*.81;}
       const gust=from+(to-from)*cycle*cycle*(3-2*cycle);
       const source=rand()*2-1;
       const cutoff=6.283*freq/rate;
       low+=cutoff*(source-low);
       dc+=105/rate*(low-dc);
       mid+=cutoff*3.71*(source-mid);
       top+=cutoff*(4+14*Math.exp(-t*2.23))*(source-top);
       const swell=(low-dc)*3.86+(mid-low)*.87+(top-mid)*.54;
       const env=Math.min(1,t*67)*Math.exp(-p*3.53)*(1-p*p)*gust;
       const body=Math.tanh(swell*1.36)*env;
       L[i]+=body*(ch===0?.98:ch===1?.81:.19);
       R[i]+=body*(ch===0?.98:ch===2?.81:.19);
     }
   }
   for(let i=0;i<13;i++){
     const pan=(rand()-.5)*1.8,t=shock+.22+i*.216+rand()*.136;
     const amount=Math.exp(-.15*i);
     air(t,.42+rand()*.69,1.38*amount,543+rand()*459,84,.013,4.43,pan);
     air(t+.025,1.96,1.81*amount,198,48,.043,3.55,pan*.51);
     if(i%3===0)voice(t,.74,.21*amount,106,38,.015,5.19,pan*.38);
   }
   if(vertical){
     alloy(shock+.103,419,.19,.53);
     voice(shock+.058,3.3,.094,657,610,.029,4,-.43);
   }else if(!quake){
     air(shock+.081,1.22,1.33,2650,186,.17,3.7,.98,-2.3);
     voice(shock+.141,1.06,.18,209,46,.054,3.4,-.89,2.19);
   }else{
     slam(shock+.62,.63,45);
     slam(shock+1.14,.4,53);
   }
   scatter(shock+.21,3.52,quake?128:74,.58,true);
   scatter(shock+.14,1.4,62,.27);
   // The high metallic edge returns after the low, muffled pressure wave.
   for(let i=0;i<8;i++){
     const f=210+rand()*640;
     alloy(shock+.37+i*.203+rand()*.24,f,.071*(1-i*.108),i%2?.82:-.83);
   }
 }
 // Four diffuse delay lines with an orthogonal feedback matrix. Damping
 // shortens the high-frequency tail without smearing the initial transient.
 const lines=[.0371,.0479,.0617,.0803].map(d=>new Float32Array(Math.round(rate*d)));
 const lp=new Float32Array(4);
 const wet=name==='gather'?.036:.135;
 for(let i=0;i<length;i++){
   let sum=0;
   for(let j=0;j<4;j++){
     const line=lines[j];
     lp[j]+=.49*(line[i%line.length]-lp[j]);sum+=lp[j];
   }
   for(let j=0;j<4;j++){
     const line=lines[j];
     line[i%line.length]=(j%2?L[i]:R[i])+.763*(sum*.5-lp[j]);
   }
   const tail=.8*Math.min(1,(length-i)/(rate*.124));
   L[i]=tail*Math.tanh((L[i]+wet*(lp[0]+lp[2]))*.89);
   R[i]=tail*Math.tanh((R[i]+wet*(lp[1]+lp[3]))*.89);
 }
 return [L,R];
}
