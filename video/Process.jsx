import React from 'react';
import {cues} from './process-narration.mjs';
import {AbsoluteFill, Audio, Composition, Img, Sequence, interpolate, registerRoot, staticFile, useCurrentFrame} from 'remotion';
import {chapters, fps, introSeconds, chapterSeconds, outroSeconds, durationSeconds} from './process-scenes.mjs';

const paper = '#f6f4ef';
const ink = '#18283a';
const blue = '#214bd2';
const line = '#d6dce5';
const font = '"Malgun Gothic", "Noto Sans CJK KR", sans-serif';

function Page({label, children}) {
  return <AbsoluteFill style={{background:paper,color:ink,fontFamily:font,padding:'46px 72px',boxSizing:'border-box'}}>
    <div style={{borderBottom:'1px solid '+line,paddingBottom:18,display:'flex',justifyContent:'space-between',
      color:'#4a5c72',fontWeight:700,fontSize:24}}>
      <span>면접노트 / 만든 과정</span><span>{label}</span>
    </div>
    {children}
  </AbsoluteFill>;
}

function Capture({name,label,description,distance,after,narrated}) {
  const frame=useCurrentFrame();
  const offset=interpolate(frame,[fps*6,fps*12],[0,distance],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
  return <div style={{minWidth:0}}>
    <div style={{display:'flex',alignItems:'center',gap:15,marginBottom:10}}>
      <strong style={{background:after?blue:'#e5e9ef',color:after?'#fff':ink,padding:'8px 16px',borderRadius:8,fontSize:24}}>{label}</strong>
      <span style={{fontSize:24,fontWeight:700}}>{description}</span>
    </div>
    <div style={{height:narrated?458:496,overflow:'hidden',border:'2px solid '+(after?'#5373df':line),borderRadius:14,background:'#fff'}}>
      <Img src={staticFile(name+'.png')} style={{width:'100%',display:'block',transform:'translateY(-'+offset+'px)'}}/>
    </div>
  </div>;
}

function Comparison({chapter,index,narrated}) {
  const seconds=useCurrentFrame()/fps;
  const showReason=seconds>=13;
  return <Page label={chapter.date+'  /  '+String(index+1).padStart(2,'0')}>
    <div style={{fontSize:56,fontWeight:900,letterSpacing:-2,marginTop:22,marginBottom:18}}>{chapter.title}</div>
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:28}}>
      <Capture name={index+'-before'} label="고치기 전" description={chapter.beforeLabel} distance={chapter.offset[0]} narrated={narrated} />
      <Capture name={index+'-after'} label="고친 후" description={chapter.afterLabel} distance={chapter.offset[1]} narrated={narrated} after />
    </div>
    {chapter.history && <div style={{marginTop:14,fontSize:25,fontWeight:750,color:blue}}>
      {chapter.history}
    </div>}
    <div style={{position:'absolute',left:72,right:72,bottom:narrated?126:57,background:showReason?'#e0e9ff':'#fff',
      borderRadius:16,border:'1px solid '+line,padding:'20px 26px',height:151,boxSizing:'border-box'}}>
      <div style={{fontSize:21,fontWeight:800,color:blue,marginBottom:11}}>{showReason?'바꾼 이유':'내가 AI에게 한 요청 · 원문 발췌'}</div>
      <div style={{fontSize:32,fontWeight:700,lineHeight:1.42,wordBreak:'keep-all'}}>{showReason?chapter.reason:'“'+chapter.prompt+'”'}</div>
    </div>
    <div style={{position:'absolute',bottom:narrated?92:22,left:72,right:72,color:'#4a5c72',fontSize:19,display:'flex',justifyContent:'space-between'}}>
      <span>{showReason?chapter.focus:'같은 기능의 실제 전후 화면 · 가상 자료'}</span>
      <span>CHECKLIST.md · prompts.md · screenshots/</span>
    </div>
  </Page>;
}

function Opening() {
  return <Page label="2026.12.05–12.09">
    <div style={{position:'absolute',top:230,left:104,width:940}}>
      <div style={{fontSize:26,fontWeight:800,color:blue,marginBottom:22}}>대입 면접 지도를 위한 웹앱</div>
      <div style={{fontSize:118,fontWeight:900,lineHeight:1.1,letterSpacing:-5}}>면접노트</div>
      <div style={{fontSize:62,fontWeight:800,marginTop:20}}>만든 과정</div>
      <div style={{fontSize:31,lineHeight:1.6,marginTop:34,color:'#4a5c72'}}>코덱스와 앱을 만들고, 직접 사용하며<br/>불편했던 화면과 작업 흐름을 고쳤습니다.</div>
    </div>
    <div style={{position:'absolute',right:92,top:262,width:822,height:560,overflow:'hidden',borderRadius:20,border:'2px solid '+line,background:'#fff'}}>
      <Img src={staticFile('1-after.png')} style={{width:'100%',display:'block'}}/>
    </div>
    <div style={{position:'absolute',left:104,bottom:117,fontSize:26,fontWeight:700,color:blue}}>핵심 개선 5가지 · 실제 화면 비교</div>
  </Page>;
}

function Closing({withVoice}) {
  return <Page label="제작 기록">
    <div style={{marginTop:93,fontSize:62,fontWeight:900,letterSpacing:-2}}>사용하면서 발견한 불편을 고쳤습니다</div>
    <div style={{marginTop:35,display:'grid',gridTemplateColumns:'1fr 1fr',gap:15,maxWidth:1580}}>
      {chapters.map(({title},index)=><div key={title} style={{fontSize:34,fontWeight:700,padding:'18px 21px',borderBottom:'1px solid '+line}}>
        <span style={{color:blue,marginRight:17}}>{String(index+1).padStart(2,'0')}</span>{title}
      </div>)}
    </div>
    <div style={{marginTop:48,fontSize:28,color:'#4a5c72'}}>개선 내역은 CHECKLIST.md, 요청 원문은 prompts.md에 기록했습니다.</div>
    <div style={{marginTop:28,fontSize:31,fontWeight:750,color:blue}}>whitegur35-han.github.io/interview-note/</div>
    {withVoice && <div style={{marginTop:22,fontSize:22,color:"#4a5c72"}}>한국어 내레이션 · Windows Microsoft Heami</div>}
  </Page>;
}

function SpeechCaptions({timing,withVoice}) {
  const frame=useCurrentFrame();
  const active=cues.findIndex((cue,index)=>frame>=Math.round(cue.start*fps) &&
    frame<Math.round((timing[index]?.end ?? cue.end)*fps));
  return <>
    {withVoice && cues.map((cue,index)=><Sequence key={cue.start}
      from={Math.round(cue.start*fps)}
      durationInFrames={Math.round((timing[index].end-cue.start)*fps)}>
      <Audio src={staticFile(timing[index].file)} playbackRate={timing[index].rate} />
    </Sequence>)}
    {active>=0 && <div style={{position:'absolute',left:72,right:72,bottom:16,zIndex:5,
      padding:'12px 24px',borderRadius:10,background:'#18283a',color:'#fff',
      textAlign:'center',fontFamily:font,fontSize:26,lineHeight:1.24,wordBreak:'keep-all',fontWeight:700}}>{cues[active].caption}</div>}
  </>;
}

function ProcessFilm({captions=false,timing=[]}) {
  return <AbsoluteFill style={{background:paper}}>
    <Audio src={staticFile('score.wav')} volume={captions?0.10:0.30}/>
    <Sequence durationInFrames={introSeconds*fps}><Opening /></Sequence>
    {chapters.map((chapter,index)=><Sequence key={chapter.title} from={(introSeconds+index*chapterSeconds)*fps} durationInFrames={chapterSeconds*fps}>
      <Comparison chapter={chapter} index={index} narrated={captions}/>
    </Sequence>)}
    <Sequence from={(durationSeconds-outroSeconds)*fps} durationInFrames={outroSeconds*fps}><Closing withVoice={timing.length===cues.length}/></Sequence>
    {captions && <SpeechCaptions timing={timing} withVoice={timing.length===cues.length}/> }
  </AbsoluteFill>;
}

registerRoot(()=><Composition id="InterviewNoteProcess" component={ProcessFilm} width={1920} height={1080}
  fps={fps} durationInFrames={durationSeconds*fps}/>);
