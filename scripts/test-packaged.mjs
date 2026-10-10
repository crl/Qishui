import { chromium } from 'playwright';
import {spawn} from 'node:child_process';import {createServer} from 'node:net';
import { mkdtemp,rm,writeFile } from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import assert from 'node:assert/strict';
const data=await mkdtemp(join(tmpdir(),'qishui-packaged-'));const env={...process.env,QISHUI_TEST_DATA:data};delete env.ELECTRON_RUN_AS_NODE;
const exe=resolve('release/Qishui-Player-0.1.0-portable.exe');let browser,child;
async function open(){
 const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;await new Promise(r=>server.close(r));
 child=spawn(exe,[`--remote-debugging-port=${port}`],{env,stdio:'ignore',windowsHide:true});
 const deadline=Date.now()+45000;
 while(Date.now()<deadline){
  try{browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`,{timeout:1000});break;}catch{await new Promise(r=>setTimeout(r,250));}
 }
 if(!browser)throw Error('Portable browser connection timed out.');
 const context=browser.contexts()[0];let page=context.pages()[0];
 if(!page)page=await context.waitForEvent('page');
 await page.getByText('音乐，就在此刻。').waitFor();return page;
}
async function close(){
 if(browser){const pages=browser.contexts()[0].pages();await Promise.all(pages.map(p=>p.close()));await browser.close();browser=undefined;}
 if(child){if(child.exitCode===null)await Promise.race([new Promise(r=>child.once('exit',r)),new Promise(r=>setTimeout(r,10000))]);child=undefined;}
}
try{
 let page=await open();
 await page.getByRole('button',{name:'▷ 播放演示',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('audio').paused&&document.querySelector('audio').currentTime>.2);
 assert.equal(await page.evaluate(()=>document.querySelector('audio').duration),12);
 await page.screenshot({path:'test-results/packaged.png'});await page.waitForTimeout(300);await close();
 page=await open();
 await page.getByRole('button',{name:'播放 微光 · 演示',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('audio').paused&&document.querySelector('audio').currentTime>.2,{},{timeout:10000});
 await writeFile('test-results/packaged.json',JSON.stringify({passed:true,portableLaunch:true,packagedDemoPlayback:true,portableRestartPlayback:true},null,2));
 console.log('Portable executable launch, packaged demo audio, and restart playback passed.');
}finally{await close();await rm(data,{recursive:true,force:true});}
