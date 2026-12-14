import {build} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const [bundle] = await build({
  configFile:false,logLevel:'silent',build:{write:false,lib:{
    entry:'src/scene/robox3d.js',name:'Rig',formats:['iife']
  }}
});
const browser=await chromium.launch({...(process.platform==='win32'?{channel:'chrome'}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const p=await browser.newPage({viewport:{width:900,height:660}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent('<body style="margin:0;background:#1c1517"></body>');
  await p.addScriptTag({content:bundle.output[0].code});
  const checks=await p.evaluate(async()=>{
    const r=window.bot=new Rig.Robox3D();
    await r.ready;
    r.showHangar();
    const texts=i=>r.modules[i].children.filter(o=>o.material.map).map(o=>o.name);
    const pickup=i=>r.pickup(i).children.filter(o=>o.material.map).length;
    const labels=[texts(0),texts(3),pickup(0),pickup(3)];
    for(const stage of [0,1,2,3,4]){
      r.setChapterLimbs(Math.min(3,stage),stage===4);
      const active=[];
      r.root.traverseVisible(o=>{if(o.name==='dms'||o.name==='Woid DeWofflan')active.push(o.name)});
      labels.push(active.sort());
    }
    r.showHangar();r.setHangarYaw(0);r.update(0,.01);r.power(null,.56);
    return labels;
  });
  const arm=['Woid DeWofflan'];
  assert.deepEqual(checks, [['Woid DeWofflan','R–04'],['dms','dms'],2,2,[],arm,arm,arm,[...arm,'dms','dms']]);
  const out=process.env.ROBOX_SCREEN_DIR;
  if(out){
    const [preview]=await build({configFile:false,logLevel:'silent',build:{write:false,lib:{
      entry:'node_modules/three/build/three.module.js',name:'Three',formats:['iife']
    }}});
    await p.addScriptTag({content:preview.output[0].code});
    await p.evaluate(()=>{
      const T=Three,scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      renderer.setSize(900,660);document.body.appendChild(renderer.domElement);
      scene.background=new T.Color(0x22191c);
      const key=new T.DirectionalLight(0xfff5e7,2.1),fill=new T.HemisphereLight(0xe8f4ff,0xa16865,1.6);
      key.position.set(2,4,4);
      const rim=new T.DirectionalLight(0xff2a18,1.8);rim.position.set(-3,2,-3);
      scene.add(key,fill,rim,bot.root);
      window.draw=(x,y,z,dx,dy,dz)=>{
        const cam=new T.PerspectiveCamera(26,900/660,.01,80);
        cam.position.set(x+dx,y+dy,z+dz);cam.lookAt(x,y,z);
        renderer.render(scene,cam);
      };
    });
    for(const [name,pose] of [['dms',[0,1.337,.04,.30,.33,1.26]],['woid',[.49,.686,.035,.158,.10,.411]],['dms-back',[0,1.337,.04,-.42,.32,-1.3]],['robox',[0,.85,.04,1,.76,3.9]]]){
      await p.evaluate(pose=>draw(...pose),pose);
      await p.screenshot({path:out+'/'+name+'.png'});
    }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS rig, pickups, head and arm labels through all five assembly states');
} finally {await browser.close()}
