import {login} from './student.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser=await chromium.launch({...(process.platform==='win32'?{channel:'chrome'}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
import {programs} from './assembly.mjs';
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:1100,height:740}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const url=new URL('../index.html',import.meta.url).href;
  await page.goto(url);
  await page.waitForSelector('#parts button');
  for(const button of await page.locator('#parts button').all()) await button.click();
  await page.waitForTimeout(1050);
  assert.equal(await page.locator('#parts [aria-pressed=false]').count(),5);
  if(process.env.ROBOX_SCREEN_DIR) await page.screenshot({path:process.env.ROBOX_SCREEN_DIR+'/parts.png'});
  for(const button of await page.locator('#parts button').all()) await button.click();
  await page.waitForTimeout(850);
  assert.equal(await page.locator('#parts [aria-pressed=true]').count(),5);
  for (const [levelIndex,program] of programs.entries()) {
    await page.evaluate(save=>localStorage.setItem('robox.v3.state',JSON.stringify(save)),{levelIndex,program});
    await page.reload();
    await login(page);
    await page.waitForSelector('#log:not([hidden])');
    assert.ok(await page.locator('#log-text').innerText());
    await page.click('#btn-speed');
    await page.click('#btn-run');
    if(process.env.ROBOX_SCREEN_DIR) {
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('robox.v3.state')).world?.done,null,{timeout:75000});
      await page.waitForTimeout(1330);
      await page.screenshot({path:process.env.ROBOX_SCREEN_DIR+'/dock'+levelIndex+'.png'});
    }
    await page.waitForSelector('dialog[open][data-modal-id="victory"]',{timeout:75000});
    console.log('PASS',levelIndex+1,await page.locator('.modal-head h2').innerText());
    assert.deepEqual(errors,[]);
  }
} finally {await browser.close()}
