import test from 'node:test';import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';import { spawnSync } from 'node:child_process';
import { parseSharePage } from '../src/source.ts';
const url='https://music.douyin.com/qishui/share/track?track_id=6732372936646199297';
test('saved official share regression: Poker Face is preview-only',async()=>{
 const h=await readFile(new URL('./fixtures/poker-face-share.html',import.meta.url),'utf8');
 const r=parseSharePage(h,url);assert.equal(r.track.title,'Poker Face');assert.equal(r.track.artist,'Lady Gaga');
 assert.equal(r.track.album,'The Fame');assert.equal(r.track.id,'6732372936646199297');assert.equal(r.track.durationSeconds,237.2);
 assert.equal(r.evidence.previewSeconds,29.002);assert.equal(r.evidence.sourceMatchesPreview,true);assert.equal(r.fullPlaybackVerified,false);assert.equal(r.status,'preview');
});
test('verification CLI excludes playable URLs and returns non-success for previews',()=>{
 const r=spawnSync(process.execPath,['src/probe.ts','--html','tests/fixtures/poker-face-share.html',url],{cwd:new URL('..',import.meta.url),encoding:'utf8',timeout:5000});
 assert.equal(r.status,2);assert.equal(r.stderr,'');const report=JSON.parse(r.stdout);assert.equal(report.status,'preview');assert.equal(report.mode,'saved-page');assert.ok(!r.stdout.includes('redacted.invalid'));
});
test('verification CLI missing input reports usage',()=>{
 const r=spawnSync(process.execPath,['src/probe.ts'],{cwd:new URL('..',import.meta.url),encoding:'utf8',timeout:5000});assert.equal(r.status,1);assert.match(r.stderr,/用法/);
});
