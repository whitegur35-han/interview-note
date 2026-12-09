import {copyFile,mkdir,mkdtemp,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia,renderStill,selectComposition} from '@remotion/renderer';
import {writeScore} from './score.mjs';
import {chapters,fps,introSeconds,chapterSeconds,durationSeconds} from './process-scenes.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const output=join(root,'output');
const browserExecutable=process.env.REMOTION_BROWSER_EXECUTABLE || undefined;
const preview=process.argv.includes('--preview');
const captions=process.argv.includes('--narrated');
const voiceDir=join(output,'process-local-voice');
const prompts=await readFile(join(root,'..','prompts.md'),'utf8');

await mkdir(output,{recursive:true});
const publicDir=await mkdtemp(join(output,'process-assets-'));
try {
  for (const [index,chapter] of chapters.entries()) {
    if (!prompts.includes(chapter.prompt)) throw new Error('Missing original prompt: '+chapter.title);
    for (const side of ['before','after']) {
      await copyFile(join(root,'..','screenshots',chapter[side]),join(publicDir,index+'-'+side+'.png'));
    }
  }
  let timing=[];
  if (captions) {
    try { timing=JSON.parse(await readFile(join(voiceDir,'timing.json'),'utf8')); }
    catch (error) { if(!preview || error.code!=='ENOENT') throw error; }
    for (const clip of timing) await copyFile(join(voiceDir,clip.file),join(publicDir,clip.file));
  }
  const inputProps={captions,timing};
  await writeScore(join(publicDir,'score.wav'),durationSeconds);
  const serveUrl=await bundle({entryPoint:join(root,'Process.jsx'),publicDir});
  const composition=await selectComposition({serveUrl,id:'InterviewNoteProcess',browserExecutable,inputProps});
  if (preview) {
    for (const index of chapters.keys()) {
      for (const second of [4,16]) {
        const frame=(introSeconds+index*chapterSeconds+second)*fps;
        await renderStill({composition,serveUrl,browserExecutable,inputProps,frame,output:join(output,(captions?'process-caption-':'process-')+index+'-'+second+'.png')});
      }
    }
  } else {
    let last=-1;
    await renderMedia({composition,serveUrl,browserExecutable,inputProps,codec:'h264',audioCodec:'aac',
      outputLocation:join(output,captions?'interview-note-process-narrated.mp4':'interview-note-process.mp4'),concurrency:6,
      onProgress:({progress})=>{
        const percent=Math.floor(progress*10)*10;
        if (percent>last) {
          last=percent;
          console.log('Render '+percent+'%');
        }
      }});
  }
} finally {
  await rm(publicDir,{recursive:true,force:true});
}
