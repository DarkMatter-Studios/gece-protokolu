import {fresh,validate,execute,act,sense,actions} from './engine.js';

export const challenges={
  2:{
    title:'Sağ bacak', difficulty:'Zor',
    rule:'Döngü içinde bir if koşulu hem doğru hem yanlış sonuç versin. Aynı kod iki düzende de parçayı takmalı.',
    cases:[
      ['Sandık iki kare ileride · pres aşağıda',{}],
      ['Sandık hemen önde · pres yukarıda',{box:[2,1],t:1}]
    ],
    hints:[
      'Sandığın nerede olduğunu ezberleme. İlk üç turda sandıkVarMı() ile itmek ve ilerlemek arasında karar ver.',
      'Döngüden sonra y += 1 ile güneye dönerek ilerle. Her komut presin durumunu değiştirir. Sensör okumak değiştirmez.',
      'for 3 içinde if sandıkVarMı() → it(), else → move(1). Ardından y += 1, if presAktifMi() → wait(), move(1), iki kez x += 1 ve parçaTak().'
    ]
  },
  3:{
    title:'Kafa modülü', difficulty:'Uzman',
    rule:'for içinde if, else if ve else dallarını çalıştır. Aynı kod üç düzende de parçayı takmalı.',
    cases:[
      ['Röle (2, 1) · güç kapalı',{}],
      ['Röle (2, 1) · güç açık · presler yukarıda',{power:true,t:1}],
      ['Röle (4, 3) · güç kapalı · presler yukarıda',{relay:[4,3],t:1}]
    ],
    hints:[
      'Her turda bir karar ver. Önce parça, röle, kapı ve presi kontrol et. Sonra yürümeyi ya da dönmeyi dene.',
      'Röle üzerindeysen iç içe bir if ile güçVarMı() kontrolü yap. Güç varsa ilerle, yoksa güçVer(). soldaYolVarMı() pres kapalıyken bile koridoru görür.',
      'for 3 içine for 8 koy. İç döngüde if parçadaMı() → parçaTak(). else if dallarını sırayla ekle. Röledeysen güce göre ilerle veya güç ver. Kilitli kapıyı aç. Aktif preste bekle. Ön boşsa ilerle. soldaYolVarMı() doğruysa sola dön. Son else ile sağa dön.'
    ]
  }
};

export function diagnose(index,program){
  const spec=challenges[index];
  if(!spec)return null;
  const checks=[];
  const tests=new Map();
  let problem='',sample=null;
  const reached=new Set();
  try{validate(program);}catch(e){return {ok:false,checks,problem:e.message};}
  for(const [name,patch] of spec.cases){
    const w={...fresh(index),...patch};
    let count=0,last=null,error='';
    try{
      for(const e of execute(program,w)){
        last=e;
        if(++count>700)throw new Error('700 adım sınırı aşıldı.');
        if(e.action){
          act(w,e.action,e.n.arg);
          if(w.done){sample??=e;break;}
        }else if(e.loopDepth&&e.label!=='Atlandı'){
          if(e.value)reached.add(e.n.k);
          if(e.n.k==='else')continue;
          const seen=tests.get(e.n)||new Set();
          seen.add(e.value);tests.set(e.n,seen);
        }
      }
      if(!w.done)error=sense(w,'part')?'Halkadasın. parçaTak() ekle.':'Program parçaya ulaşmadan bitti.';
    }catch(e){error=e.message;}
    const location='x='+w.x+' y='+w.y;
    const message=error?location+' · '+(last?.action?actions[last.action]+' · ':'')+error:w.t-(patch.t||0)+' komut';
    checks.push({name,ok:w.done,message,node:error?last?.n.id:null});
    if(error&&!problem)problem='Test '+checks.length+' · '+message;
  }
  if(!problem&&![...tests.values()].some(values=>values.size===2))
    problem='for içinde aynı koşul hem doğru hem yanlış sonuç vermeli.';
  if(!problem&&index===3){
    const missing=['if','else if','else'].filter(k=>!reached.has(k));
    if(missing.length)problem='for içinde şu dalları da çalıştırmalısın → '+missing.join(', ');
  }
  return {ok:!problem,problem,checks,sample};
}
