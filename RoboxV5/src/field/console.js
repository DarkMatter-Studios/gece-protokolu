import {jobs,labels,testProgram} from './program.js';
import {applyProgram} from './state.js';
import tr from './tr.json' with {type:'json'};
import {audio} from '../audio/audio.js';
const el=(tag,txt,cls='')=>{
 const n=document.createElement(tag);n.className=cls;n.textContent=txt;return n;
};
const button=(label,fn,cl='')=>{
 const n=el('button',label,cl);n.onclick=fn;return n;
};

// Pointer capture handles touch and mouse identically. A tap remains a valid alternative.
function wireDrag(board,chain,move){
 let drag;
 function clear(){
   drag?.ghost?.remove();
   board.querySelectorAll('.moving,.insert-before,.insert-after').forEach(n=>n.classList.remove('moving','insert-before','insert-after'));
   chain.classList.remove('drop-ready');
   drag=null;
 }
 function hover(e){
   const d=drag;
   if(!d||e.pointerId!==d.id)return;
   if(!d.ghost){
     if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;
     d.ghost=el('div',labels[d.key],'program-ghost');
     board.append(d.ghost);d.node.classList.add('moving');
   }
   const {clientX:x,clientY:y}=e;
   d.ghost.style.left=x+'px';d.ghost.style.top=y+'px';
   const r=chain.getBoundingClientRect();
   const over=x>=r.left-6&&x<=r.right+6&&y>=r.top-8&&y<=r.bottom+8;
   chain.classList.toggle('drop-ready',over);
   const rows=[...chain.querySelectorAll('.chosen')];
   rows.forEach(n=>n.classList.remove('insert-before','insert-after'));
   d.index=-1;
   if(!over)return;
   d.index=rows.findIndex(n=>{const b=n.getBoundingClientRect();return y<b.top+b.height/2});
   if(d.index===-1){
     d.index=rows.length;
     rows.at(-1)?.classList.add('insert-after');
   }else rows[d.index].classList.add('insert-before');
 }
 board.onpointerdown=e=>{
   const n=e.target.closest('button[data-key],button[data-index]');
   if(drag||!n||n.disabled||e.button!==0||!e.isPrimary)return;
   const from=Number(n.dataset.index??-1);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,node:n,from,key:n.dataset.key||n.dataset.command};
   if(e.pointerType==='touch')e.preventDefault();
   n.setPointerCapture(e.pointerId);
 };
 board.onpointermove=hover;
 board.onpointerup=e=>{
   if(drag?.id!==e.pointerId)return;
   hover(e);
   const {node,ghost,key,index,from}=drag;
   clear();
   if(!ghost){
     if(e.pointerType==='touch'&&from<0){e.preventDefault();move(key,from,chain.querySelectorAll('.chosen').length);}
     return;
   }
   // Ignore only the synthetic click produced by this drag.
   const cancel=ev=>{if(ev.detail){ev.preventDefault();ev.stopImmediatePropagation();}};
   node.addEventListener('click',cancel,{capture:true,once:true});
   setTimeout(()=>node.removeEventListener('click',cancel,true),250);
   if(index>=0)move(key,from,index);
 };
 board.onpointercancel=board.onlostpointercapture=e=>{if(e.pointerId===drag?.id)clear();};
 return clear;
}

export function programPanel(game,id,editing=false){
 const job=jobs[id],s=game.s,p=[...(s.programs[id]||[])];
 const high=id==='high',limit=job.solution.length;
 const failures=game.failures??={};
 let attempts=failures[id]||0,busy=false,passed=false;
 const panel=game.panel('DENETİM   /   DÜNYA DURDU',job.title,job.task);
 panel.classList.add('program-panel');
 const columns=el('div','','program-cols'),choices=el('div','','program-bank'),chain=el('div','','program-chain');
 const output=el('div','','results'),status=el('p','','test-status');
 status.setAttribute('aria-live','polite');
 const actions=el('div','','f-actions');
 const undo=button('Geri al',()=>{p.pop();refresh()});
 const hint=button('İpucu',()=>{guide(attempts>=1);hint.textContent='İpucu';});
 const run=button('Test et',test,'primary');
 const skip=button('Testi geç',()=>{
   if(busy||passed||attempts<3)return;
   p.splice(0,p.length,...job.solution);
   refresh();finish(true);
 },'skip-test');
 const exit=button('Geri',()=>{cancelDrag();game.resume()});
 const resume=button(tr.ability_resume_button,()=>game.resume(),'primary');
 actions.append(exit,undo,hint,skip,run,resume);
 columns.append(choices,chain);panel.append(columns,output,status,actions);
 if(high){
   const rules=el('details','');rules.append(el('summary','Test nasıl çalışır?'));
   for(const v of ['Aynı program iki farklı ısıda çalışır. Çıkış %70 ve ısı 70 ya da altında üç adım kalmalı.',tr.reactor70_scenario64,tr.reactor70_scenario79,tr.reactor70_ramp_rule,tr.reactor70_heat_rule,tr.reactor70_stop_rule])rules.append(el('p',v));
   panel.append(rules);
 }
 const cancelDrag=wireDrag(columns,chain,move);
 function move(key,from,to){
   if(busy||passed)return;
   if(from>=0){p.splice(from,1);if(from<to)to--;}
   else if(p.includes(key)||p.length>=limit)return;
   p.splice(to,0,key);
   audio.playSnap();refresh();
 }
 function guide(detailed){
   const list=job.solution.map((k,i)=>(i+1)+'. '+labels[k]).join('  →  ');
   status.textContent=detailed?'Örnek sıra  •  '+list:job.hint;
   status.classList.add('guiding');
   if(detailed)for(const n of choices.querySelectorAll('button')){
     const j=job.solution.indexOf(n.dataset.key);
     n.firstChild.textContent=j<0?'–':String(j+1);
   }
 }
 function refresh(){
   cancelDrag();
   choices.replaceChildren(el('small','BLOKLAR'));
   chain.replaceChildren(el('small',(high?'HER ADIMDA':'PROGRAM')+'  ·  '+p.length+'/'+limit));
   for(const k of job.palette||job.keys){
     const item=button('',()=>move(k,-1,p.length));
     item.append(el('i','⠿'),el('span',labels[k]));
     item.dataset.key=k;item.disabled=p.includes(k)||p.length>=limit;choices.append(item);
   }
   p.forEach((k,i)=>{
     const row=el('div','','chosen');
     const drag=button('',()=>{},'placed-block');
     drag.dataset.index=i;drag.dataset.command=k;
     drag.title='Taşı veya ↑ ↓ ile sırala';
     drag.append(el('i',i+1),el('span',labels[k]));
     drag.onkeydown=e=>{
       const offset=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;
       if(!offset||!p[i+offset])return;
       e.preventDefault();move(k,i,i+(offset<0?-1:2));
       chain.querySelector('[data-index="'+(i+offset)+'"]').focus();
     };
     const remove=button('×',()=>{p.splice(i,1);refresh()},'remove-block');
     remove.setAttribute('aria-label',labels[k]+' bloğunu çıkar');
     row.append(drag,remove);chain.append(row);
   });
   for(let j=p.length;j<limit;j++)chain.append(el('div',j===p.length?'+  Buraya bırak':String(j+1),'empty-block'));
   status.className='test-status';
   status.textContent='Blokları sağa sürükle veya dokun. Sırayı değiştirmek için taşı.';
   output.replaceChildren();undo.disabled=!p.length;resume.hidden=true;
   skip.hidden=attempts<3;exit.hidden=!editing&&id==='arc';run.disabled=false;
   if(attempts)guide(attempts>=2);
 }
 function finish(assisted){
   if(!applyProgram(s,id,p))return false;
   if(id==='uplink')game.notify('Sığınak 07  /  “R–04, seni duyuyoruz. Işıklarını açık tut.”',9);
   if(high)game.notify(tr.reactor70_robox_success,4);
   if(id==='lock')game.toast=null;
   passed=true;delete failures[id];game.save();audio.playCollect();
   status.textContent=assisted?'Hazır program yüklendi. '+job.success:job.success;
   status.className='test-status passed';
   run.hidden=undo.hidden=hint.hidden=skip.hidden=exit.hidden=true;resume.hidden=false;
   columns.inert=true;resume.focus({preventScroll:true});
   return true;
 }
 async function test(){
   if(busy||passed)return;
   busy=true;cancelDrag();
   const result=testProgram(id,p);
   run.disabled=true;columns.inert=true;actions.querySelectorAll('button').forEach(n=>n.disabled=true);
   status.className='test-status';status.textContent='Program deneniyor…';output.replaceChildren();
   const wait=ms=>new Promise(r=>setTimeout(r,ms));
   const blocks=chain.querySelectorAll('.chosen');
   for(const [i,node] of blocks.entries()){
     node.classList.add('testing');audio.playTick();
     if(result.trace[i])status.textContent=result.trace[i];
     await wait(165);
     if(!panel.isConnected)return;
     node.classList.remove('testing');
   }
   if(high&&result.tests){
     const lines=result.tests.map(()=>output.appendChild(el('div','')));
     for(let i=0;i<8;i++){
       if(!result.tests.some(v=>v.rows[i]))break;
       result.tests.forEach((v,j)=>{
         const a=v.rows[i];if(!a)return;
         lines[j].textContent='Test '+(j+1)+'   ·   %'+a.output+'   ·   Isı '+a.heat+'   ·   '+a.streak+'/3';
       });
       await wait(180);
       if(!panel.isConnected)return;
     }
   }
   busy=false;columns.inert=false;actions.querySelectorAll('button').forEach(n=>n.disabled=false);
   if(!result.ok||!finish(false)){
     audio.playBonk();failures[id]=++attempts;skip.hidden=attempts<3;
     status.textContent=(result.error||'Bu denetimi bakım noktasında düzenleyebilirsin.')+' '+job.hint;
     if(attempts>=2)guide(true);
     undo.disabled=!p.length;run.textContent='Tekrar dene';
   }
   actions.scrollIntoView({block:'nearest'});
 }
 refresh();
}
