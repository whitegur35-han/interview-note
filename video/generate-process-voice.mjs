import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {RenderInternals} from '@remotion/renderer';
import {cues} from './process-narration.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const voiceDir=join(root,'output','process-local-voice');
const cuePath=join(voiceDir,'cues.json');
await mkdir(voiceDir,{recursive:true});
await writeFile(cuePath,JSON.stringify(cues));
execFileSync('pwsh.exe',['-NoProfile','-File',join(root,'synthesize-process-voice.ps1'),'-CuePath',cuePath],{stdio:'inherit'});

const probe=RenderInternals.getExecutablePath({
  type:'ffprobe',indent:false,logLevel:'error',binariesDirectory:null,
});
const timing=cues.map(({start,end},index)=>{
  const file='local-voice-'+index+'.wav';
  const duration=Number(execFileSync(probe,['-v','error','-show_entries','format=duration','-of','csv=p=0',join(voiceDir,file)],{encoding:'utf8'}).trim());
  if(!Number.isFinite(duration)||duration<=0) throw new Error('Invalid clip duration: '+file);
  const rate=Math.max(1,duration/(end-start-0.18));
  console.log(file+' · '+duration.toFixed(2)+'s · '+rate.toFixed(2)+'x');
  return {file,rate,end:start+duration/rate+0.12};
});
await writeFile(join(voiceDir,'timing.json'),JSON.stringify(timing,null,2));

const stamp=seconds=>new Date(Math.round(seconds*1000)).toISOString().slice(11,23).replace('.',',');
await writeFile(join(root,'output','interview-note-process-narrated.srt'),cues.map(({start,caption},index)=>
  [index+1,stamp(start)+' --> '+stamp(timing[index].end),caption].join('\n')).join('\n\n')+'\n');
