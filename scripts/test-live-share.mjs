import { _electron as electron } from 'playwright';
import { mkdtemp,rm,writeFile,mkdir } from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const dir=await mkdtemp(join(tmpdir(),'qishui-live-'));const env={...process.env,QISHUI_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({args:['.'],env});
try{
 const page=await app.firstWindow();await page.getByText('音乐，就在此刻。').waitFor();
 await page.getByLabel('汽水分享链接').fill('https://qishui.douyin.com/s/iXCnGGvc/');
 await page.getByRole('button',{name:'添加并播放',exact:true}).click();
 let result;
 try{
  await page.waitForFunction(()=>{const a=document.querySelector('audio');return (a&&!a.paused&&a.currentTime>.2)||document.querySelector('[role="alert"]');},{},{timeout:65000});
  result=await page.evaluate(()=>{const a=document.querySelector('audio');return {
   realPlayback:!!a&&!a.paused&&a.currentTime>.2,durationSeconds:Number.isFinite(a?.duration)?a.duration:null,
   message:document.querySelector('[role="alert"]')?.textContent||null,
   label:document.querySelector('.now-playing small')?.textContent,
  };});
 }catch{result={realPlayback:false,message:'Live validation did not finish within 65 seconds.'};}
 await mkdir('test-results',{recursive:true});await writeFile('test-results/live-share.json',JSON.stringify({checkedAt:new Date().toISOString(),...result},null,2));
 await page.screenshot({path:'test-results/live-share.png'});console.log(JSON.stringify(result,null,2));
}finally{await app.close();await rm(dir,{recursive:true,force:true});}
