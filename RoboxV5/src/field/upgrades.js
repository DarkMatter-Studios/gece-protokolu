export const MAX_EB=50;
export const WAR_COOLDOWN=300;
export const rank=(s,key)=>s.mods?.[key]??0;
export const hull=s=>100+rank(s,'hull')*10;
export const chargeRate=s=>5.6+rank(s,'cell')*.4;
export const warTime=s=>120+rank(s,'war')*15;
export const cutRange=s=>4.9+rank(s,'skycut')*1.5;
export const ultimateCost=(s,k)=>Math.ceil((k==='quake'?85:55)/(1+.12*rank(s,k)));
// Crossing the gate once permanently unlocks the field kit for this save.
// A checkpoint can start directly outside, before its first simulation tick.
export const fieldKit=s=>s.active&&s.phase==='end'&&(s.arrived||s.z< -43);
export const isWar=s=>fieldKit(s)&&s.time<s.warEnd;
export const fieldCommands=new Set(['war','jet','heal','skycut','quake','descend']);
export function enforceKit(s){
 if(fieldKit(s))return;
 if(s.jet){s.jet=false;s.height=s.vy=0;}
 s.liftoff=false;s.ultimate=null;s.queued=null;s.warReady=s.warEnd=0;
 s.shield=s.medic=0;
 if(s.scars?.some(a=>a.kind!=='piston'))s.scars=s.scars.filter(a=>a.kind==='piston');
 if(s.mode==='nova')s.mode='piston';
 s.ringSwing=false;
 if(s.level>1)s.level=1;
 if(s.charge>.78)s.charge=.78;
}
export const clock=sec=>Math.floor(Math.ceil(sec)/60)+':'+String(Math.ceil(sec)%60).padStart(2,'0');

export function choices(s){
 const robot=[
   ['hull','Zırh','Azami can +10  ·  Gövdeyi tamamen onar'],
   ['blade','Mitril','Normal saldırı ve dalga hasarı +1'],
   ['cell','Reaktör','Saniyelik dolum +%0,4']
 ];
 const advanced=[
   ['skycut','Dikey kesiş','Her iki yana +1,5 m hasar alanı'],
   ['quake','Yer kıran','Darbe sonrası +0,5 sn koruma'],
   ['war','Savaş Tanrısı','+15 sn  ·  Yeni süre '+clock(warTime(s)+15)]
 ];
 return s.siege?.reward==='advanced'?advanced:robot;
}
export function upgrade(s,key){
 const w=s.siege;
 if(!w?.reward||!choices(s).some(([k])=>k===key))return false;
 s.mods??={};
 s.mods[key]=rank(s,key)+1;
 if(key==='hull')s.hp=hull(s);
 if(key==='war'&&isWar(s)){s.warEnd+=15;s.warReady+=15;}
 w.reward=w.reward==='robot'&&(w.wave-1)%20===0?'advanced':null;
 return true;
}
