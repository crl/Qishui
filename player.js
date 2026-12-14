const byId = id => document.getElementById(id)
const media = document.querySelector('video')
const main = document.querySelector('main')
const seek = byId('seek')
const volume = byId('volume')
const queue = byId('queue')
const tracks = ['Raked Light','Stone, Then Water','Moss Hours','Late Koi'].map((title,i)=>({
  title, url:'assets/'+i+'.mp3', length:[232,246,198,167][i],
  cover:['assets/garden.png','assets/438.png','assets/491.png','assets/544.png'][i]
}))
tracks.splice(1,0,{
  title:'闺蜜', video:true, format:'MP4', length:28,
  url:'assets/guimi.mp4', cover:'assets/guimi.jpg'
})
let index = 0
const time = n => Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
function drawQueue(){
  queue.replaceChildren()
  for(let i=1;i<tracks.length;i++){
    const target=(index+i)%tracks.length
    const track=tracks[target]
    const row=document.createElement('button')
    row.className='song'
    const img=new Image()
    img.alt=''
    img.src=track.cover
    const name=document.createElement('span')
    name.textContent=row.title=track.video&&!track.local?track.title+' · 视频演示':track.title
    const duration=document.createElement('time')
    duration.textContent=track.length?time(track.length):'–:––'
    row.append(img,name,duration)
    row.onclick=()=>select(target)
    queue.append(row)
  }
}
function position(){
  const length=tracks[index].length||0
  const value=media.currentTime
  seek.disabled=!length
  seek.max=length
  seek.value=value
  seek.style.setProperty('--fill',100*value/(length||1)+'%')
  byId('clock').textContent=byId('elapsed').textContent=time(value)
  byId('remaining').textContent='−'+time(Math.max(0,length-Math.floor(value)))
}
function failed(){
  byId('hint').textContent='无法播放，请换一首或检查格式'
}
async function play(){
  try{await media.play()}catch(error){if(error.name!=='AbortError') failed()}
}
function select(next,start=true){
  index=(next+tracks.length)%tracks.length
  const track=tracks[index]
  byId('title').textContent=byId('title').title=track.title
  if(!track.video && document.fullscreenElement===media) document.exitFullscreen()
  main.classList.toggle('watching',!!track.video)
  document.querySelector('.caption').textContent=track.video?'NOW WATCHING':'NOW LISTENING'
  byId('artist').textContent=track.video?(track.local?'Local video':'视频演示'):track.local?'Local music':'Kiln & Moss · Garden Hours'
  byId('quality').textContent=track.format||'MP3 · 80 kbps / 24 kHz'
  byId('hint').textContent=track.video?'点击画面播放或暂停':'Every note lands on the glass'
  media.src=track.url
  if(!start) media.currentTime=48
  drawQueue()
  queue.scrollTop=0
  position()
  if(start) play()
}
media.onloadedmetadata=()=>{
  if(media.videoWidth) byId('quality').textContent=tracks[index].format+' · '+media.videoWidth+' × '+media.videoHeight
  if(Number.isFinite(media.duration)) tracks[index].length=Math.round(media.duration)
  position()
}
media.onerror=failed
media.ontimeupdate=position
media.onended=()=>select(index+1)
media.onplay=media.onpause=()=>{
  main.classList.toggle('playing',!media.paused)
  byId('play').ariaLabel=media.paused?'Play':'Pause'
}
byId('play').onclick=()=>media.paused?play():media.pause()
media.onclick=()=>{if(!media.controls) byId('play').click()}
byId('fullscreen').onclick=async()=>{
  if(media.webkitEnterFullscreen && !document.fullscreenEnabled) return media.webkitEnterFullscreen()
  try { await media.requestFullscreen() }
  catch { byId('hint').textContent='当前浏览器不支持全屏' }
}
document.addEventListener('fullscreenchange',()=>{
  media.controls=document.fullscreenElement===media
})
byId('prev').onclick=()=>select(index-1)
byId('next').onclick=()=>select(index+1)
seek.oninput=()=>{media.currentTime=Number(seek.value);position()}
function updateVolume(){
  const level=media.muted?0:Math.round(media.volume*100)
  volume.value=level
  volume.style.setProperty('--fill',level+'%')
  byId('level').textContent=level+'%'
  byId('waves').style.display=level?'':'none'
  byId('mute').ariaLabel=level?'Mute':'Unmute'
}
volume.oninput=()=>{
  media.volume=volume.value/100
  media.muted=false
  updateVolume()
}
byId('mute').onclick=()=>{
  if(!media.volume){media.volume=.58;media.muted=false}
  else media.muted=!media.muted
  updateVolume()
}
function importMedia(files){
  const isVideo=f=>f.type.startsWith('video/')||/\.(mp4|m4v|webm|mov|mkv|ogv)$/i.test(f.name)
  const songs=Array.from(files).filter(f=>isVideo(f)||f.type.startsWith('audio/')||/\.(mp3|wav|m4a|flac|aac|ogg|opus)$/i.test(f.name))
  if(!songs.length){byId('hint').textContent='请选择音频或视频文件';return}
  const first=tracks.length
  for(const file of songs){
    const track={local:true,title:file.name.replace(/\.[^.]+$/,''),format:file.name.split('.').pop().toUpperCase(),url:URL.createObjectURL(file),cover:garden}
    track.video=isVideo(file)
    tracks.push(track)
    const probe=document.createElement(track.video?'video':'audio')
    probe.preload='metadata'
    probe.onloadedmetadata=()=>{
      if(Number.isFinite(probe.duration)) track.length=Math.round(probe.duration)
      drawQueue()
    }
    probe.src=track.url
  }
  select(first)
}
byId('add').onclick=byId('open').onclick=()=>byId('files').click()
byId('files').onchange=e=>{importMedia(e.target.files);e.target.value=''}
addEventListener('dragover',e=>e.preventDefault())
addEventListener('drop',e=>{e.preventDefault();importMedia(e.dataTransfer.files)})
addEventListener('keydown',e=>{
  if(e.ctrlKey&&e.key.toLowerCase()==='o'){e.preventDefault();byId('files').click()}
  if(e.code==='Space'&&!media.controls&&!e.target.closest('button')){e.preventDefault();byId('play').click()}
})
media.volume=.58
media.onvolumechange=updateVolume
updateVolume()
select(0,false)
