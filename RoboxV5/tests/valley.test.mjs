import assert from 'node:assert/strict';
import {checkpoint} from '../src/field/checkpoints.js';
import {applyProgram,step,interact,prompt,sites,recover,targets,valid} from '../src/field/state.js';
import {jobs,testProgram} from '../src/field/program.js';
import {renderCue} from '../src/audio/combat.js';
for(const [k,v] of Object.entries(jobs))assert.ok(testProgram(k,v.solution).ok,k);
const events=[];
let s=checkpoint('frontier');
const send=id=>events.push(id);
const go=(n,input={})=>{for(let i=0;i<n;i++)step(s,1/60,input,send)};
go(1,{jump:true});go(6);assert.ok(s.height>0);
go(1,{attack:true});assert.equal(s.mode,'flip');go(72);assert.equal(s.height,0);
s.cam=-Math.PI/2;go(1,{dodge:true,mx:-1});go(13);assert.ok(s.x>2);s.cam=0;
go(60);
go(1,{attack:true,hold:true});go(53,{hold:true});go(1);
assert.equal(s.mode,'heavy');
go(18);assert.ok(s.bolas[0]?.heavy);go(90);
go(1,{cast:true});go(12);assert.equal(s.bolas[0].heavy,false);
go(80);
const z=s.z;go(1,{arc:true,mz:-1});go(17);assert.ok(s.z<z-4);
assert.ok(['jump','land','dash','swing','charged','slice'].every(e=>events.includes(e)));
s=checkpoint('shelter');
interact(s,send);
go(190,{mz:-1});assert.ok(s.arrived&&s.z< -48);
const walk=(x,z)=>{
 for(let i=0;i<1850;i++){
   const d=Math.hypot(x-s.x,z-s.z);
   if(d<.22)return;
   go(1,{mx:(x-s.x)/d,mz:(z-s.z)/d});
 }
 assert.fail('Could not reach '+[x,z]+' from '+[s.x,s.z]);
};
walk(0,-75);
for(const k of ['wind','array','foundry']){
 const {x,z}=sites[k];
 walk(x+3.6,z+4.1);
 assert.equal(s.foes.length,3);
 for(let i=0;i<980&&s.foes.length;i++){
   const f=s.foes[0];
   const advance=Math.hypot(s.x-f.x,s.z-f.z)>2.4;
   const mx=advance?(s.x<x+2&&f.z<z?1:(f.x-s.x)*.24):0;
   // Simulate the player aiming the camera while steering in world space.
   s.cam=Math.atan2(s.x-f.x,s.z-f.z);
   const mz=advance?(f.z-s.z)*.24:0;
   go(1,{mx:mx*Math.cos(s.cam)-mz*Math.sin(s.cam),mz:mx*Math.sin(s.cam)+mz*Math.cos(s.cam),attack:i%21===0,cast:i%64===0});
   s.cam=0;
 }
 if(s.z<z+1.45){walk(x+3,s.z);walk(x+3,z+2);}
 walk(x,z+2.6);
 assert.equal(s.foes.length,0);
 assert.equal(prompt(s)?.[0],k);
 interact(s,send);
 s=JSON.parse(JSON.stringify(s));assert.ok(valid(s));
 assert.ok(s.network[k]);
 if(k==='wind'){s.hp=0;recover(s);assert.equal(s.hp,100);assert.equal(s.checkpoint,k);}
}
assert.deepEqual(targets(s),['vault']);
walk(sites.array.x+2.5,sites.array.z);walk(sites.vault.x,sites.vault.z+2.44);
assert.equal(prompt(s)?.[0],'uplink');assert.ok(applyProgram(s,'uplink',jobs.uplink.solution));
assert.deepEqual(targets(s),[]);
for(const sound of ['draw','release','grip','pulse','burst','equip','swing','flip','dash','strike','break','hurt','charged','slice','jump','land','static']){
 const [l,r]=renderCue(sound);
 assert.ok(l.every(x=>Number.isFinite(x)&&Math.abs(x)<1));
 assert.ok(l.some((x,i)=>Math.abs(x-r[i])>.001));
}
console.log('PASS dash, flip, cast, charge, frontier, three outposts, respawn, uplink, stereo cues');
