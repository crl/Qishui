const byId = id => document.getElementById(id)
const audio = document.querySelector('audio')
const main = document.querySelector('main')
const seek = byId('seek')
const volume = byId('volume')
const queue = byId('queue')
const tracks = ['Raked Light','Stone, Then Water','Moss Hours','Late Koi'].map((title,i)=>({
  title, url:'assets/'+i+'.mp3', length:[232,246,198,167][i],
  cover:['assets/garden.png','assets/438.png','assets/491.png','assets/544.png'][i]
}))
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
    name.textContent=row.title=track.title
    const duration=document.createElement('time')
    duration.textContent=track.length?time(track.length):'–:––'
    row.append(img,name,duration)
    row.onclick=()=>select(target)
    queue.append(row)
  }
}
function position(){
  const length=tracks[index].length||0
  const value=audio.currentTime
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
  try{await audio.play()}catch(error){if(error.name!=='AbortError') failed()}
}
function select(next,start=true){
  index=(next+tracks.length)%tracks.length
  const track=tracks[index]
  byId('title').textContent=byId('title').title=track.title
  byId('artist').textContent=track.local?'Local music':'Kiln & Moss · Garden Hours'
  byId('quality').textContent=track.local?track.format:'MP3 · 80 kbps / 24 kHz'
  byId('hint').textContent='Every note lands on the glass'
  audio.src=track.url
  if(!start) audio.currentTime=48
  drawQueue()
  queue.scrollTop=0
  position()
  if(start) play()
}
audio.onloadedmetadata=()=>{
  if(Number.isFinite(audio.duration)) tracks[index].length=Math.round(audio.duration)
  position()
}
audio.onerror=failed
audio.ontimeupdate=position
audio.onended=()=>select(index+1)
audio.onplay=audio.onpause=()=>{
  main.classList.toggle('playing',!audio.paused)
  byId('play').ariaLabel=audio.paused?'Play':'Pause'
}
byId('play').onclick=()=>audio.paused?play():audio.pause()
byId('prev').onclick=()=>select(index-1)
byId('next').onclick=()=>select(index+1)
seek.oninput=()=>{audio.currentTime=Number(seek.value);position()}
function updateVolume(){
  const level=audio.muted?0:Math.round(audio.volume*100)
  volume.value=level
  volume.style.setProperty('--fill',level+'%')
  byId('level').textContent=level+'%'
  byId('waves').style.display=level?'':'none'
  byId('mute').ariaLabel=level?'Mute':'Unmute'
}
volume.oninput=()=>{
  audio.volume=volume.value/100
  audio.muted=false
  updateVolume()
}
byId('mute').onclick=()=>{
  if(!audio.volume){audio.volume=.58;audio.muted=false}
  else audio.muted=!audio.muted
  updateVolume()
}
function importMusic(files){
  const songs=Array.from(files).filter(f=>f.type.startsWith('audio/')||/\.(mp3|wav|m4a|flac|aac|ogg|opus)$/i.test(f.name))
  if(!songs.length){byId('hint').textContent='请选择音频文件';return}
  const first=tracks.length
  for(const file of songs){
    const track={local:true,title:file.name.replace(/\.[^.]+$/,''),format:file.name.split('.').pop().toUpperCase(),url:URL.createObjectURL(file),cover:garden}
    tracks.push(track)
    const probe=new Audio()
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
byId('files').onchange=e=>{importMusic(e.target.files);e.target.value=''}
addEventListener('dragover',e=>e.preventDefault())
addEventListener('drop',e=>{e.preventDefault();importMusic(e.dataTransfer.files)})
addEventListener('keydown',e=>{
  if(e.ctrlKey&&e.key.toLowerCase()==='o'){e.preventDefault();byId('files').click()}
  if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();byId('play').click()}
})
audio.volume=.58
updateVolume()
select(0,false)
