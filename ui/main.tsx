import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { PlayerApi, QueueItem } from '../src/player-types.ts';
import './style.css';
declare global { interface Window { player: PlayerApi } }
const clock=(n:number)=>Number.isFinite(n)?`${Math.floor(n/60)}:${String(Math.floor(n%60)).padStart(2,'0')}`:'0:00';
const message=(e:unknown)=>e instanceof Error?e.message.replace(/^Error invoking remote method '[^']+': Error: /,''):'操作失败，请重试。';

function App(){
  const [queue,setQueue]=useState<QueueItem[]>([]),[volume,setVolume]=useState(.7),[loop,setLoop]=useState(false);
  const [ready,setReady]=useState(false),[active,setActive]=useState<string>(),[playing,setPlaying]=useState(false);
  const [busy,setBusy]=useState(false),[adding,setAdding]=useState(false),[error,setError]=useState('');
  const [share,setShare]=useState(''),[search,setSearch]=useState(''),[position,setPosition]=useState(0),[duration,setDuration]=useState(0);
  const [sourceKind,setSourceKind]=useState<'local'|'preview'|'unverified'>('local');
  const audio=useRef<HTMLAudioElement>(null),operation=useRef(0),retry=useRef(0),current=useRef<QueueItem|undefined>(undefined);
  const saveChain=useRef(Promise.resolve()),queueRef=useRef(queue);
  queueRef.current=queue;
  const selected=queue.find(x=>x.id===active);
  useEffect(()=>{void window.player.load().then(s=>{setQueue(s.queue);setVolume(s.volume);setLoop(s.loop);setReady(true);}).catch(e=>{setError(message(e));setReady(true);});},[]);
  useEffect(()=>{if(audio.current){audio.current.volume=volume;audio.current.loop=loop;}},[volume,loop]);
  useEffect(()=>{if(!ready)return;saveChain.current=saveChain.current.catch(()=>{}).then(()=>window.player.save({queue,volume,loop}));
    void saveChain.current.catch(()=>setError('设置保存失败，请检查磁盘空间。'));},[queue,volume,loop,ready]);

  async function playItem(item:QueueItem,refresh=false,seek=0){
    const version=++operation.current;current.current=item;if(!refresh)retry.current=0;
    setActive(item.id);setBusy(true);setError('');setPlaying(false);setPosition(0);setDuration(0);
    const a=audio.current!;a.pause();a.removeAttribute('src');a.load();
    try{
      const source=await window.player.resolve(item);if(version!==operation.current)return;
      setSourceKind(source.kind);a.src=source.url+`?v=${version}`;a.load();
      if(seek>0)a.addEventListener('loadedmetadata',()=>{if(version===operation.current)a.currentTime=Math.min(seek,a.duration||0);},{once:true});
      await a.play();if(version===operation.current)setBusy(false);
    }catch(e){if(version!==operation.current)return;setBusy(false);
      if(a.error)setError(item.kind==='local'?'无法解码这首歌曲，或文件不可读取。请重新导入 MP3、WAV、M4A 或 FLAC 文件。':'试听音源暂不可用，刷新一次仍失败。可重试或打开官方分享页。');
      else setError(message(e));}
  }
  async function mediaError(){
    const item=current.current;if(!item||!audio.current?.getAttribute('src'))return;
    if(item.kind==='share'&&retry.current===0){retry.current=1;await playItem(item,true,audio.current.currentTime);return;}
    setBusy(false);setPlaying(false);setError(item.kind==='local'?'无法解码这首歌曲，或文件不可读取。请重新导入 MP3、WAV、M4A 或 FLAC 文件。':'试听音源暂不可用，刷新一次仍失败。可重试或打开官方分享页。');
  }
  function stop(){operation.current++;current.current=undefined;audio.current?.pause();audio.current?.removeAttribute('src');audio.current?.load();setActive(undefined);setPlaying(false);setBusy(false);setPosition(0);setDuration(0);}
  function step(delta:number){const list=queueRef.current;if(!list.length)return;const index=list.findIndex(x=>x.id===current.current?.id);void playItem(list[(Math.max(index,0)+delta+list.length)%list.length]);}
  async function toggle(){if(busy)return;if(!selected){if(queue[0])await playItem(queue[0]);return;}
    if(error||!audio.current?.getAttribute('src')){await playItem(selected);return;}
    if(playing)audio.current?.pause();else try{await audio.current?.play();}catch(e){setError(message(e));}}
  function append(items:QueueItem[]){setQueue(old=>{const map=new Map(old.map(x=>[x.id,x]));for(const x of items)map.set(x.id,x);return [...map.values()].slice(0,1000);});}
  async function addLocal(dropped?:File[]){setAdding(true);setError('');try{const items=dropped?await window.player.importDropped(dropped):await window.player.importFiles();append(items);if(dropped&&!items.length)setError('没有找到可导入的 MP3、WAV、M4A 或 FLAC 文件。');}catch(e){setError(message(e));}finally{setAdding(false);}}
  async function addShare(){setAdding(true);setError('');try{const item=await window.player.inspect(share);append([item]);setShare('');await playItem(item);}catch(e){setError(message(e));}finally{setAdding(false);}}
  async function demos(){setAdding(true);try{const items=await window.player.demo();append(items);if(items[0])await playItem(items[0]);}catch(e){setError(message(e));}finally{setAdding(false);}}
  return <div className="app" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void addLocal(Array.from(e.dataTransfer.files));}}>
    <aside><div className="brand"><span className="brand-icon">♫</span><div>汽水<span className="brand-sub">LOCAL PLAYER</span></div></div>
      <div className="nav-label">你的音乐空间</div><div className="nav active">◉ <span>我的曲库</span><b>{queue.length}</b></div>
      <button className="nav" onClick={()=>void addLocal()} disabled={adding}>＋ <span>导入本地歌曲</span></button>
      <button className="nav" onClick={()=>void demos()} disabled={adding}>♬ <span>听听演示音频</span></button>
      <div className="aside-bottom"><span className="online-dot"/> 本地音乐，随时播放<p>MP3 · WAV · M4A · FLAC<br/>也可以把歌曲拖进窗口</p></div>
    </aside>
    <main><header><div className="breadcrumb">音乐 / 我的曲库</div><input aria-label="搜索曲库" className="search" placeholder="搜索已导入的歌曲" value={search} onChange={e=>setSearch(e.target.value)}/></header>
      <section className="hero"><div><div className="eyebrow">YOUR SOUND, YOUR SPACE</div><h1>音乐，就在此刻。</h1><p>让熟悉的旋律，陪你慢下来。</p><div className="hero-actions"><button className="primary" disabled={adding} onClick={()=>void addLocal()}>＋ 导入歌曲</button><button className="secondary" disabled={adding} onClick={()=>void demos()}>▷ 播放演示</button></div></div><div className={'record '+(playing?'spinning':'')}><div className="record-ring"><div className="record-label">汽水<br/><small>PLAY YOUR MOMENT</small></div></div></div></section>
      <section className="share-box"><div><b>从汽水分享，接着听</b><p>公开分享音源可能仅含试听，播放时会明确标注。</p></div><div className="share-input"><input aria-label="汽水分享链接" placeholder="粘贴汽水音乐分享链接或文案" value={share} onChange={e=>setShare(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&share.trim()&&!adding)void addShare();}}/><button disabled={!share.trim()||adding} onClick={()=>void addShare()}>{adding?'正在添加…':'添加并播放'}</button></div></section>
      {error&&<div className="error" role="alert"><span>{error}</span><div>{selected&&<button onClick={()=>void playItem(selected)}>重试播放</button>}{(selected?.shareUrl||share.trim())&&<button onClick={()=>void window.player.openShare(selected?.shareUrl||share).catch(e=>setError(message(e)))}>打开官方分享页</button>}<button aria-label="关闭错误提示" onClick={()=>setError('')}>×</button></div></div>}
      <section className="library"><div className="section-title"><h2>我的曲库 <span>{queue.length} 首</span></h2><button className="text-button" onClick={()=>{stop();setQueue([]);}}>清空列表</button></div>
      {queue.length===0?<div className="empty"><div>♫</div><h3>把喜欢的音乐放进来</h3><p>导入本地歌曲，或先听一段原创演示音频。</p><button className="secondary" onClick={()=>void demos()} disabled={adding}>听听演示音频</button></div>:<><div className="table-head"><span>#</span><span>歌曲</span><span>来源</span><span/></div><div className="tracks">{queue.filter(x=>(x.title+' '+(x.artist||'')).toLowerCase().includes(search.toLowerCase())).map((item,index)=><div key={item.id} className={'track '+(active===item.id?'selected':'')} onDoubleClick={()=>void playItem(item)}><button aria-label={'播放 '+item.title} className="track-play" onClick={()=>void playItem(item)}>{active===item.id&&playing?'▥':String(index+1).padStart(2,'0')}</button><div className="track-title"><span className="art">{item.kind==='share'?'♬':'♫'}</span><div><b>{item.title}</b><small>{item.artist||(item.demo?'原创演示音频 · 非商业歌曲':'本地音频')}</small></div></div><span className={'badge '+(item.kind==='share'?'preview':'')}>{item.kind==='share'?'汽水 · 分享音源':item.demo?'演示':'本地'}</span><button className="remove" aria-label={'移除 '+item.title} onClick={()=>{if(active===item.id)stop();setQueue(q=>q.filter(x=>x.id!==item.id));}}>×</button></div>)}</div></>}
      </section><div className="hint">本地音频可离线播放 · 汽水分享音源需要联网</div>
    </main>
    <footer><div className="now-playing"><span className="now-art">♫</span><div><b>{selected?.title||'还没有播放歌曲'}</b><small>{busy?'正在加载音源…':selected?(sourceKind==='preview'?'汽水试听':sourceKind==='unverified'?'分享音源 · 完整性未验证':selected.demo?'原创演示音频':'本地音乐'):'选择一首，开始聆听'}</small></div></div><div className="transport"><div className="buttons"><button aria-label="上一首" onClick={()=>step(-1)} disabled={!queue.length}>⏮</button><button className="play" aria-label={playing?'暂停':'播放'} onClick={()=>void toggle()} disabled={!queue.length||busy}>{busy?'…':playing?'Ⅱ':'▶'}</button><button aria-label="下一首" onClick={()=>step(1)} disabled={!queue.length}>⏭</button></div><div className="timeline"><span>{clock(position)}</span><input aria-label="播放进度" type="range" min="0" max={duration||1} step="0.1" value={Math.min(position,duration||0)} disabled={!duration} onChange={e=>{if(audio.current){audio.current.currentTime=Number(e.target.value);setPosition(Number(e.target.value));}}}/><span>{clock(duration)}</span></div></div><div className="volume"><button aria-label="单曲循环" aria-pressed={loop} className={loop?'enabled':''} onClick={()=>setLoop(!loop)}>↻</button><span>♪</span><input aria-label="音量" type="range" min="0" max="1" step="0.01" value={volume} onChange={e=>setVolume(Number(e.target.value))}/></div></footer>
    <audio ref={audio} onTimeUpdate={()=>setPosition(audio.current?.currentTime||0)} onDurationChange={()=>{const d=audio.current?.duration;setDuration(d&&Number.isFinite(d)?d:0);}} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>{if(!loop)step(1);}} onError={()=>void mediaError()}/>
  </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
