import {execFileSync} from 'node:child_process';
import {copyFile,readdir,mkdir,mkdtemp,readFile,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {RenderInternals,renderMedia,renderStill,selectComposition} from '@remotion/renderer';
import {writeScore} from './score.mjs';

const root = fileURLToPath(new URL('.',import.meta.url));
const output = join(root,'output');
const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE || undefined;
await mkdir(output,{recursive:true});
const publicDir = await mkdtemp(join(output,'trailer-assets-'));
try {
  const assets = JSON.parse(await readFile(join(root,'assets.json'),'utf8'));
  await Promise.all(assets.map(([name,source])=>
    copyFile(join(root,'..','screenshots',source),join(publicDir,name+'.png'))));
  for(const file of await readdir(join(root,'assets'))){
    if(/\.(png|wav)$/.test(file)) await copyFile(join(root,'assets',file),join(publicDir,file));
  }
  await writeScore(join(publicDir,'score.wav'));
  const serveUrl = await bundle({entryPoint:join(root,'Trailer.jsx'),publicDir});
  const composition = await selectComposition({serveUrl,id:'InterviewNoteTrailer',browserExecutable});
  if(process.argv.includes('--preview')){
    for (const [name,frame] of [['opening',90],['questions',850],['questions-detail',1000],['practice',1240],['closing',1690]]) {
      await renderStill({composition,serveUrl,frame,browserExecutable,output:join(output,'trailer-'+name+'.png')});
    }
  } else {
    const intermediate = join(publicDir,'rendered.mp4');
    const finalized = join(publicDir,'finalized.mp4');
    let reported=-1;
    await renderMedia({composition,serveUrl,browserExecutable,codec:'h264',audioCodec:'aac',
      outputLocation:intermediate,concurrency:4,
      onProgress:({progress})=>{
        const milestone=Math.floor(progress*10)*10;
        if(milestone>reported){reported=milestone;console.log('Render '+milestone+'%');}
      }});
    // Leave room for AAC encoder padding while retaining all 1,800 video frames.
    const ffmpeg = RenderInternals.getExecutablePath({type:'ffmpeg',indent:false,logLevel:'error',binariesDirectory:null});
    const audioEnd = composition.durationInFrames/composition.fps - 0.05;
    execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-i',intermediate,
      '-map','0:v:0','-map','0:a:0','-c:v','copy','-af','atrim=duration='+audioEnd,
      '-c:a','aac','-b:a','192k','-movflags','+faststart',finalized],{stdio:'inherit'});
    await rename(finalized,join(output,'interview-note-trailer-v2.mp4'));
  }
} finally {
  await rm(publicDir,{recursive:true,force:true});
}
