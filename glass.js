// Use a data URL so WebGL can sample the wallpaper even when opened via file://.
const picker = document.getElementById('wallpapers')
const photo = new Image()
let updateGlass
photo.onload = () => {
  document.body.style.backgroundImage = 'url(' + photo.src + ')'
  if (updateGlass) updateGlass()
  else updateGlass = initGlass(photo)
}
function chooseScene(index) {
  photo.src = wallpapers[index][1]
  Array.from(picker.children).forEach((button,i) => button.setAttribute('aria-pressed',i===index))
  try { localStorage.setItem('garden.scene',index) } catch {}
}
wallpapers.forEach(([name,url],index) => {
  const button = document.createElement('button')
  const label = document.createElement('span')
  label.textContent = name
  button.append(label)
  button.style.backgroundImage = 'url(' + url + ')'
  button.onclick = () => {
    chooseScene(index)
    picker.hidePopover()
  }
  picker.append(button)
})
let saved = 0
try { saved = Number(localStorage.getItem('garden.scene')) } catch {}
chooseScene(wallpapers[saved] ? saved : 0)

function initGlass(image) {
  const canvas = document.querySelector('canvas')
  const gl = canvas.getContext('webgl', {alpha:false, antialias:false})
  if (!gl) return
  const program = gl.createProgram()
  function attach(type, code) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }
  attach(gl.VERTEX_SHADER, `
    attribute vec2 pos;
    varying vec2 uv;
    void main(){
      uv = pos * vec2(.5,-.5) + .5;
      gl_Position = vec4(pos,0.,1.);
    }`)
  attach(gl.FRAGMENT_SHADER, `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D scene, normals;
    uniform vec2 origin, scale;
    uniform bool portrait;
    void main(){
      vec2 n = (texture2D(normals,uv).rg*255.-128.)/128.;
      vec2 p = uv + n*.044;
      // Rounded glass bevel refracts the grooves close to each edge.
      vec2 q = abs(p-.5);
      vec2 edge = pow(q*2.,vec2(35.));
      p -= sign(p-.5)*edge*.024;
      float split = .392 + .018*cos(p.y*8.);
      float dark = 1.-smoothstep(split-.048,split+.078,p.x);
      if(portrait) dark = 1.-smoothstep(.41,.60,p.y);
      vec3 sand = texture2D(scene,origin+p*scale).rgb;
      if(portrait) sand*=.78;
      vec3 color = mix(sand*.78+.05, vec3(.026,.025,.031), dark);
      float shine = dot(n,vec2(-.78,-.63));
      color += .095*length(n) + .24*shine + .82*smoothstep(.48,.83,shine);
      color += .06*(edge.x+edge.y);
      gl_FragColor = vec4(color,1.);
    }`)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  const pos = gl.getAttribLocation(program,'pos')
  gl.enableVertexAttribArray(pos)
  gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0)
  const uniform = key => gl.getUniformLocation(program,key)
  function texture(slot,name){
    gl.activeTexture(gl.TEXTURE0+slot)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.uniform1i(uniform(name),slot)
  }
  texture(0,'scene')
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
  texture(1,'normals')
  let w,h,current,previous,pixels,frame,last,until
  function resize(){
    const box = canvas.getBoundingClientRect()
    const ratio = Math.max(innerWidth/image.width,innerHeight/image.height)
    const sw = image.width*ratio, sh = image.height*ratio
    const density = Math.min(devicePixelRatio,2)
    canvas.width = box.width*density
    canvas.height = box.height*density
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.uniform2f(uniform('origin'),.5+(box.left-innerWidth/2)/sw,.5+(box.top-innerHeight/2)/sh)
    gl.uniform2f(uniform('scale'),box.width/sw,box.height/sh)
    gl.uniform1i(uniform('portrait'),matchMedia('(max-aspect-ratio:4/5)').matches)
    w = 192
    h = Math.round(w*box.height/box.width)
    current = new Float32Array(w*h)
    previous = current.slice()
    pixels = new Uint8ClampedArray(w*h*4).fill(128)
    render()
  }
  function render(){
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(pixels.buffer))
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
  // Damped wave equation with reflecting boundaries. Only redraw while moving.
  function step(){
    for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++){
      const k=y*w+x
      const dx=current[k-1]+current[k+1]
      const dy=current[k-w]+current[k+w]
      previous[k]=((dx+dy)*.48+.08*current[k]-previous[k])*.988
      pixels[k*4]=128+320*(current[k-1]-current[k+1])
      pixels[k*4+1]=128+320*(current[k-w]-current[k+w])
    }
    ;[previous,current]=[current,previous]
  }
  function animate(now){
    if(now>until){
      current.fill(0)
      previous.fill(0)
      pixels.fill(128)
      frame=0
    }else{
      last=Math.max(last,now-50)
      while(last<now){step();last+=1000/120}
      frame=requestAnimationFrame(animate)
    }
    render()
  }
  let recent=-100
  function disturb(e){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const now=performance.now()
    if(e.type==='pointermove' && now-recent<24) return
    recent=now
    const box=canvas.getBoundingClientRect()
    const cx=Math.round((e.clientX-box.left)*w/box.width)
    const cy=Math.round((e.clientY-box.top)*h/box.height)
    const strength=e.type==='pointerdown'?2.6:1.1
    for(let y=-7;y<=7;y++) for(let x=-7;x<=7;x++){
      if(cx+x<1||cx+x>=w-1||cy+y<1||cy+y>=h-1) continue
      current[(cy+y)*w+cx+x]+=strength*Math.exp(-(x*x+y*y)/12)
    }
    until=now+4400
    if(!frame){last=now;frame=requestAnimationFrame(animate)}
  }
  resize()
  addEventListener('resize',resize)
  new ResizeObserver(resize).observe(canvas)
  for(const type of ['pointermove','pointerdown']) canvas.parentElement.addEventListener(type,disturb)
  return () => {
    gl.activeTexture(gl.TEXTURE0)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
    gl.activeTexture(gl.TEXTURE1)
    resize()
  }
}
