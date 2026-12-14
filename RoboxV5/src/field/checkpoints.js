import {sectorById} from './land.js';
import {createField} from './state.js';
import {jobs} from './program.js';

export const checkpoints=[
 ['siege','07 · Savunma'],['arena','Dövüş alanı'],['frontier','Açık dünya'],['glass','Cam Ormanı'],['kiln','Cüruf Çukuru'],['ice','Donmuş Hat'],['crown','Kırık Taç'],['intro','İlk Atış'],['0','Sol kol'],['1','Sol bacak'],['2','Sağ bacak'],['3','Ayna'],
 ['memory','Hafıza'],['exit','Fabrika çıkışı'],['lock','Bakım kilidi'],['take','Kılıcı al'],
 ['power','%20 güç'],['ignite','Dönüşüm'],['wave0','İlk dövüş'],['arc','Ark Adımı'],
 ['wave1','İkili saldırı'],['wave2','Uzak saldırı'],['signal','Yardım sinyali'],['valley','İlk rota'],
 ['high','%70 testi'],['shelter','Sığınak geçidi']
];

export function checkpoint(id){
 const s=createField();
 if(id==='memory'||id==='exit')return {...s,phase:id};
 Object.assign(s,{phase:id,z:-2.48,opened:true,seen:true,doorTime:-1});
 if(id==='lock')return s;
 const done=key=>s.programs[key]=[...jobs[key].solution];
 done('lock');
 if(id==='take'||id==='power')return s;
 done('power');
 if(id==='ignite')return s;
 s.active=s.alarm=true;
 if(id==='arc')return s;
 if(id!=='wave0')done('arc');
 if(id==='arena')return {...s,phase:'battle',arena:true,delay:.35};
 if(/^wave[0-2]$/.test(id))return {...s,phase:'battle',wave:Number(id.at(-1)),delay:.3};
 s.wave=2;
 if(id==='signal')return s;
 Object.assign(s,{phase:'valley',z:-8.5,patrol:10});
 if(id==='valley')return s;
 Object.assign(s,{cool:true,relay:true,camp:true,link:true,first:'cool',x:2.12,z:-30.7});
 if(id==='high')return s;
 done('high');
 if(id==='siege')return {...s,phase:'end',age:4,x:-12,z:-275.6,network:{wind:true,array:true,foundry:true},arrived:true};
 if(sectorById[id]){
   const area=sectorById[id];
   return {...s,phase:'end',age:4,x:area.x,z:area.z+20,arrived:true};
 }
 if(id==='frontier')return {...s,phase:'end',age:4,x:0,z:-51};
 return {...s,x:0,z:-38.5};
}
