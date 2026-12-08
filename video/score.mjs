import {writeFile} from 'node:fs/promises';

// Original instrumental bed, synthesized locally at 24 kHz.
export async function writeScore(path) {
  const rate = 24000;
  const seconds = 60;
  const samples = rate*seconds;
  const wave = Buffer.alloc(44+samples*2);
  wave.write('RIFF'); wave.writeUInt32LE(wave.length-8,4);
  wave.write('WAVEfmt ',8); wave.writeUInt32LE(16,16);
  wave.writeUInt16LE(1,20); wave.writeUInt16LE(1,22);
  wave.writeUInt32LE(rate,24); wave.writeUInt32LE(rate*2,28);
  wave.writeUInt16LE(2,32); wave.writeUInt16LE(16,34);
  wave.write('data',36); wave.writeUInt32LE(samples*2,40);
  const chords = [[48,55,59,64],[45,52,55,60],[41,48,55,57],[43,50,57,59]];
  const frequency = note => 440*2**((note-69)/12);
  const sine = (note,t) => Math.sin(2*Math.PI*frequency(note)*t);
  for(let i=0;i<samples;i++) {
    const t=i/rate;
    const bar=Math.floor(t/2.4);
    const chord=chords[bar%chords.length];
    const barTime=t%2.4;
    const noteTime=t%0.3;
    const note=chord[Math.floor(barTime/0.3)%4]+12;
    const pad=chord.reduce((sum,pitch)=>sum+sine(pitch,t),0)*0.08*
      Math.min(1,barTime/0.3,(2.4-barTime)/0.4);
    const pluck=(sine(note,noteTime)+0.22*sine(note+12,noteTime))*0.26*
      Math.min(1,noteTime/0.015)*Math.exp(-12*noteTime);
    const envelope=Math.min(1,t/0.7,(seconds-t)/1.6);
    wave.writeInt16LE(Math.round((pad+pluck)*envelope*28000),44+i*2);
  }
  await writeFile(path,wave);
}
