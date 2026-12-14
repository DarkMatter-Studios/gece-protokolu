import assert from 'node:assert/strict';
import {checkpoint} from '../src/field/checkpoints.js';
import {interact,step} from '../src/field/state.js';
import {classes,specialize} from '../src/field/siege.js';
import {fieldKit,isWar} from '../src/field/upgrades.js';
import {progress} from '../src/field/moves.js';

let s,swings;
function reset(id='frontier'){s=checkpoint(id);swings=[];}
function tick(input={},frames=1){
 for(let n=0;n<frames;n++)step(s,1/60,input,(k,v)=>{if(k==='swing')swings.push(v);});
}
function spawn(type,d=2){
 const f={id:++s.serial,x:s.x,z:s.z-d,aim:0,prep:0,flash:0,cd:99};
 specialize(f,type);s.foes.push(f);return f;
}
function series(count){
 tick({attack:true});
 for(let n=0;n<280&&(s.slash||s.buffer);n++){
   tick({attack:swings.length<count&&!s.buffer&&progress(s)>.55});
 }
 assert.equal(s.slash,0);
}
reset();
const target=spawn('warden'),behind=spawn('warden',-2);
series(5);
assert.deepEqual(swings,['cut','cross','rise','spin','cleave']);
assert.equal(s.hits,5);
assert.equal(behind.hp,behind.maxHp-4);
assert.ok(target.stun>0&&target.hp<behind.hp);
assert.ok(s.heat<23&&s.eb>13);
tick({},100);assert.equal(s.hits,0);
tick({attack:true});assert.equal(s.mode,'cut');
reset();
tick({jump:true});series(3);
assert.deepEqual(swings,['flip','cyclone','dive']);
assert.equal(s.height,0);
reset();
tick({attack:true});tick({attack:true});assert.ok(s.buffer>0);
spawn('titan').prep=.01;tick();
assert.equal(s.hp,71);assert.equal(s.chain+s.buffer,0);
reset();
const w=spawn('wisp',6);w.prep=.01;tick({},2);
assert.equal(s.bolts.length,2);assert.notEqual(w.x,0);
reset();
const l=spawn('lancer',6);l.prep=.01;tick();
s.x=3;tick({},18);assert.equal(l.x,0);assert.equal(s.hp,100);assert.ok(l.z>s.z);
reset();
const t=spawn('titan');t.prep=1;tick({attack:true});tick({},14);
assert.equal(t.hp,t.maxHp-2);assert.ok(t.prep>0);

for(const kind of ['skycut','quake','horizon']){
 reset();
 for(const type of Object.keys(classes)){
   const f=spawn(type);f.hp=1e6;f.prep=3;
 }
 if(kind==='horizon'){s.warEnd=120;s.charge=.78;}
 tick({[kind]:true});tick({},36);
 assert.equal(s.ultimate.kind,kind);assert.equal(s.foes.length,0);
}
for(const id of ['arena','wave0','valley','shelter']){
 reset(id);
 Object.assign(s,{hp:60,jet:true,warEnd:50,queued:'skycut',ultimate:{kind:'quake',t:.56}});
 tick({jet:true,war:true,quake:true,skycut:true,heal:true});
 assert.ok(!fieldKit(s)&&!s.jet&&!isWar(s)&&!s.ultimate&&!s.queued);
 assert.equal(s.hp,60);assert.equal(s.fuel,100);
}
reset('valley');tick({hold:true},140);tick();assert.equal(s.level,1);
reset('shelter');interact(s,()=>{});tick({},70);
assert.equal(s.phase,'end');assert.ok(!fieldKit(s));
tick({mz:-1},60);assert.ok(s.arrived&&fieldKit(s));
tick({mz:1},60);assert.ok(s.z>-43&&fieldKit(s));
tick({jet:true,war:true});assert.ok(s.jet&&isWar(s));
console.log('PASS ground and air combos, interrupts, new enemies, lethal ultimates, field unlock');

reset();
tick({attack:true});tick({},11);tick({fist:true});tick({},21);
assert.deepEqual(swings,['cut','hook']);
tick({dodge:true,fist:true});tick({},12);
assert.equal(s.mode,'upper');assert.ok(s.lunge&&!s.jet);
tick({},25);tick({attack:true});tick({},31);tick({fist:true});
assert.deepEqual(swings,['cut','hook','upper','spin','hammer']);
reset();tick({jump:true});tick({fist:true});tick({},25);tick({attack:true});tick({},27);tick({fist:true});
assert.deepEqual(swings,['airJab','cyclone','plunge']);
reset('valley');
const close=spawn('bastion',4),rear=spawn('bastion',-4),far=spawn('sentinel',15);
tick({fistHold:true},48);assert.equal(swings.length,0);
tick();tick({},42);assert.equal(s.mode,'piston');
assert.equal(close.hp,close.maxHp-3);assert.equal(rear.hp,rear.maxHp);assert.equal(far.hp,far.maxHp);
assert.equal(s.scars[0].kind,'piston');
reset();
s.cam=-Math.PI/2;s.warEnd=90;
const distant=spawn('titan',5),outside=spawn('warden',10),back=spawn('runner',0);
distant.x=120;outside.x=35;back.x=-10;
distant.hp=1e6;distant.prep=5;
tick({fistHold:true},45);tick();tick({},18);s.cam=0;tick({},32);
assert.equal(s.mode,'nova');assert.equal(s.fuel,100);
assert.ok(!s.foes.includes(distant)&&s.foes.includes(outside)&&s.foes.includes(back));
assert.equal(s.scars[0].kind,'nova');
console.log('PASS mixed melee, dash link, pressure wave, overload tunnel direction and range');
