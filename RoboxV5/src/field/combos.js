// All timings are relative to the swing. Contact, trail, sound and pose
// reference the same move, including when a save resumes mid-animation.
export const ground=['cut','cross','rise','spin','cleave'];
export const aerial=['flip','cyclone','dive'];
export const styles={
 cut:    {label:'Yatay kesiş',time:.32,at:.47,reach:2.96,bonus:0,rate:1.13,tilt:.08,color:0x48ceff},
 cross:  {label:'Ters kesiş',time:.29,at:.44,reach:3.1,bonus:0,rate:1.29,tilt:-.58,color:0x77ffeb,reverse:true},
 rise:   {label:'Yükselen kesiş',time:.36,at:.5,reach:3.32,bonus:1,rate:.98,tilt:1.17,color:0x9096ff},
 spin:   {label:'Kasırga',time:.48,at:.5,reach:3.61,bonus:1,rate:.89,tilt:.1,color:0xffac43,round:true},
 cleave: {label:'Dikey bitiriş',time:.55,at:.57,reach:4.32,bonus:4,rate:.69,tilt:1.57,color:0xff5626,finisher:true},
 flip:   {label:'Takla kesişi',time:.46,at:.56,reach:3.48,bonus:1,rate:1.05,tilt:1.48,color:0x71e4ff},
 cyclone:{label:'Hava burgusu',time:.43,at:.48,reach:3.83,bonus:2,rate:.96,tilt:-.28,color:0xd793ff,round:true,reverse:true},
 dive:   {label:'Gök darbesi',time:.49,at:.55,reach:4.1,bonus:4,rate:.73,tilt:1.56,color:0xff8032,finisher:true}
};
const fists=['jab','hook','upper','backhand','hammer'];
const airFists=['airJab','airHook','plunge'];
export const isAirMove=mode=>aerial.includes(mode)||airFists.includes(mode);
export const fistThreshold=.65;
const fist=(label,time,reach,bonus,tilt,flags={})=>({
 label,time,at:.46,reach,bonus,rate:.35/time,tilt,color:0xffb55a,fist:true,...flags
});
Object.assign(styles,{
 jab:fist('Düz yumruk',.27,2.46,1,.04),
 hook:fist('Kroşe',.32,2.7,1,-.22,{reverse:true}),
 upper:fist('Aparkat',.36,2.9,2,1.38),
 backhand:fist('Döner yumruk',.43,3.1,2,.24,{round:true,reverse:true}),
 hammer:fist('Çekiç darbesi',.5,3.3,5,1.49,{finisher:true,at:.54}),
 airJab:fist('Hava yumruğu',.39,2.8,2,.23),
 airHook:fist('Girdap',.42,3.2,3,.38,{round:true}),
 plunge:fist('Gök çekiç',.49,3.55,5,1.48,{finisher:true}),
 piston:fist('Basınçlı yumruk',.5,0,0,0,{blast:true,at:.38}),
 nova:fist('Tanrı yumruğu',.65,0,0,0,{blast:true,at:.39,color:0xff3018})
});
export const style=s=>styles[s.mode];
export const comboWindow=.59;
export function nextStyle(s,right=false){
 const air=s.jet||s.height>.02;
 const route=air?(right?airFists:aerial):(right?fists:ground);
 const step=s.chain>0&&style(s)&&air===isAirMove(s.mode)?(s.combo+1)%route.length:0;
 return {step,mode:route[step]};
}
export function spinAngle(s,p){
 const strike=style(s);
 if(!strike?.round)return 0;
 const t=Math.max(0,Math.min(1,(p-.09)/.8));
 return (strike.reverse?-1:1)*Math.PI*2*t*t*(3-2*t);
}
