import { mkdir, writeFile } from 'node:fs/promises';
await mkdir('demo',{recursive:true});
for(const [name,notes]of [['微光 · 演示',[261.63,329.63,392,523.25]],['晚风 · 演示',[220,293.66,349.23,440]]]){
 const rate=44100,length=rate*12,data=Buffer.alloc(44+length*2);
 data.write('RIFF');data.writeUInt32LE(36+length*2,4);data.write('WAVEfmt ',8);data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*2,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(length*2,40);
 for(let i=0;i<length;i++){const t=i/rate,beat=t%0.75,note=notes[Math.floor(t/0.75)%notes.length];const env=Math.min(1,beat*35)*Math.exp(-beat*3)*Math.min(1,(12-t)*3);
 const wave=Math.sin(2*Math.PI*note*t)*0.7+Math.sin(2*Math.PI*note*2*t)*0.15+Math.sin(2*Math.PI*notes[0]/2*t)*0.15;
 data.writeInt16LE(Math.round(wave*env*8000),44+i*2);}
 await writeFile('demo/'+name+'.wav',data);
}
