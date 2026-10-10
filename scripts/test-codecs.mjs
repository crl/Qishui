import { _electron as electron } from 'playwright';import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'qishui-codecs-'));const run=promisify(execFile);const env={...process.env,QISHUI_TEST_DATA:join(dir,'settings')};delete env.ELECTRON_RUN_AS_NODE;
const results=[];let app;
try{
 const files=[];
 for(const ext of ['mp3','m4a','flac']){
  const output=join(dir,'编码 '+ext+'.'+ext);await run('ffmpeg',['-v','error','-y','-i',resolve('demo/微光 · 演示.wav'),output],{timeout:15000});files.push(output);
 }
 app=await electron.launch({args:['.'],env});const page=await app.firstWindow();await page.getByText('音乐，就在此刻。').waitFor();
 await app.evaluate(({dialog},paths)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:paths});},files);
 await page.getByRole('button',{name:'＋ 导入歌曲',exact:true}).click();
 for(const ext of ['mp3','m4a','flac']){
  await page.getByRole('button',{name:'播放 编码 '+ext,exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('audio').paused&&document.querySelector('audio').currentTime>.2);
  const duration=await page.evaluate(()=>document.querySelector('audio').duration);assert.ok(duration>11.9&&duration<12.2);results.push({codec:ext,realPlayback:true,duration});
 }
 await writeFile('test-results/codecs.json',JSON.stringify({passed:true,results},null,2));console.log(JSON.stringify({passed:true,results},null,2));
}finally{if(app)await app.close();await rm(dir,{recursive:true,force:true});}
