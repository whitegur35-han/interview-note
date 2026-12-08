import React from 'react';
import narration from './narration.json';
import {
  AbsoluteFill, Audio, Composition, Img, Sequence, interpolate,
  registerRoot, staticFile, useCurrentFrame,
} from 'remotion';

const scenes = [
  {duration:8, tag:'대입 면접을 지도하는 선생님께', title:['면접 준비를','한곳에서'], detail:'학생별 일정, 질문지, 연습 기록을 한눈에.', shot:'home'},
  {duration:8, tag:'학생 관리', title:['학생 등록은','엑셀로 한 번에'], detail:'여러 학생과 지원 정보를 함께 등록하세요.', shot:'students'},
  {duration:10, tag:'면접 일정', title:['날짜를 누르면','연습 일정까지'], detail:'면접·발표일을 확인하고 달력에서 모의면접을 예약하세요.', shot:'calendar'},
  {duration:10, tag:'질문 만들기', title:['대학·학과에 맞춰','질문지 준비'], detail:'기본 질문을 보거나 맞춤 질문을 만들어 저장하세요.', shot:'questions'},
  {duration:10, tag:'면접 연습', title:['답변과 피드백을','한 페이지에'], detail:'회차별 기록을 보며 다음 연습에서 보완할 점을 찾으세요.', shot:'practice'},
  {duration:8, tag:'브라우저에 저장', title:['연습이 쌓이면','다음 지도가 쉬워집니다'], detail:'질문지와 연습 기록을 다시 열어보고 이어서 지도하세요.', shot:'practice-history'},
  {duration:6, tag:'대입 면접 지도 도구', title:['면접노트'], detail:'가상 자료로 지금 체험해 보세요.', shot:'home', end:true},
];
const fps = 30;
const ease = (frame, from, to) => interpolate(frame,[from,to],[0,1],{
  extrapolateLeft:'clamp',extrapolateRight:'clamp',easing:t=>1-(1-t)**3,
});
const bg = '#101c37';
const white = '#f4f7ff';
const blue = '#9dbdff';

function Scene({scene,index}) {
  const frame = useCurrentFrame();
  const intro = ease(frame,0,15);
  const card = ease(frame,2,22);
  const closing = 1-ease(frame,scene.duration*fps-8,scene.duration*fps);
  const enter = scene.end || index === 0 ? 1 : intro;
  const screenshotPan = (scene.shot==='calendar' ? 700 : 440)*ease(frame,50,220);
  return <AbsoluteFill style={{opacity:closing,overflow:'hidden',
    background:'radial-gradient(ellipse at 83% 39%, #254d9e 0%, #172e58 38%, #101c37 72%)'}}>
    <div style={{position:'absolute',top:65,left:90,display:'flex',alignItems:'center',gap:16,fontWeight:800,fontSize:28}}>
      <div style={{width:38,height:38,borderRadius:12,background:'#477eff',display:'grid',placeItems:'center'}}>✓</div>
      면접노트
    </div>
    <div style={{position:'absolute',left:90,top:scene.end?315:300,width:690,
      opacity:enter,transform:'translateY('+((1-enter)*24)+'px)'}}>
      <div style={{fontSize:29,fontWeight:750,color:blue,marginBottom:25}}>{scene.tag}</div>
      <div style={{fontSize:scene.end?116:index===5?63:85,lineHeight:1.15,letterSpacing:'-4px',fontWeight:900}}>
        {scene.title.map(line=><div key={line}>{line}</div>)}
      </div>
      <div style={{fontSize:33,lineHeight:1.52,color:'#dee8ff',marginTop:40,maxWidth:600,wordBreak:'keep-all'}}>{scene.detail}</div>
      {scene.end && <div style={{display:'inline-block',marginTop:46,padding:'18px 23px',borderRadius:16,
        background:'#244781',fontSize:25,fontWeight:700}}>whitegur35-han.github.io/interview-note/</div>}
    </div>
    <div style={{position:'absolute',top:193,left:795,width:1035,opacity:card,
      transform:'translateX('+((1-card)*56)+'px)'}}>
      <div style={{height:660,borderRadius:24,overflow:'hidden',background:'#eff3fa',
        border:'2px solid #7890b8',boxShadow:'0 25px 80px #0007'}}>
        <div style={{height:38,background:'#dbe7fd',display:'flex',alignItems:'center',gap:9,paddingLeft:19}}>
          {['#7191ce','#93addb','#acc2e8'].map(color=><span key={color} style={{width:9,height:9,borderRadius:20,background:color}} />)}
        </div>
        <Img src={staticFile((scene.shot==='questions' && frame>=150 ? 'questions-detail' : scene.shot)+'.png')} style={['calendar','practice'].includes(scene.shot)
          ? {width:'100%',display:'block',transform:'translateY(-' + screenshotPan + 'px)'}
          : {width:'100%',height:622,objectFit:'contain',objectPosition:'center top'}} />
      </div>
      <div style={{textAlign:'right',color:'#c8d9ff',fontSize:20,marginTop:16}}>앱 화면 · 가상 자료</div>
    </div>
    <div style={{position:'absolute',left:90,right:90,bottom:28,display:'flex',gap:8}}>
      {scenes.map((item,i)=><div key={i} style={{height:5,borderRadius:5,flex:item.duration,
        background:i<=index?'#94b7ff':'#ffffff26'}} />)}
    </div>
  </AbsoluteFill>;
}

function Captions() {
  const frame=useCurrentFrame();
  const line=narration.find(item=>frame>=Math.round(item.start*fps)&&frame<Math.round(item.end*fps));
  return line ? <div style={{position:'absolute',zIndex:10,bottom:65,left:100,right:100,textAlign:'center'}}>
    <span style={{display:'inline-block',background:'#071020ee',padding:'17px 32px',borderRadius:14,color:'#fff',fontSize:36,fontWeight:700,lineHeight:1.4}}>{line.text}</span>
  </div> : null;
}
function Trailer() {
  let start = 0;
  return <AbsoluteFill style={{background:bg,color:white,fontFamily:'Malgun Gothic, Noto Sans CJK KR, sans-serif'}}>
    <Audio src={staticFile('score.wav')} volume={0.10} />
    <Captions />
    {narration.map((line,index)=><Sequence key={'voice'+index} from={Math.round(line.start*fps)} durationInFrames={Math.round((line.end-line.start)*fps)}>
      <Audio src={staticFile('voice-'+index+'.wav')} playbackRate={line.rate} />
    </Sequence>)}
    {scenes.map((scene,index)=>{
      const from = start;
      start += scene.duration*fps;
      return <Sequence key={index} from={from} durationInFrames={scene.duration*fps}>
        <Scene scene={scene} index={index} />
      </Sequence>;
    })}
  </AbsoluteFill>;
}

registerRoot(()=><Composition id="InterviewNoteTrailer" component={Trailer}
  width={1920} height={1080} fps={fps}
  durationInFrames={scenes.reduce((total,scene)=>total+scene.duration*fps,0)} />);
