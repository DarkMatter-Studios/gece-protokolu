import {login} from './student.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch({...(process.platform==='win32'?{channel:'chrome'}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('../index.html',import.meta.url).href);
  const tap=selector=>page.locator(selector).tap({timeout:12000});
  const position=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('robox.v3.state')).world);
  const add=async k=>{
    await tap('#lego-palette [data-key=\'"'+k+'"\']');
    await tap('#lego-tree > .lego-slot.is-end');
  };
  const run=async ()=>{
    await tap('#btn-run');
    await page.waitForSelector('#btn-run:enabled');
    await page.waitForTimeout(480);
  };
  await login(page);
  await tap('#skip-intro');
  await add('go');
  await run();
  assert.equal((await position()).x,2);
  await add('go');
  await tap('#btn-step');
  await tap('#btn-stop');
  assert.equal((await position()).x,3);
  await page.reload();
  await login(page);
  assert.equal((await position()).x,3);
  await add('go');
  await run();
  assert.equal((await position()).x,4);
  await tap('#btn-restart');
  assert.equal((await position()).x,1);
  assert.equal((await position()).t,0);
  assert.equal(await page.locator('#block-count').innerText(),'3 blok');
  await run();
  assert.equal((await position()).x,4);
  await tap('#cat-tabs-portrait [data-cat="İşlem"]');
  await add('collect');
  await tap('#btn-run');
  await page.waitForSelector('#v3-modal[open]');
  assert.equal((await position()).done,true);
  assert.equal((await position()).t,4);
  assert.deepEqual(errors,[]);
  console.log('PASS append / stop / reload / restart / attach');
} finally {await browser.close()}

