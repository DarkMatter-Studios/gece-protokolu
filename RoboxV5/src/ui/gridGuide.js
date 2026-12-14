import {diagnose,challenges} from '../core/diagnostics.js';

export function gridGuide(state,editor,world){
  const compass=document.createElement('aside');
  compass.id='grid-compass';
  compass.setAttribute('aria-label','Harita yönleri ve koordinatlar');
  const dirs=['Doğu','Güney','Batı','Kuzey'];
  compass.innerHTML=`<div class="dial">
    <svg viewBox="-50 -50 100 100" aria-hidden="true">
      <circle r="46" fill="#100f11ea" stroke="#796763"/>
      <circle r="40" fill="none" stroke="#af9690" stroke-width="5" stroke-dasharray="1 9.47"/>
      <g class="axes">
        <path stroke="#ff8467" stroke-width="2" d="M-35 0H35m-6 -4 6 4-6 4M-29 -4l-6 4 6 4"/>
        <path stroke="#93def4" stroke-width="2" d="M0-35V35m-4-6 4 6 4-6M-4-29l4-6 4 6"/>
      </g>
      <circle r="15" fill="#25191b" stroke="#e2cbc1"/>
      <path class="needle" fill="#fff4dd" d="M11 0 -8 -7 -4 0 -8 7Z"/>
    </svg>
    ${dirs.map((d,i)=>'<span>'+d+' <b>'+['+X','+Y','−X','−Y'][i]+'</b></span>').join('')}
  </div><div class="coords"></div>`;
  document.body.append(compass);
  const labels=compass.querySelectorAll('span'),axes=compass.querySelector('.axes'),needle=compass.querySelector('.needle');
  const coord=compass.querySelector('.coords');
  let last='';
  world.drawCompass=camera=>{
    const w=state.world,m=camera.matrixWorld.elements;
    // The board's grid Y points along the scene's positive Z axis.
    const deg=Math.round(Math.atan2(-m[2],m[0])*180/Math.PI);
    const stamp=[deg,w.d,w.x,w.y].join('/');
    if(stamp===last)return;
    last=stamp;
    axes.setAttribute('transform','rotate('+deg+')');
    needle.setAttribute('transform','rotate('+(deg+w.d*90)+')');
    labels.forEach((el,i)=>{
      const theta=(deg+i*90)*Math.PI/180;
      el.style.left=50+35*Math.cos(theta)+'%';
      el.style.top=50+41*Math.sin(theta)+'%';
      el.classList.toggle('facing',i===w.d);
    });
    coord.textContent='X '+w.x+'   Y '+w.y+'   ·   '+dirs[w.d];
  };
  const bar=document.createElement('div');
  bar.id='grid-tests';bar.hidden=true;
  bar.innerHTML='<strong></strong><span></span><button type="button">Kodu sına</button>';
  document.querySelector('.scratch-split').before(bar);
  const status=bar.querySelector('span'),test=bar.querySelector('button');
  const dialog=document.createElement('dialog');
  dialog.id='grid-report';
  dialog.innerHTML=`<small></small><h2></h2><p></p><section></section><strong></strong>
    <p class="advice" hidden></p><footer><button type="button" id="grid-hint">İpucu al</button><button type="button" id="grid-close">Koduma dön</button></footer>`;
  document.body.append(dialog);
  const hint=dialog.querySelector('#grid-hint');
  const spec=()=>state.lessonIndex===null?challenges[state.world.i]:null;
  let hintIndex=0;
  function update(reset=false){
    const c=spec();
    bar.hidden=!c;
    if(reset){hintIndex=0;dialog.close();}
    if(!c)return;
    bar.firstElementChild.textContent=c.difficulty+' · '+c.title;
    status.textContent=c.cases.length+' test';
    bar.dataset.pass='';
  }
  function nextHint(){
    const c=spec();
    if(!c)return;
    const n=Math.min(hintIndex++,c.hints.length-1);
    return c.hints[n];
  }
  function check(open=false){
    const c=spec();
    if(!c)return;
    const result=diagnose(state.world.i,editor.program);
    const passed=result.checks.filter(o=>o.ok).length;
    status.textContent=result.ok?'✓ Hazır':passed===c.cases.length?'Dalları düzelt':passed+' / '+c.cases.length+' test';
    bar.dataset.pass=String(result.ok);
    if(!open)return result;
    dialog.querySelector('small').textContent='MODÜL '+(state.world.i+1)+'   /   '+c.difficulty;
    dialog.querySelector('h2').textContent=c.title+' · '+passed+'/'+c.cases.length;
    dialog.querySelector('p').textContent=c.rule+' Testler başlangıçtan çalışır. Konumun ve enerjin korunur.';
    const list=dialog.querySelector('section');list.replaceChildren();
    c.cases.forEach(([name],i)=>{
      const row=document.createElement('div'),line=document.createElement('span');
      const item=result.checks[i];row.dataset.pass=String(item?.ok);
      row.textContent=(item?.ok?'✓ ':item?'× ':'– ')+(i+1)+' · '+name;
      line.textContent=item?.message||'Kod tamamlanmadı.';
      row.append(line);list.append(row);
    });
    dialog.querySelector('strong').textContent=result.ok?'Kod hazır. Çalıştır ile Robox’u ilerlet.':result.problem;
    const advice=dialog.querySelector('.advice');
    advice.hidden=true;hint.hidden=result.ok;
    hint.textContent='İpucu al';
    hint.onclick=()=>{advice.textContent=nextHint();advice.hidden=false;hint.textContent=hintIndex<c.hints.length?'Bir ipucu daha':'Son ipucu';};
    dialog.querySelector('#grid-close').onclick=()=>dialog.close();
    const error=result.checks.find(o=>!o.ok)?.node;
    if(error)editor.setExecutionState(error,'!',true);else editor.clearExecutionState();
    dialog.showModal();dialog.scrollTop=0;
    return result;
  }
  test.onclick=()=>check(true);
  return {update,check,nextHint,lock:on=>{test.disabled=on;},spec};
}
