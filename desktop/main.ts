import { app, BrowserWindow, dialog, ipcMain, protocol, net, shell } from 'electron';
import { join, basename, extname, resolve } from 'node:path';
import { stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extractShareUrl } from '../src/source.ts';
import { playbackFromPage } from '../src/playback-source.ts';
import { readLocalMedia, supportedAudio, loadSettings, saveSettings, normalizeSettings } from '../src/player-core.ts';
import type { QueueItem, Settings } from '../src/player-types.ts';

protocol.registerSchemesAsPrivileged([{scheme:'qishui-media',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
if(process.env.QISHUI_TEST_DATA) app.setPath('userData',resolve(process.env.QISHUI_TEST_DATA));
app.setName('Qishui Player');
const entries=new Map<string,QueueItem>();
const sources=new Map<string,{path?:string;url?:string}>();
let win:BrowserWindow;let settings:Settings;let writes=Promise.resolve();
const statePath=()=>join(app.getPath('userData'),'player-settings.json');

function allowedMedia(value:string):string {
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||u.port
    ||!['douyinvod.com','douyinstatic.com','bytecdn.cn','qishui.com'].some(d=>u.hostname===d||u.hostname.endsWith('.'+d)))
    throw new Error('音源域名不受支持。');
  return u.href;
}
async function sharePage(input:string):Promise<{body:string;url:string}> {
  let url=extractShareUrl(input);
  for(let hops=0;hops<=5;hops++){
    let response:Response|undefined;
    for(let attempt=0;attempt<2;attempt++){
      try{response=await net.fetch(url,{redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(12000)});break;}
      catch{if(attempt===1)throw new Error('暂时无法连接汽水音乐，请重试；本地歌曲仍可播放。');}
    }
    if(!response)throw new Error('分享页面请求失败。');
    if([301,302,303,307,308].includes(response.status)){
      const location=response.headers.get('location');
      await response.body?.cancel();
      if(!location||hops===5)throw new Error('分享链接跳转异常。');
      url=extractShareUrl(new URL(location,url).href);continue;
    }
    if(response.status!==200){await response.body?.cancel();throw new Error(`分享页面暂不可用（${response.status}）。`);}
    const reader=response.body?.getReader();if(!reader)throw new Error('分享页面为空。');
    const chunks:Uint8Array[]=[];let size=0;
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;
      if(size>4*1024*1024){await reader.cancel();throw new Error('分享页面过大。');}chunks.push(value);}
    return {url,body:Buffer.concat(chunks).toString('utf8')};
  }
  throw new Error('分享链接跳转异常。');
}
async function registerFiles(paths:unknown,demo=false):Promise<QueueItem[]> {
  if(!Array.isArray(paths)||paths.length>1000)throw new Error('请选择不超过 1000 首歌曲。');
  const result:QueueItem[]=[];
  for(const path of paths){
    if(typeof path!=='string'||!supportedAudio(path))continue;
    const absolute=resolve(path);
    try{if(!(await stat(absolute)).isFile())continue;}catch{continue;}
    const item:QueueItem={id:(demo?'demo-':'local-')+createHash('sha256').update(demo?basename(absolute):absolute).digest('hex').slice(0,24),
      kind:'local',title:basename(absolute,extname(absolute)),path:absolute,demo};
    entries.set(item.id,item);result.push(item);
  }
  return result;
}
function itemFor(value:unknown):QueueItem {
  const id=(value as {id?:unknown})?.id;
  const item=typeof id==='string'?entries.get(id):undefined;
  if(!item)throw new Error('歌曲未授权，请重新导入。');return item;
}
async function remoteMedia(url:string,request:Request):Promise<Response>{
  let current=allowedMedia(url);
  for(let hops=0;hops<=4;hops++){
    const headers:Record<string,string>={};const range=request.headers.get('range');if(range)headers.Range=range;
    const response=await net.fetch(current,{method:request.method,headers,credentials:'omit',redirect:'manual',signal:AbortSignal.timeout(30000)});
    if([301,302,303,307,308].includes(response.status)){
      const location=response.headers.get('location');await response.body?.cancel();
      if(!location||hops===4)throw new Error('音源跳转失败。');current=allowedMedia(new URL(location,current).href);continue;
    }
    const safeHeaders=new Headers({'access-control-allow-origin':'*','cache-control':'no-store'});
    for(const name of ['content-type','content-length','content-range','accept-ranges']){
      const value=response.headers.get(name);if(value)safeHeaders.set(name,value);
    }
    return new Response(response.body,{status:response.status,headers:safeHeaders});
  }
  throw new Error('音源请求失败。');
}

app.whenReady().then(async()=>{
  settings=await loadSettings(statePath());
  for(const entry of settings.queue){
    if(entry.kind==='local'&&entry.demo&&['微光 · 演示.wav','晚风 · 演示.wav'].includes(basename(entry.path!))){
      const name=basename(entry.path!);entry.path=join(app.getAppPath(),'demo',name);
      entry.id='demo-'+createHash('sha256').update(name).digest('hex').slice(0,24);
    }
    entries.set(entry.id,entry);
  }
  protocol.handle('qishui-media',async request=>{
    try{
      if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
      const u=new URL(request.url);const source=u.host==='audio'?sources.get(u.pathname.slice(1)):undefined;
      if(!source)return new Response(null,{status:403});
      if(source.path)return await readLocalMedia(source.path,request.headers.get('range')??undefined,request.method);
      if(source.url)return await remoteMedia(source.url,request);
    }catch{return new Response(null,{status:502});}
    return new Response(null,{status:404});
  });
  function handle(name:string,fn:(...args:unknown[])=>unknown){
    ipcMain.handle(name,async(event,...args)=>{
      if(event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame)throw new Error('请求来源无效。');
      return fn(...args);
    });
  }
  handle('player:load',()=>settings);
  handle('player:save',async value=>{
    const clean=normalizeSettings(value);clean.queue=clean.queue.map(x=>entries.get(x.id)).filter((x):x is QueueItem=>!!x);
    settings=clean;writes=writes.catch(()=>{}).then(()=>saveSettings(statePath(),clean));await writes;
  });
  handle('player:import',async()=>{
    const selected=await dialog.showOpenDialog(win,{title:'导入本地歌曲',properties:['openFile','multiSelections'],filters:[{name:'音频',extensions:['mp3','wav','m4a','flac']}]});
    return selected.canceled?[]:registerFiles(selected.filePaths);
  });
  handle('player:drop',paths=>registerFiles(paths));
  handle('player:demo',()=>registerFiles([join(app.getAppPath(),'demo','微光 · 演示.wav'),join(app.getAppPath(),'demo','晚风 · 演示.wav')],true));
  handle('player:inspect',async input=>{
    if(typeof input!=='string'||input.length>10000)throw new Error('请输入有效分享文案。');
    const shareUrl=extractShareUrl(input);const page=await sharePage(shareUrl);const parsed=playbackFromPage(page.body,page.url);
    allowedMedia(parsed.url);
    const item:QueueItem={id:'share-'+parsed.track.id,kind:'share',title:parsed.track.title,artist:parsed.track.artist,shareUrl};
    entries.set(item.id,item);return item;
  });
  handle('player:resolve',async value=>{
    const item=itemFor(value);let source:{path?:string;url?:string};let kind:'local'|'preview'|'unverified'='local';
    if(item.kind==='local'){
      try{if(!(await stat(item.path!)).isFile())throw Error();}catch{throw new Error('文件已移动或删除，请重新导入歌曲。');}
      source={path:item.path};
    }else{
      const page=await sharePage(item.shareUrl!);const parsed=playbackFromPage(page.body,page.url);
      source={url:allowedMedia(parsed.url)};kind=parsed.kind;
    }
    // One token per item; re-resolution replaces old authorization, not the queue.
    sources.set(item.id,source);
    return {url:`qishui-media://audio/${encodeURIComponent(item.id)}`,kind,title:item.title,artist:item.artist};
  });
  handle('player:open',async value=>{if(typeof value!=='string')throw new Error('链接无效。');await shell.openExternal(extractShareUrl(value));});
  win=new BrowserWindow({width:1180,height:800,minWidth:900,minHeight:650,backgroundColor:'#101418',title:'汽水 · 本地音乐',
    autoHideMenuBar:true,webPreferences:{preload:join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',event=>event.preventDefault());
  win.webContents.session.setPermissionRequestHandler((_web,_permission,callback)=>callback(false));
  await win.loadFile(join(app.getAppPath(),'dist','index.html'));
});
app.on('window-all-closed',()=>{void writes.finally(()=>app.quit());});
