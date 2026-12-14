import tr from './tr.json' with { type: 'json' };

// Each block transforms an isolated test state. The game only receives successful programs.
export const labels={
 branch:'if (sinyalVarMı())', transmit:'yanıtGönder()', listen:'kanalıDinle()',
 scan:'sensörüTara()', unlock:'kilidiAç()', match:'eşleşmeyiDoğrula(R-04)',
 cool:'soğutmayıAç()', read:'çıkışSensörü()', goal:'hedefiBağla(%20)', wrong:'hedefiBağla(%10)',
 energy:'if (enerji() >= 3)', dash:'arkAdımı()', always:'if (true)',
 hot:'if (ısı() >= 75) düşür(40)', warm:'if (ısı() >= 72) düşür(40)',
 add:'çıkışıArtır(10)', fast:'çıkışıArtır(20)', slow:'çıkışıArtır(5)', hold:'çıkışıKoru()'
};
export const jobs={
 uplink:{solution:['listen','branch','transmit'],title:'Sığınak 07',task:'Kanalı dinle. Sinyal gelirse yanıt gönder.',keys:['transmit','listen','branch'],hint:'Önce kanalı dinle. if bloğunun ardından yanıt gönder.',success:'“R–04, yerimizi buldular. Son tren çıkana dek bizi koru.” Savunma başlayacak.'},
 lock:{solution:['scan','match','unlock'],title:'01  /  Bakım kilidi',task:tr.sword_unlock_task,keys:['unlock','scan','match'],hint:'Önce kabzayı tara. Sonra R-04 kodunu doğrula. Kilidi en son aç.',success:tr.sword_unlock_success},
 power:{solution:['read','goal','cool'],title:'02  /  İlk çalışma profili',task:tr.sword_profile20_task,keys:['cool','goal','read','wrong'],hint:'Sensörü hedeften önce yerleştir. %20 hedefini seç ve soğutmayı ekle.',success:tr.sword_profile20_success},
 arc:{solution:['energy','dash'],title:tr.ability_arc_step_title,task:tr.ability_arc_step_task,keys:['dash','always','energy'],hint:'Önce en az 3 EB arayan koşulu kur. Sonra Ark Adımı’nı ekle.',success:tr.ability_arc_step_success},
 high:{solution:['cool','hot','add'],palette:['add','hot','cool'],title:tr.reactor70_title,task:'Soğutmayı aç. Isı yüksekse gücü düşür, sonra %70’e kadar artır.',keys:['add','hot','hold','cool','fast','warm','slow'],hint:tr.reactor70_hint+' Soğutmayı, sıcaklık koşulunu ve +10 artışı bağla.',success:tr.reactor70_success}
};

export function profile(program,initial){
 let heat=initial,output=40,streak=0,cooling=false;
 const rows=[];
 for(let i=1;i<=8;i++){
   let change=0,reduce=false;
   for(const k of program){
     if(k==='cool')cooling=true;
     if((k==='hot' && heat>=75)||(k==='warm' && heat>=72))reduce=true;
     if(k==='add')change+=10;
     if(k==='fast')change+=20;
     if(k==='slow')change+=5;
     if(k==='hold')change=0;
   }
   if(change>10)return {rows,error:tr.reactor70_ramp_error};
   output=reduce?40:Math.min(70,output+change);
   heat=Math.round((heat+output/10-(cooling?8:0))*10)/10;
   const before=streak;
   streak=output===70 && heat<=70?streak+1:0;
   rows.push({i,output,heat,streak,reset:before>0&&!streak});
   if(heat>=80)return {rows,error:tr.reactor70_overheat_error};
   if(streak===3)return {rows};
 }
 return {rows,error:tr.reactor70_timeout_error};
}
export function testProgram(id,p){
 const trace=[];
 const fail=error=>({ok:false,error,trace});
 const job=jobs[id];
 if(!job || !p.length || p.length>8 || p.some(k=>!job.keys.includes(k)))return fail('Çalışma alanına uygun bir blok ekle.');
 if(id==='uplink'){
   return job.solution.join()===p.join()?{ok:true,trace:['Dinleniyor','Sinyal bulundu','Yanıt gönderildi']}:fail('Kanal henüz açık değil.');
 }
 if(id==='high'){
   const tests=[64,79].map(start=>profile(p,start));
   const error=tests.find(t=>t.error)?.error;
   return {tests,ok:!error,error,trace};
 }
 let scan=false,match=false,opened=false,read=false,goal=0,guard=null;
 for(const k of p){
   if(k==='scan')scan=true;
   if(k==='match'){
     if(!scan)return fail('Önce kabza sensörünü tara.');
     match=true;
   }
   if(k==='unlock'){
     if(!match)return fail(tr.sword_unlock_error);
     opened=true;
   }
   if(k==='read')read=true;
   if(k==='goal'||k==='wrong'){
     if(!read)return fail('Hedefe bir çıkış sensörü bağla.');
     goal=k==='goal'?20:10;
   }
   if(k==='energy'||k==='always')guard=k;
   if(k==='dash'){
     if(!guard)return fail(tr.ability_arc_step_sensor_error);
     for(const eb of [2,4]){
       const runs=guard==='always'||eb>=3;
       trace.push(eb+' EB → '+(runs?'Ark Adımı':'bekle'));
       if(runs!==(eb>=3))return fail(tr.ability_arc_step_behavior_error);
     }
   }
   if(id==='lock')trace.push(opened?'Kilit açık':match?'R-04 eşleşti':'Sinyal alındı');
   if(id==='power')trace.push(k==='cool'?'Soğutma açık':goal?'Hedef %'+goal:'Çıkış okundu');
 }
 if(id==='lock'&&!opened)return fail('Kilit kapalı. Açma komutunu ekle.');
 if(id==='arc'&&!p.includes('dash'))return fail('Koşula Ark Adımı’nı bağla.');
 if(id==='power'){
   if(!p.includes('cool'))return fail(tr.sword_profile20_cooling_error);
   if(goal!==20)return fail(tr.sword_profile20_output_error);
   trace.push('%0 → %10 → %20');
 }
 return {ok:true,trace};
}
