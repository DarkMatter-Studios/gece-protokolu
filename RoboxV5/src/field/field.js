import './field.css';
import {rotateOrbit} from './orbit.js';
import {style,isAirMove,fistThreshold,comboWindow} from './combos.js';
import {atlas} from './atlas.js';
import {region,biomes} from './regions.js';
import {sectorById} from './land.js';
import {altitude} from './threats.js';
import {RunControl} from './moves.js';
import {MAX_EB,fieldKit,fieldCommands,enforceKit,upgrade,choices,clock,hull,warTime,rank,isWar,ultimateCost} from './upgrades.js';
import {classes,shortCount} from './siege.js';
import {Drive,primeImpacts} from '../audio/drive.js';
import {playCue} from '../audio/combat.js';
import tr from './tr.json' with {type:'json'};
import {jobs} from './program.js';
import {programPanel} from './console.js';
import {FieldView} from './view.js';
import {audio} from '../audio/audio.js';
import {capacity,clamp,createField,distance,interact,locked,objective,prompt,recover,resolveMemory,sites,step,targets,valid} from './state.js';

import {storage} from '../core/storage.js';
export function readField(){
 try{const s=storage._read(storage.fieldKey);return valid(s)?s:null;}catch{return null;}
}
export function clearField(){try{storage.remove(storage.fieldKey);}catch{}}
const memories=[
 [0,'R–04',tr.memory_full_status],[8,'USTA',tr.memory_usta_first_step],
 [21,'USTA',tr.memory_usta_alarm],[31,'ROBOX',tr.memory_robox_stop_question],
 [36,'USTA',tr.memory_usta_hide_explanation],[42,'ROBOX',tr.memory_robox_consent],
 [47,'USTA',tr.memory_usta_rear_facility],[59,'ROBOX',tr.memory_robox_return]
];
const radio=[[0,'SİSTEM',tr.aid_signal_detected],[2.5,'ACİL KANAL  /  04',tr.aid_signal_fragment],[5,'ROBOX',tr.aid_robox_protocol],[7.5,'ROBOX',tr.aid_robox_uncertainty]];
const burst=[[0,'SİSTEM',tr.sword_profile20_success],[2.3,'SİSTEM',tr.sword_activation_status],[5.8,'MERKEZ AĞ',tr.alarm_prototype_detected],[7.1,'ROBOX',tr.alarm_robox_detected]];
function fx(kind,s,data){
 // Avoid stacking identical death transients over a single large impact.
 if(kind==='break'&&s.ultimate?.fired&&s.ultimate.t<.72)return;
 if(kind==='telegraph')return playCue(audio,'charged',0,data.cast.ult?.58:1.35);
 if(kind==='eruption')return playCue(audio,data.ult?'ringShot':'strike',0,data.ult?.67:.8);
 if(kind==='thump'){playCue(audio,'dash',.08,.64);return playCue(audio,'strike',0,.65);}
 if(kind==='detonate')return playCue(audio,'rupture',0,1.12);
 if(kind==='break'&&s.scars?.some(a=>a.kind==='nova'&&s.time-a.at<1))return;
 if(kind==='swing'&&style(s)?.fist)return playCue(audio,'swing',.26,style(s).rate*.82);
 if(kind==='arcTrail'&&style(s)?.fist)return playCue(audio,'land',.16,style(s).finisher?.72:1.13);
 if(kind==='rush')return playCue(audio,'dash',0,.71);
 if(kind==='stomp')return playCue(audio,'land',0,.56);
 if(kind==='overload')return playCue(audio,'ascend');
 if(kind==='ultimate')return playCue(audio,'gather');
 if(kind==='takeoff')return playCue(audio,'turbine');
 if(kind==='slice'&&s.level>0)return playCue(audio,'ringShot',0,[1,1.23,1.1,1][s.level]);
 if(kind==='charged')return playCue(audio,'charged',0,s.charge>2?1.26:s.charge>1.4?1.05:.82);
 const swing=kind==='swing';
 if(kind==='arcTrail'){
   if(style(s)?.finisher)playCue(audio,'slice',0,.72);
   else if(style(s)?.round)playCue(audio,'flip',.42,1.26);
   return;
 }
 const pan=swing?(s.combo===1?.33:-.33):Number.isFinite(data?.x)?clamp(((data.x-s.x)*Math.cos(s.cam)-(data.z-s.z)*Math.sin(s.cam))*.22,-.73,.73):0;
 const rate=swing?(style(s)?.rate??1):1;
 if(playCue(audio,swing&&s.mode==='flip'?'flip':kind,pan,rate))return;
 if(kind==='cooloff')playCue(audio,'pulse',0,.58);
 if(kind==='restore')playCue(audio,'equip',.4,1.32);
 const v=audio.prefs.sfx;
 const tone=(a,b,d,g=.2,offset=0,type='sine')=>audio._tone(a,b,d,g*v,type,offset);
 const noise=(f,g=.19,offset=0)=>audio._noiseBurst(f,1.25,.16,g*v,offset);
 if(kind==='door'){tone(58,148,1.35,.28,0,'triangle');noise(440);noise(1250,.24,.32);tone(227,54,.44,.3,.48);}
 if(kind==='alarm'){for(let i=0;i<3;i++){tone(368,682,.52,.17,i*.72,'triangle');tone(184,341,.52,.15,i*.72);}}
 if(kind==='warn'||kind==='fire'){tone(616,kind==='fire'?133:917,.28,.16,0,'triangle');}
 if(kind==='radio'){for(let i=0;i<5;i++){noise(1850,.1,i*.22);tone(770,770,.14,.12,i*.22);}}
 if(kind==='sky'){for(let i=0;i<5;i++)noise(370,.07,i*.12);}
}
const touch=()=>matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&!matchMedia('(pointer:fine)').matches;
const small=()=>innerHeight>innerWidth;
const lockedMessage='Savaş Tanrısı, jet, onarım, ileri şarj ve ultimate’ler Kül Ovası’na çıkınca açılır.';
const directions=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
const html=`
 <div class="field-play">
  <div class="field-vitals"><strong>R–04</strong><span id="f-hp"></span><span id="f-eb"></span><span id="f-power"></span><span id="f-heat"></span><span id="f-fuel"></span></div>
  <div class="field-task"></div>
  <button class="f-pause" aria-label="Duraklat">Ⅱ</button>
  <div class="field-markers"></div>
  <div class="field-sub"></div>
  <div class="field-help"></div>
  <div class="f-joystick"><i></i></div>
  <button data-act="war" class="f-war"></button>
  <div class="f-powers">
   <button data-act="heal">Onar</button>
   <button data-act="jet">Uç</button>
   <button data-act="skycut">Dikey<br>%55</button>
   <button data-act="quake">Yıkım<br>%85</button>
  </div>
  <div class="f-combo" hidden><strong></strong><span></span><i></i></div>
  <div class="f-charge" hidden><i></i><b></b></div>
  <div class="f-skills">
   <button data-act="descend" hidden>Alçal</button>
   <button data-act="jump">Zıpla</button>
   <button data-act="cast">Dalga</button>
   <button data-act="target" aria-label="Düşman işaretle">◎</button>
   <button data-act="arc">Ark</button>
   <button data-act="dodge">Kaç</button>
   <button data-act="fist">Yumruk</button>
   <button data-act="attack">Vur</button>
  </div>
  <button class="f-use"></button>
 </div>
 <div class="field-film"><span class="film-place"></span><button class="f-skip">Atla »</button><div class="film-copy"><small></small><strong></strong></div></div>
 <div class="field-overlay" hidden></div>
`;
export class FieldGame {
 constructor(world,exit){
   this.drive=new Drive(audio);
   this.world=world;this.exit=exit;
   const root=this.root=document.createElement('section');
   root.id='field';root.innerHTML=html;root.hidden=true;document.body.append(root);
   this.$=sel=>root.querySelector(sel);
   this.mobile=touch();root.classList.toggle('touch',this.mobile);
   this.ui=this.$('.field-overlay');
   this.keys=new Set();this.runControl=new RunControl();
   this.liftKeys=new Map();this.bind();
 }
 enter(saved){
   this.s=Object.assign(createField(),saved);
   if(saved&&!saved.energyCap)this.s.eb=Math.min(MAX_EB,saved.eb+MAX_EB-16);
   enforceKit(this.s);this.failures={};
   this.tick=0;this.toast=null;this.cue=null;this.target=null;this.nextSpeech=0;
   this.frozen=null;
   this.reset();
   primeImpacts(audio);
   this.view??=new FieldView(this.world);
   this.view.attach();
   this.world.fieldFrame=dt=>this.frame(dt);
   this.root.hidden=false;
   document.body.dataset.sequence='field';
   this.ui.hidden=true;this.ui.replaceChildren();
   this.live=true;this.save();
   if(this.s.hp<=0)this.event('down');
   else if(this.s.siege?.reward)this.workshop();
   else if(this.s.phase==='arc')programPanel(this,'arc');
   else if(this.s.phase!=='memory')this.ready(false);
   this.frame(0);
 }
 leave(toMenu=true){
   this.releaseMouse();this.reset();this.save();this.live=false;this.root.hidden=true;
   this.ui.replaceChildren();this.view.detach();this.world.fieldFrame=null;
   delete document.body.dataset.sequence;if(toMenu)this.exit();
 }
 save(){
   if(storage._write(storage.fieldKey,this.s))return true;
   this.notify('Tarayıcı kayda izin vermedi.',4);return false;
 }
 reset(){
   this.drive.stop();
   this.hold=this.fist=null;if(this.s)this.s.charge=this.s.fistCharge=0;
   this.runControl.reset();this.keys.clear();this.liftKeys.clear();this.stick=null;this.look=null;this.input={};this.jx=this.jz=0;
   this.$('.f-joystick i').style.transform='';
 }
 captureMouse(){
   const canvas=this.world.renderer.domElement;
   if(!this.live||this.mobile||!this.ui.hidden||this.s.phase==='memory'||document.pointerLockElement||this.requesting)return;
   if(!canvas.requestPointerLock){this.dragOnly=true;return;}
   this.requesting=true;
   const denied=()=>{this.requesting=false;this.dragOnly=true;};
   try{canvas.requestPointerLock()?.catch(denied);}catch{denied();}
 }
 releaseMouse(){
   if(document.pointerLockElement===this.world.renderer.domElement)document.exitPointerLock();
 }
 rotate(dx,dy,factor){
   rotateOrbit(this.s,dx*factor,dy*factor*.86);
 }
 get playing(){return this.live&&this.ui.hidden&&!locked(this.s)&&!this.s.grace;}
 bind(){
   const root=this.root;
   this.$('.f-skip').onclick=()=>{if(this.s.phase==='memory'&&this.ui.hidden){resolveMemory(this.s,true);this.ready(true);}};
   this.$('.field-task').onclick=()=>{if(this.playing&&fieldKit(this.s))atlas(this);};
   this.$('.f-pause').onclick=()=>this.pause();
   this.$('.f-use').onclick=()=>this.action('use');
   const press=e=>{
     if(!this.playing||!this.s.active)return;
     this.action('attack');this.hold=e.pointerId??'key';
   };
   const punch=id=>{
     if(!this.playing||!this.s.active||this.fist!==null)return;
     this.fist=id;
   };
   const releasePunch=(id,cancel=false)=>{
     if(this.fist!==id)return;
     this.fist=null;
     if(cancel)this.s.fistCharge=0;
     else this.action('fist');
   };
   for(const btn of root.querySelectorAll('[data-act]'))btn.onpointerdown=e=>{
     e.preventDefault();
     if(btn.dataset.act==='attack'){btn.setPointerCapture(e.pointerId);press(e);}
     else if(btn.dataset.act==='fist'){btn.setPointerCapture(e.pointerId);punch(e.pointerId);}
     else if(this.s.jet&&['jump','descend'].includes(btn.dataset.act)){
       if(!this.playing)return;
       btn.setPointerCapture(e.pointerId);
       this.liftKeys.set(e.pointerId,btn.dataset.act==='jump'?1:-1);
       btn.onlostpointercapture=ev=>this.liftKeys.delete(ev.pointerId);
     }else if(btn.dataset.act==='dodge'){
       if(!this.playing)return;
       btn.setPointerCapture(e.pointerId);
       this.runControl.press(e.pointerId,e.timeStamp);
     }else this.action(btn.dataset.act);
   };
   const lift=e=>{
     this.liftKeys.delete(e.pointerId);
     releasePunch(e.pointerId,e.type!=='pointerup');
     if(this.hold===e.pointerId)this.hold=null;
     if(this.runControl.release(e.pointerId,e.timeStamp,e.type!=='pointerup'))this.action('dodge');
   };
   this.$('[data-act=dodge]').onlostpointercapture=lift;
   window.addEventListener('pointerup',lift);
   window.addEventListener('pointercancel',lift);
   const stick=this.$('.f-joystick');
   stick.onpointerdown=e=>{
     if(!this.playing)return;
     stick.setPointerCapture(e.pointerId);this.stick=e.pointerId;stick.onpointermove(e);
   };
   stick.onpointermove=e=>{
     if(e.pointerId!==this.stick)return;
     const r=stick.getBoundingClientRect(),x=e.clientX-r.x-r.width/2,z=e.clientY-r.y-r.height/2;
     const max=r.width*.35,d=Math.max(max,Math.hypot(x,z));
     this.jx=x/d;this.jz=z/d;
     stick.firstElementChild.style.transform='translate('+max*this.jx+'px,'+max*this.jz+'px)';
   };
   stick.onlostpointercapture=stick.onpointerup=stick.onpointercancel=e=>{
     if(this.stick===e.pointerId){this.jx=this.jz=0;this.stick=null;stick.firstElementChild.style.transform='';}
   };
   const canvas=this.world.renderer.domElement;
   document.addEventListener('pointerlockchange',()=>{
     const hasMouse=document.pointerLockElement===canvas;
     this.requesting=false;
     this.captured=hasMouse;
     this.look=null;
     if(hasMouse){
       this.dragOnly=false;
       if(!this.live||!this.ui.hidden)this.releaseMouse();
     }else if(this.live && this.ui.hidden && !this.mobile){
       this.pause('Fare serbest bırakıldı.');
     }
   });
   document.addEventListener('pointerlockerror',()=>{this.dragOnly=true;this.requesting=false;});
   document.addEventListener('mousemove',e=>{
     if(this.captured&&this.playing)this.rotate(e.movementX,e.movementY,.0031);
   });
   canvas.addEventListener('contextmenu',e=>{if(this.live)e.preventDefault()});
   // Mouse events also fire for the second button in a chord.
   canvas.addEventListener('mousedown',e=>{
     if(this.mobile||!this.playing)return;
     if(e.button===2){e.preventDefault();punch('mouse');}
     if(e.button===0)press(e);
   });
   window.addEventListener('mouseup',e=>{
     if(e.button===2)releasePunch('mouse');
     if(e.button===0&&this.hold==='key')this.hold=null;
   });
   canvas.addEventListener('pointerdown',e=>{
     if(!this.playing)return;
     if(e.pointerType==='mouse'&&!this.mobile&&!this.captured&&!this.dragOnly){
       this.captureMouse();return;
     }
     if(e.pointerType==='mouse'&&(e.button===2||e.button===0&&!this.dragOnly))return;
     if(e.pointerType==='mouse'&&e.button===1){e.preventDefault();this.action('target');return;}
     if(this.captured)return;
     this.look={id:e.pointerId,x:e.clientX,y:e.clientY};
     canvas.setPointerCapture(e.pointerId);
   });
   canvas.addEventListener('pointermove',e=>{
     const l=this.look;
     if(!this.playing||l?.id!==e.pointerId)return;
     this.rotate(e.clientX-l.x,e.clientY-l.y,.008);
     l.x=e.clientX;l.y=e.clientY;
   });
   const release=e=>{if(this.look?.id===e.pointerId)this.look=null;};
   for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
   window.addEventListener('keydown',e=>{
     if(document.getElementById('test-picker')?.open||!this.live||e.ctrlKey||e.metaKey||e.altKey)return;
     if(this.ui.querySelector('.atlas')&&['KeyM','Escape'].includes(e.code)&&!e.repeat){this.resume();return;}
     if(this.playing&&e.code==='KeyM'&&fieldKit(this.s)&&!e.repeat){atlas(this);return;}
     if(e.code==='Escape'&&this.ui.hidden){this.pause();return;}
     if(!this.playing)return;
     if(e.code==='ShiftLeft'||e.code==='ShiftRight'){
       e.preventDefault();
       if(!e.repeat)this.runControl.press(e.code,e.timeStamp);
       return;
     }
     if(directions.includes(e.code)||e.code==='Space'||e.code==='KeyZ'){e.preventDefault();this.keys.add(e.code);}
     if(e.code==='KeyB'){if(!e.repeat)punch('key');return;}
     const cmd={KeyE:'use',Space:'jump',Digit1:'arc',Digit2:'cast',KeyH:'heal',KeyG:'jet',KeyV:'war',KeyX:'quake',KeyC:'skycut',Tab:'code',KeyF:'attack',KeyQ:'target',KeyR:'reset'}[e.code];
     if(cmd){e.preventDefault();if(!e.repeat){if(cmd==='attack')press(e);else this.action(cmd);}}
   });
   window.addEventListener('keyup',e=>{
     this.keys.delete(e.code);
     if(this.runControl.release(e.code,e.timeStamp))this.action('dodge');
     if(e.code==='KeyB')releasePunch('key');
     if(e.code==='KeyF'&&this.hold==='key')this.hold=null;
   });
   window.addEventListener('pagehide',()=>{if(this.live)this.save()});
   const interrupt=msg=>{
     if(!this.live)return;
     this.reset();this.save();
     if(!this.ui.hidden){
       if(this.welcome)this.ready(this.s.skip);
       return;
     }
     this.pause(msg);
   };
   matchMedia('(orientation:portrait)').addEventListener('change',()=>{if(this.mobile)interrupt(tr.control_orientation_pause);});
   document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt(tr.control_focus_pause);});
   window.addEventListener('blur',()=>interrupt(tr.control_focus_pause));
 }
 panel(tag,title,msg){
   this.reset();this.welcome=false;
   this.ui.scrollTop=0;this.ui.hidden=false;this.releaseMouse();this.ui.innerHTML='<section class="f-card" role="dialog" aria-modal="true"><small></small><h2></h2><p></p></section>';
   const p=this.ui.firstElementChild;
   p.children[0].textContent=tag;p.children[1].textContent=title;p.children[2].textContent=msg;
   return p;
 }
 button(label,fn,primary=false){
   const b=document.createElement('button');
   if(primary)b.className='primary';b.textContent=label;
   b.onclick=()=>{audio.unlock();audio.playTick();fn();};
   this.ui.firstElementChild.append(b);
 }
 resume(){
   const fromMap=!!this.ui.querySelector('.atlas');
   this.welcome=false;this.reset();this.ui.replaceChildren();this.ui.hidden=true;
   this.s.grace=fromMap?0:.52;this.save();this.captureMouse();
 }
 ready(summary){
   this.save();
   const s=this.s,rotate=this.mobile&&small()&&!s.portrait;
   this.panel('R–04   /   '+(s.phase==='exit'?tr.control_direct_unlocked:'Kayıttan devam'),
     rotate?tr.control_rotate_phone:this.mobile?(small()?tr.control_portrait_ready:tr.control_landscape_ready):s.phase==='exit'?'Arka tesise dön':objective(s)||'Devam et',
     (summary?tr.memory_skip_summary+' ':'')+(rotate?tr.control_portrait_help:s.phase==='exit'?(this.mobile?tr.control_move_mobile:tr.control_move_desktop+' Fareyle bak. Esc ile fareyi serbest bırak.'):this.mobile?'Sol çubukla yürü. Sağ tarafta sürükleyerek bak.':'WASD · Yürü    E · Etkileş    Fare · Bakış    Esc · Duraklat'));
   this.welcome=true;
   if(rotate)this.button(tr.control_portrait_option,()=>{s.portrait=true;this.ready(summary)});
   else this.button(tr.control_continue_button,()=>this.resume(),true);
   this.button('Ana menü',()=>this.leave());
 }
 workshop(){
   const s=this.s,advanced=s.siege.reward==='advanced';
   this.save();
   const card=this.panel('SIĞINAK 07   /   DALGA '+(s.siege.wave-1)+' TAMAMLANDI',
     advanced?'Özel yetenek seç':'Robox’u geliştir',
     advanced?'Bir yeteneği güçlendir. Her ultimate seviyesi reaktör maliyetini de düşürür.':'Bir modül seç. Geliştirmelerin sonraki dalgalarda korunur.');
   card.classList.add('workshop');
   for(const [key,name,desc] of choices(s)){
     this.button(name,()=>{
       if(!upgrade(s,key))return;
       if(s.siege.reward){this.workshop();return;}
       this.notify(name+'  ·  Seviye '+rank(s,key),2.3);this.resume();
     });
     const b=card.lastElementChild;b.dataset.mod=key;
     const info=document.createElement('span');
     info.textContent=desc;b.append(info);
     const level=document.createElement('b');level.textContent='Sv. '+(rank(s,key)+1);
     b.append(level);
   }
 }
 pause(reason){
   if(!this.live||!this.ui.hidden)return;
   this.save();const s=this.s;
   const kitHelp=!fieldKit(s)?lockedMessage:this.mobile?
     'Uç ile havalan. Yüksel ve Alçal ile irtifayı ayarla. İn ile jetleri kapat. Onar can yeniler. Savaş Tanrısı ile ultimate’ler bedelsiz.':
     'G · Jet   /   Boşluk · Yüksel   /   Z · Alçal   /   H · Onar   /   C · Dikey kesiş   /   X · Yer kıran   /   V · Savaş Tanrısı';
   this.panel('DARK MATTER STUDIOS   /   R–04','Duraklatıldı',reason||(this.mobile?'Sol çubukla yürü. Sağ tarafta sürükleyerek bak. Vur ve Yumruk tuşlarını karıştırarak yerde 5, havada 3 saldırı bağla. Basılı tutup bırak. Vur kesik dalgası, Yumruk basınç dalgası gönderir. Havada vurursan takla atarsın. Kaç’a dokunarak dash at, basılı tutarak koş. '+kitHelp:'WASD · Yürü   /   Fare · Bakış   /   E · Etkileşim   /   Sol tık veya F · Art arda vur (yerde 5, havada 3). Bitirici isabeti 18 ısı düşürür ve 2 enerji verir. Şarj için basılı tut   /   Boşluk · Zıpla   /   Havada vur · Takla   /   Shift basılı · Koş   /   Kısa Shift · Dash ve saldırı   /   Sağ tık veya B · Yumruk, basılı tut ve bırak · Basınç dalgası   /   Q · İşaretle   /   1 · Ark   /   2 · Dalga   /   R · Kamera   /   Tab · Kod   /   '+kitHelp));
   this.button('Devam et',()=>this.resume(),true);
   this.button('Kamerayı düzelt',()=>{s.cam=0;s.pitch=0;this.resume()});
   this.button(audio.prefs.master?'Sesi kapat':'Sesi aç',()=>{audio.toggleMute();this.ui.hidden=true;this.pause()});
   if(this.mobile)this.button(s.portrait?'Yatay yönlendirmeyi aç':tr.control_portrait_option,()=>{s.portrait=!s.portrait;this.ready(false)});
   this.button('Ana menü',()=>this.leave());
 }
 action(cmd){
   if(!this.playing)return;
   const s=this.s;
   if(fieldCommands.has(cmd)&&!fieldKit(s)){this.notify(lockedMessage,2.6);return;}
   if(cmd==='reset'){s.cam=0;s.pitch=0;return;}
   if(cmd==='target'){
     const idx=s.foes.findIndex(f=>f.id===this.target);
     this.target=s.foes[(idx+1)%s.foes.length]?.id;

   }else if(cmd==='use'||cmd==='code'){
     const id=prompt(s)?.[0];
     if(cmd==='code'&&!['power','lock','high','safe'].includes(id)){
       this.notify('Programlar güvenli bakım noktasında düzenlenir.');return;
     }
     if(!id)return;
     interact(s,(...a)=>this.event(...a));this.save();
    }else if(cmd==='dodge'||s.active&&(cmd!=='arc'||s.programs.arc))this.input[cmd]=true;
 }
 notify(text,duration=3){
   this.toast={text,until:this.s.time+duration};
 }
 event(kind,data){
   const s=this.s;
   fx(kind,s,data);
   if(kind==='swing'&&style(s)&&!style(s).blast)this.view.energy.sweep.start(s);
   if(kind==='dash'||kind==='thump'||kind==='detonate')this.view.impulse.start(s,kind,this.view.energy);
   if(kind==='arcTrail')this.view.energy.sweep.contact(s,this.view.energy);
   const message={arena:'Kılıç ve yumruğu karıştır. Yerde beş, havada üç hareket bağla. Kırmızı çizgiden yana kaç.',recovering:'Dalga yeniden doluyor.',sky:tr.factory_robox_sky,found:tr.sword_robox_found,
     inactive:tr.sword_robox_inactive,evade:tr.combat_dodge_opening,low:tr.combat_reserve_low,
     hot:tr.combat_heat_warning,cooling:tr.combat_cooling_ready,clear:tr.combat_wave_clear,
     fixed:'Soğutma hattı hazır. %35 çıkış sınırı açıldı. Isı daha hızlı düşecek.',
     offline:'Röle kapalı. Devriyeler artık konumumu alamıyor.',
     grid:'İletim modülü bağlı. %50 çıkış hazır. Üst profil için test gerekli.',
     routes:tr.aid_route_choice};
   if(message[kind])this.notify(message[kind],kind==='routes'?6:3);
   switch(kind){
     case 'encounter':this.notify(data.name+'  ·  Tehlike '+data.tier+'/4',2);break;
     case 'secured':this.notify(data.name+' temizlendi.  +25 gövde  ·  +%30 reaktör',4);this.save();break;
     case 'eruption':for(const p of data.zones)this.view.energy.impact(p.x,p.z,false);break;
     case 'stomp':this.view.energy.impact(data.x,data.z,false);break;
     case 'break':case 'strike':this.view.impact(data,s.time,kind==='break');break;
     case 'ready':this.ready(false);break;
     case 'denied':
       audio.playBonk();this.notify(tr.sword_robox_locked+' '+tr.sword_locked_status,6);break;
     case 'program':programPanel(this,data);break;
     case 'wave':this.notify(data===0?tr.battle_first_dodge_hint:data===2?tr.battle_first_ranged_hint:'İki yandan geliyorlar.  ·  Ark Adımı hazır.',4);break;
     case 'warn':
       if(s.time>this.nextSpeech&&(!this.toast||s.time>this.toast.until)){
         this.notify(data?tr.combat_ranged_attack:tr.combat_near_attack,1.3);this.nextSpeech=s.time+6;
       }break;
     case 'down':
       this.panel('GÖVDE   /   0','Bağlantı kesildi','Programların ve tamamladığın görevler korundu.');
       this.button('Yeniden dene',()=>{recover(s);this.resume()},true);this.button('Ana menü',()=>this.leave());break;
     case 'safe':
       this.panel('DARK MATTER STUDIOS  /  WOID DEWOFFLAN','Güvenli bakım', (s.camp?'Bölge bağlantısı kuruldu. İletim hattına giden kapı açıldı. ':'')+'Gövde ve enerji yenilendi. Kayıtlı programı düzenlemek için seç.');
       for(const id of Object.keys(s.programs))if(jobs[id])this.button(jobs[id].title,()=>programPanel(this,id,true));
       this.button('Kaydet ve devam et',()=>this.resume(),true);this.button('Ana menü',()=>this.leave());break;
     case 'takeoff':this.notify(this.mobile?'Yüksel ve Alçal ile irtifayı ayarla.':'Boşluk · Yüksel     Z · Alçal     Shift · İtki     G · İn',3);break;
     case 'overload':this.notify('Kılıcı şarj et · Yatay kesiş    Yumruğu şarj et · Tanrı yumruğu',3);this.save();break;
     case 'cooloff':this.notify('Reaktör soğuyor. Savaş Tanrısı 5 dakika sonra hazır.',3);break;
     case 'upgrade':this.workshop();break;
     case 'invasion':if(data)this.notify(data,6);this.save();break;
     case 'nextWave':this.notify('Çekirdekler sustu. Yeni dalga yaklaşıyor.',2.5);this.save();break;
     case 'reserve':this.notify('Reaktör doluyor. Jetleri kapatıp enerjiyi koru.',1.7);break;
     case 'restore':this.notify('Gövde onarıldı.',1.2);break;
     case 'rescued':
       this.save();
       this.panel('SIĞINAK 07   /   999','Son vagon','Raylardaki kırmızı ışıklar birer birer söndü. Telsizden aynı ses geldi. “Hepimiz geçtik, R–04. Şimdi sıra sende.”');
       this.button('Ovaya dön',()=>this.resume(),true);this.button('Ana menü',()=>this.leave());break;
     case 'frontier':this.save();this.notify('Kül Ovası  ·  Jet, onarım, ileri şarj ve Savaş Tanrısı açıldı. Dikey kesiş ve Yer kıran hazır.',5);break;
     case 'connected':this.notify(sites[data].msg+'  ·  Kayıt alındı.',6);audio.playCollect();this.save();break;
     case 'guards':this.notify(sites[data].name+'  /  Devriye yaklaşıyor.',3);break;
     case 'end':
       this.panel('SİNYAL  /  KAYNAK BELİRSİZ','Sığınak geçidi','“'+tr.aid_signal_fragment+'”   Geçit açıldı. Yayının canlı olup olmadığını hâlâ bilmiyorum.');
       this.button('Kül Ovası’na geç',()=>this.resume(),true);this.button('Ana menü',()=>this.leave());break;
     case 'door':this.notify('Çıkış açıldı. Eşiği geç.',1.5);break;
   }
   if(['ready','denied','down','sky','wave','clear','radio','routes','alarm','burst','inactive','end'].includes(kind))this.save();
 }
 frame(dt){
   if(!this.live)return;
   const s=this.s;
   const run=this.runControl.running(performance.now());
   const axis=(a,b)=>Number(this.keys.has(a)||this.keys.has(b));
   const mx=this.jx+axis('KeyD','ArrowRight')-axis('KeyA','ArrowLeft');
   const mz=this.jz+axis('KeyS','ArrowDown')-axis('KeyW','ArrowUp');
   let lift=axis('Space')-axis('KeyZ');
   for(const v of this.liftKeys.values())lift+=v;
   lift=clamp(lift,-1,1);
   const active=this.ui.hidden&&!document.getElementById('test-picker')?.open;
   if(this.target!=null&&!s.foes.some(f=>f.id===this.target))this.target=null;
   if(active){
     const wave=Math.floor(s.time/2.37);
     for(let left=dt;left>0&&this.ui.hidden;left-=1/60){
       step(s,Math.min(left,1/60),{...this.input,mx,mz,run,lift,hold:this.hold!==null,fistHold:this.fist!==null},(...a)=>this.event(...a));
       this.input={};
     }
     if(s.active&&Math.floor(s.time/2.37)!==wave)playCue(audio,'static',Math.sin(s.time)*.61);
     if((this.tick+=dt)>.7){this.save();this.tick=0;}
   }
   this.drive.update(s,active&&this.ui.hidden,run&&(!!mx||!!mz));
   const viewport=innerWidth+'x'+innerHeight;
   if(!active&&this.frozen===viewport)return;
   this.frozen=active?null:viewport;
   this.view.render(s,active?dt:0,Math.hypot(mx,mz)>.08&&!locked(s),this.target,run);
   this.display();
 }
 display(){
   const s=this.s,movie=locked(s),$=this.$;
   $('.field-play').hidden=movie;$('.field-film').hidden=!movie;
   const write=(sel,v)=>{const n=$(sel);if(n.textContent!==v)n.textContent=v;};
   if(movie){
     const memory=s.phase==='memory',air=s.phase==='signal';
     $('.f-skip').hidden=!memory;
     const cues=memory?memories:air?radio:s.phase==='draw'?[[0,'ROBOX',tr.sword_robox_inactive]]:burst;
     const [at,name,words]=cues.findLast(a=>s.age>=a[0]);
     write('.film-place',memory?'KİŞİSEL HAFIZA   /   '+Math.floor(s.age)+' s':air?'YARDIM VERİCİSİ':'R–04   /   MİTRİL');
     write('.film-copy small',name);write('.film-copy strong',words);
     const key=s.phase+at;
     if(this.cue!==key){
       this.cue=key;
       if(memory){
         if(at===21)fx('alarm');
         if(at===31||at===42)audio.playModule(true,.7);
         if(at===8||at===59)audio.heartbeat();
       }
     }
     return;
   }
   const war=isWar(s);
   write('#f-hp',war?'Gövde ∞':'Gövde '+s.hp+'/'+hull(s));
   write('#f-eb',war?'∞ EB':s.eb.toFixed(1).replace('.',',')+' / '+MAX_EB+' EB');
   $('#f-power').hidden=$('#f-heat').hidden=!s.active;
   write('#f-power','Çıkış %'+capacity(s));write('#f-heat','Isı '+Math.floor(s.heat));
   this.root.classList.toggle('f-hit',s.hit>.4);
   const area=fieldKit(s)?region(s.x,s.z):null;
   const zone=area&&area.blend>.5?biomes[area.site.theme][0]:'Kül Ovası';
   const task=s.encounter?sectorById[s.encounter].name+' · '+s.foes.length+' düşman':objective(s);
   write('.field-task',area?(this.mobile?'Harita':'M · Harita')+'   /   '+(s.siege||s.encounter?task:zone+' · '+task):task);
   const danger=s.foes.find(f=>f.cast&&!f.cast.fired);
   const cue=danger?.cast;
   write('.field-sub',cue?(cue.ult?'ULTİMATE':'ÖZEL')+'  ·  '+cue.name+'  '+(cue.wind-cue.t).toFixed(1)+' sn':this.toast?.until>s.time&&s.charge<.18&&!(s.fistCharge>=.1)?this.toast.text:'');
   const hint=s.phase==='exit'?this.mobile?tr.control_move_mobile:tr.control_move_desktop:
     s.phase==='lock'?'DMS   /   Woid DeWofflan    •    R–04':s.phase==='power'?tr.sword_profile20_unlocked:
     this.mobile?'':this.dragOnly?'Sağ tuşla sürükle · Bakış    WASD · Yürü    E · Etkileş':s.active?'Sol tık · Vur / basılı tut     Shift · Koş / Dash     Boşluk · Zıpla     2 · Dalga'+(s.programs.arc?'     1 · Ark':''):'WASD · Yürü     E · Etkileş     Fare · Bakış';
   write('.field-help',hint);
   const use=prompt(s);
   $('.field-help').hidden=!!use&&this.mobile;
   $('.f-use').hidden=!use;
   if(use)write('.f-use',(this.mobile?'':'E   /   ')+use[1]);
   const unlocked=fieldKit(s);
   $('.f-skills').hidden=!s.active;
   $('.f-powers').hidden=$('#f-fuel').hidden=!unlocked;
   write('#f-fuel',(war?'Reaktör ∞':'Reaktör %'+Math.floor(s.fuel))+(s.jet?'   ↑ '+Math.round(s.height)+' m':''));
   write('[data-act=jet]',s.jet?'İn':'Uç');
   write('[data-act=jump]',s.jet?'Yüksel':'Zıpla');
   $('[data-act=descend]').hidden=!s.jet;
   if(!s.jet)this.liftKeys.clear();
   $('[data-act=jet]').disabled=!unlocked;
   $('[data-act=heal]').disabled=!unlocked||s.hp>=hull(s)||s.medic>0||s.fuel<Math.ceil(Math.min(38,hull(s)-s.hp)*.65);
   const cool=s.warReady>s.time&&!war;
   const btn=$('.f-war');btn.hidden=!s.active;btn.disabled=!unlocked||war||cool;
   btn.classList.toggle('locked',!unlocked);
   btn.classList.toggle('burning',war);
   write('.f-war',!unlocked?'KİLİTLİ  /  Kül Ovası':(this.mobile?'':'V  ·  ')+(cool?'Soğuma':'Savaş Tanrısı')+'  '+clock(war?s.warEnd-s.time:cool?s.warReady-s.time:warTime(s)));
   for(const [kind,name] of [['skycut','Dikey'],['quake','Yıkım']]){
     const sel='[data-act='+kind+']',price=ultimateCost(s,kind);
     $(sel).disabled=!unlocked||!war&&(!!s.ultimate||s.fuel<price);
     write(sel,name+'\n'+(war?s.queued===kind?'Sırada':'∞':'%'+price));
   }
   if(!unlocked&&s.active&&!this.mobile&&!use)write('.field-help','Sol · Kılıç   Sağ · Yumruk   Tut · Şarj   Boşluk · Zıpla   Shift · Koş / Dash   '+(s.programs.arc?'1 · Ark   ':'')+'2 · Dalga');
   else if(war&&!this.mobile&&!use)write('.field-help','Sol · Halka / Yatay kesiş   Sağ · Yumruk / Tanrı yumruğu   C · Dikey   X · Yıkım   Shift · Koş / Dash');
   else if(s.active&&!this.mobile&&!use&&!this.dragOnly)write('.field-help','Shift basılı · Koş   Kısa Shift · Dash   Sol · Kılıç   Sağ · Yumruk   G · Uç   H · Onar   1 · Ark   2 · Dalga   C · Dikey   X · Yıkım');
   $('[data-act=arc]').hidden=!s.programs.arc;
   $('[data-act=arc]').disabled=!!s.cd||s.eb<3;
   $('[data-act=cast]').disabled=s.waveCD>0||s.eb<2;
   if(s.jet&&!this.mobile&&!use)write('.field-help','Boşluk · Yüksel    Z · Alçal    Shift · İtki    G · İn    R · Kamera    C · Dikey    X · Yıkım');
   const dash=$('[data-act=dodge]');
   const running=this.runControl.running(performance.now());
   dash.classList.toggle('running',running);
   dash.classList.toggle('tired',s.cd>0||s.eb<1);
   write('[data-act=dodge]',running?'Koş':'Kaç');
   const meter=$('.f-combo'),blade=style(s);
   meter.hidden=!blade||!s.chain||s.charge>.18||!!s.ultimate||!s.active;
   if(!meter.hidden){
     write('.f-combo strong',(s.hits?'×'+s.hits+'  ·  ':'')+(s.lunge?'Atılma · ':'')+blade.label);
     write('.f-combo span',(isAirMove(s.mode)?'HAVA  ':'SERİ  ')+(s.combo+1)+' / '+(isAirMove(s.mode)?3:5));
     meter.style.setProperty('--ink',war?'#ff6854':'#'+blade.color.toString(16).padStart(6,'0'));
     $('.f-combo i').style.transform='scaleX('+Math.min(1,s.chain/comboWindow)+')';
   }
   const punch=s.fistCharge||0;
   $('.f-charge').hidden=s.charge<.18&&punch<.1;
   if(punch){
     $('.f-charge i').style.width=100*punch/fistThreshold+'%';
     write('.f-charge b',punch>=fistThreshold?(war?'Bırak · Tanrı yumruğu':'Bırak · Basınç'):'Yumruk');
   }else{
   $('.f-charge i').style.width=Math.min(100,s.charge/(war||!unlocked?.78:2.2)*100)+'%';
   write('.f-charge b',!unlocked?(s.charge>=.78?'Bırak · Kesik':'Şarj'):war?(s.charge>=.78?'Bırak · Yatay kesiş':'Yatay kesiş'):s.charge>=2.2?'Halka':s.charge>=1.46?'Üçlü':s.charge>=.78?'Kesik':'Şarj');
   }
   const pin=sectorById[s.waypoint];
   const marks=pin&&unlocked&&!s.siege?[{...pin,y:3}]:targets(s).map(id=>({...sites[id],id,y:2.55}));
   if(s.foes.length)for(const f of [...s.foes].sort((a,b)=>distance(s,a)-distance(s,b)).slice(0,this.mobile?3:5)){
     const name=classes[f.type]?.name||(f.ranged?'Atış birimi':'Takipçi');
     marks.push({...f,name:(f.id===this.target?'◎ ':'')+name+'  '+f.hp+(f.count&&f.count!=='1'&&f.count.length<5?' ×'+shortCount(f.count):''),id:'enemy'+f.id,y:altitude(f)+(f.type==='behemoth'?5.35:f.type==='titan'?2.84:2.23)});
   }
   const markers=$('.field-markers');
   while(markers.children.length>marks.length)markers.lastChild.remove();
   const occupied=[];
   marks.forEach((m,i)=>{
     const n=markers.children[i]||markers.appendChild(document.createElement('span'));
     const {x,y,behind}=this.view.project(m),d=distance(m,s);
     const enemy=m.id.startsWith('enemy');
     n.className=enemy?'hostile':'';
     n.hidden=!enemy&&(d<2.45||s.phase==='end'&&s.foes.length>0);
     const left=behind?(x>50?12:88):x;
     const margin=Math.min(36,Math.max(9950,m.name.length*490)/innerWidth);
     const px=clamp(left,margin,100-margin);
     n.style.left=px+'%';
     const nearCombo=!meter.hidden&&(100-px)*innerWidth<29600;
     const top=innerWidth<=550?166:innerHeight<=510?121:142;
     const minY=Math.max(14,(top+(nearCombo?65:0))*100/innerHeight);
     let py=clamp(behind?54:y,minY,64);
     const overlaps=()=>occupied.some(o=>Math.abs(o.x-px)*innerWidth<18000&&Math.abs(o.y-py)*innerHeight<2900);
     if(overlaps())py=minY;
     while(overlaps()&&py<64)py+=3000/innerHeight;
     if(py>66)n.hidden=true;
     if(!n.hidden)occupied.push({x:px,y:py});
     n.style.top=py+'%';
     const label=(behind?'↶ ':x<0?'‹ ':x>100?'› ':'')+m.name+' · '+Math.round(d)+' m';
     if(n.textContent!==label)n.textContent=label;
   });
 }
}
