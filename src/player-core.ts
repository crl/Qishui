import { createReadStream } from 'node:fs';
import { stat, readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { extname, dirname, isAbsolute, win32 } from 'node:path';
import { extractShareUrl } from './source.ts';
import type { QueueItem, Settings } from './player-types.ts';

const mime: Record<string,string> = { '.mp3':'audio/mpeg', '.wav':'audio/wav', '.m4a':'audio/mp4', '.flac':'audio/flac' };
export function supportedAudio(path: string): boolean { return !!mime[extname(path).toLowerCase()]; }

export async function readLocalMedia(path: string, range?: string, method='GET'): Promise<Response> {
  if (!['GET','HEAD'].includes(method)) return new Response(null,{status:405});
  if (!supportedAudio(path)) return new Response(null,{status:403});
  let size: number;
  try { const s=await stat(path); if(!s.isFile())return new Response(null,{status:404}); size=s.size; }
  catch { return new Response(null,{status:404}); }
  const headers=new Headers({'content-type':mime[extname(path).toLowerCase()], 'accept-ranges':'bytes',
    'access-control-allow-origin':'*', 'cache-control':'no-store'});
  let start=0,end=size-1,status=200;
  if(range){
    const m=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(!m || (!m[1]&&!m[2]))return new Response(null,{status:416,headers:{'content-range':`bytes */${size}`}});
    if(!m[1]){const suffix=Number(m[2]);start=Math.max(0,size-suffix);}
    else {start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),size-1):size-1;}
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=size||start<0)
      return new Response(null,{status:416,headers:{'content-range':`bytes */${size}`}});
    status=206;headers.set('content-range',`bytes ${start}-${end}/${size}`);
  }
  headers.set('content-length',String(Math.max(0,end-start+1)));
  if(method==='HEAD'||size===0)return new Response(null,{status,headers});
  const stream=Readable.toWeb(createReadStream(path,{start,end})) as ReadableStream<Uint8Array>;
  return new Response(stream,{status,headers});
}
export function normalizeSettings(value: unknown): Settings {
  const v=(value&&typeof value==='object'?value:{}) as Partial<Settings>;
  const queue:QueueItem[]=[]; const ids=new Set<string>();
  for(const raw of Array.isArray(v.queue)?v.queue.slice(0,1000):[]){
    if(!raw||typeof raw.id!=='string'||!raw.id||ids.has(raw.id)||typeof raw.title!=='string')continue;
    if(raw.kind==='local'){
      if(typeof raw.path!=='string'||!(isAbsolute(raw.path)||win32.isAbsolute(raw.path))||!supportedAudio(raw.path))continue;
    }else if(raw.kind==='share'){
      try{if(typeof raw.shareUrl!=='string')continue;extractShareUrl(raw.shareUrl);}catch{continue;}
    }else continue;
    ids.add(raw.id);queue.push({id:raw.id,kind:raw.kind,title:raw.title.slice(0,500),
      artist:typeof raw.artist==='string'?raw.artist.slice(0,500):undefined,
      path:raw.kind==='local'?raw.path:undefined,shareUrl:raw.kind==='share'?raw.shareUrl:undefined,demo:raw.demo===true});
  }
  return {volume:typeof v.volume==='number'&&Number.isFinite(v.volume)?Math.max(0,Math.min(1,v.volume)):0.7,
    loop:v.loop===true,queue};
}
export async function loadSettings(path: string): Promise<Settings> {
  try{return normalizeSettings(JSON.parse(await readFile(path,'utf8')));}catch{return normalizeSettings({});}
}
export async function saveSettings(path: string,value: unknown): Promise<void> {
  await mkdir(dirname(path),{recursive:true});
  await writeFile(path+'.tmp',JSON.stringify(normalizeSettings(value)),'utf8');
  await rename(path+'.tmp',path);
}
