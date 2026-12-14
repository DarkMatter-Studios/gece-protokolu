import assert from 'node:assert/strict';
import {checkpoint} from '../src/field/checkpoints.js';
import {step} from '../src/field/state.js';
import {sectors,blocked,roads} from '../src/field/land.js';
import {classes,specialize} from '../src/field/siege.js';
import {footprint,contains} from '../src/field/threats.js';
import {MAX_EB,isWar} from '../src/field/upgrades.js';
let s;
const events=[];
const tick=(frames=1,first={},held={})=>{
 for(let i=0;i<frames;i++)step(s,1/60,i===0?first:held,(k,v)=>events.push([k,v]));
};
for(const area of sectors){
 s=checkpoint(area.id);
 tick();assert.equal(s.encounter,area.id);assert.equal(s.foes.length,area.team.length);
 assert.ok(s.foes.every(f=>!blocked(f.x,f.z)));
 tick(42,{quake:true});assert.ok(s.cleared[area.id]);
 s=JSON.parse(JSON.stringify(s));tick();assert.equal(s.foes.length,0);
}
for(const [x,z,u,v] of roads){
 for(let i=3;i<97;i++){
   const t=i/100;
   assert.ok(!blocked(x+(u-x)*t,z+(v-z)*t,.05),'road '+[x,z,u,v,t]);
 }
}
for(const arc of [false,true]){
 s=checkpoint('frontier');
 tick(25,arc?{arc:true}:{dodge:true});
 assert.ok(Math.abs(-51-s.z-(arc?17:11))<.001);
}
s=checkpoint('valley');s.z=-10;s.cam=-Math.PI/2;
tick(20,{arc:true});assert.ok(s.x<3.5);
s=checkpoint('frontier');assert.equal(s.eb,50);
tick(1,{attack:true});assert.equal(s.heat,4);
tick(30);assert.equal(s.heat,0);
Object.assign(s,{eb:0,hp:1,fuel:0,heat:100,cd:1,waveCD:1});
tick(1,{war:true,jet:true,arc:true});assert.ok(isWar(s)&&s.jet&&s.dash);
tick(40,{},{lift:1});tick(60,{cast:true});tick(70,{quake:true});
assert.equal(s.hp,100);assert.equal(s.heat,0);assert.equal(s.eb,MAX_EB);assert.ok(s.jet&&s.ultimate.fired);
s.time=s.warEnd;tick(2);assert.ok(!s.jet&&!isWar(s));
for(const type of Object.keys(classes)){
 const f={x:0,z:-80,type};
 const at={x:0,z:-72};
 for(const ult of [false,true]){
   const [name,zones]=footprint(f,at,ult);assert.ok(name&&zones.length);
   assert.ok(!zones.some(z=>contains(z,{x:50,z:-72})));
   assert.ok(zones.some(z=>contains(z,at)),type+' '+ult);
 }
}
for(const dodge of [false,true]){
 s=checkpoint('frontier');s.z=-84;
 const f={id:2,x:0,z:-96,aim:0,flash:0,prep:0,cd:0,ultCD:0};specialize(f,'oracle');
 s.foes.push(f);tick();
 assert.equal(f.cast.ult,true);
 s=JSON.parse(JSON.stringify(s));s.cam=-Math.PI/2;
 tick(120,dodge?{dodge:true}:{});
 assert.equal(s.hp,dodge?100:66);
}
console.log('PASS ten optional sectors, road clearance, dash distance, war economy, 16 enemy skills and timed evasion');
