import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,writeFile,readFile,rm } from 'node:fs/promises';
import { join } from 'node:path';import { tmpdir } from 'node:os';
import { readLocalMedia,normalizeSettings,loadSettings,saveSettings } from '../src/player-core.ts';
import { extractShareUrl,parseSharePage,resolveShare } from '../src/source.ts';
import { playbackFromPage } from '../src/playback-source.ts';
const pageUrl='https://music.douyin.com/qishui/share/track?track_id=6732372936646199297';
const option={track_id:'6732372936646199297',trackName:'Poker Face',artistName:'Lady Gaga',duration:237.2,
 vid:'preview-id',url:'https://redacted.invalid/preview',offsetDuration:29.002,group_playable_level:'pay',
 trackInfo:{id:'6732372936646199297',duration:237200,vid:'full-id',album:{name:'The Fame'},audition_info:{vid:'preview-id',duration_ms:29002}}};
const html=(o:unknown=option)=>'<script>_ROUTER_DATA = '+JSON.stringify({loaderData:{track_page:{audioWithLyricsOption:o}}})+';\nfunction run(){}</script>';
test('range reads support seeking, suffixes, HEAD, Chinese paths and missing files',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'qishui-'));try{
  const p=join(dir,'中文 歌曲.wav');await writeFile(p,'0123456789');
  const r=await readLocalMedia(p,'bytes=3-5');assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),'bytes 3-5/10');assert.equal(await r.text(),'345');
  assert.equal(await(await readLocalMedia(p,'bytes=-2')).text(),'89');
  assert.equal(await(await readLocalMedia(p,'bytes=8-')).text(),'89');
  for(const range of ['bytes=30-','bytes=2-1','bytes=0-1,4-5','bytes=-0','garbage'])assert.equal((await readLocalMedia(p,range)).status,416);
  const head=await readLocalMedia(p,undefined,'HEAD');assert.equal(head.headers.get('content-length'),'10');assert.equal(await head.text(),'');
  assert.equal((await readLocalMedia(join(dir,'gone.wav'))).status,404);assert.equal((await readLocalMedia(p,undefined,'POST')).status,405);
 }finally{await rm(dir,{recursive:true});}
});
test('settings sanitize paths, share hosts, duplicate ids and volume',()=>{
 const s=normalizeSettings({volume:9,loop:true,queue:[{id:'a',kind:'local',title:'song',path:'C:\\Music\\song.mp3'},
 {id:'a',kind:'local',title:'duplicate',path:'C:\\Music\\song.mp3'},{id:'b',kind:'share',title:'Poker Face',shareUrl:'https://qishui.douyin.com/s/iXCnGGvc/'},
 {id:'bad',kind:'local',title:'bad',path:'C:\\secret.txt'},{id:'evil',kind:'share',title:'evil',shareUrl:'https://evil.test'}]});
 assert.equal(s.volume,1);assert.equal(s.loop,true);assert.equal(s.queue.length,2);assert.equal(normalizeSettings({volume:NaN}).volume,.7);
});
test('settings recover from corrupt file and retain queue after restart',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'qishui-state-'));const p=join(dir,'state.json');try{
  assert.deepEqual((await loadSettings(p)).queue,[]);
  await saveSettings(p,{volume:.3,loop:true,queue:[{id:'a',kind:'local',title:'song',path:'C:\\Music\\song.wav'}]});
  const s=await loadSettings(p);assert.equal(s.volume,.3);assert.equal(s.loop,true);assert.equal(s.queue.length,1);
  await writeFile(p,'broken');assert.equal((await loadSettings(p)).volume,.7);
 }finally{await rm(dir,{recursive:true});}
});
test('sharing text recognizes escaped colon and rejects unsafe destinations',()=>{
 assert.equal(extractShareUrl('# 《Poker Face》 https\\://qishui.douyin.com/s/iXCnGGvc/\u00a0'),'https://qishui.douyin.com/s/iXCnGGvc/');
 for(const value of ['https://qishui.douyin.com.evil.test/s/x/','http://qishui.douyin.com/s/x/','https://user@qishui.douyin.com/s/x/','https://qishui.douyin.com:8443/s/x/','https://music.douyin.com/qishui/share/playlist?id=1'])assert.throws(()=>extractShareUrl(value));
});
test('report never exposes signed source and does not confuse preview with full duration',()=>{
 const r=parseSharePage(html(),pageUrl);assert.equal(r.status,'preview');assert.equal(r.track.id,'6732372936646199297');assert.equal(r.track.durationSeconds,237.2);assert.equal(r.evidence.previewSeconds,29.002);assert.equal(r.fullPlaybackVerified,false);assert.ok(!JSON.stringify(r).includes('redacted.invalid'));
 const p=playbackFromPage(html(),pageUrl);assert.equal(p.kind,'preview');assert.equal(p.url,option.url);
 assert.throws(()=>playbackFromPage(html({...option,url:'http://localhost/audio'}),pageUrl));
});
test('unclassified URL cannot prove full playback and missing URL is unavailable',()=>{
 assert.equal(parseSharePage(html({...option,vid:'full-id',offsetDuration:237.2}),pageUrl).status,'unverified');
 assert.equal(parseSharePage(html({...option,url:''}),pageUrl).status,'unavailable');
 assert.equal(parseSharePage(html({...option,url:'',need_login:true}),pageUrl).status,'login_required');
});
test('malformed payloads and different versions are rejected without executing scripts',()=>{
 assert.throws(()=>parseSharePage('<script>_ROUTER_DATA = (()=>{throw Error()})();</script>',pageUrl));
 assert.throws(()=>parseSharePage(html({...option,track_id:'42'}),pageUrl));
 assert.throws(()=>parseSharePage(html({...option,trackInfo:{...option.trackInfo,id:'42'}}),pageUrl));
});
test('redirects preserve song version, bound loops and reject unsafe hosts',async()=>{
 const r=await resolveShare('https://qishui.douyin.com/s/x/',async url=>url.includes('/s/')?{status:302,body:'',redirectUrl:pageUrl}:{status:200,body:html()});assert.equal(r.status,'preview');
 let calls=0;await assert.rejects(resolveShare(pageUrl,async()=>{calls++;return {status:302,body:'',redirectUrl:'https://localhost/private'};}));assert.equal(calls,1);
 calls=0;await assert.rejects(resolveShare('https://qishui.douyin.com/s/x/',async()=>{calls++;return{status:302,body:'',redirectUrl:'/s/x/'};}));assert.equal(calls,6);
 await assert.rejects(resolveShare(pageUrl,async()=>({status:403,body:''})),/403/);
 await assert.rejects(resolveShare(pageUrl,async()=>{throw Error('timeout');}),/timeout/);
});
