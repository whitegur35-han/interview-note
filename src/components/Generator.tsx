import {useEffect,useRef,useState} from 'react';
import {ShieldCheck,Upload} from 'lucide-react';
import type {DataProps,InterviewType,QuestionSet} from '../types';
import {interviewTypes,uid} from '../types';
import {createGeminiRequestBody,demoQuestions,generateQuestions,parseGenerationRequest,suspectedPersonalData} from '../lib/ai';
import type {GeneratedContent,GenerationRequest} from '../lib/ai';
import {extractPdf} from '../lib/pdf';
import type {PdfProgress} from '../lib/pdf';
import {catalogReferences,getPassageReferences} from '../lib/referenceCatalog';
import {extractActivityCandidates,generateLocalStudentQuestions,sanitizeStudentText} from '../lib/localStudentQuestions';
import type {ActivityCandidate} from '../lib/localStudentQuestions';
import QuestionSheet from './QuestionSheet';
import Pagination from './Pagination';

interface Props extends DataProps{apiKey:string;demo:boolean;onPractice?:(id:string)=>void}
export default function Generator({data,onChange,apiKey,demo,onPractice}:Props){
 const [library,setLibrary]=useState(false);const [setPage,setSetPage]=useState(1);const [setSearch,setSetSearch]=useState('');const [activityPage,setActivityPage]=useState(1);
 const [type,setType]=useState<InterviewType|''>('');
 const [studentId,setStudentId]=useState('');
 const [university,setUniversity]=useState('');const [department,setDepartment]=useState('');
 const [count,setCount]=useState(10);const [activeSetId,setActiveSetId]=useState('');
 const [error,setError]=useState('');const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);const [reading,setReading]=useState(false);
 const [localText,setLocalText]=useState('');const [fileName,setFileName]=useState('');
 const [activities,setActivities]=useState<ActivityCandidate[]>([]);const [localReviewed,setLocalReviewed]=useState(false);
 const [progress,setProgress]=useState<PdfProgress|null>(null);
 const [preview,setPreview]=useState<GenerationRequest|null>(null);
 const [confirmed,setConfirmed]=useState(false);const [freeConfirmed,setFreeConfirmed]=useState(false);
 const controller=useRef<AbortController|null>(null);const readController=useRef<AbortController|null>(null);
 const latest=useRef({data,onChange});latest.current={data,onChange};
 useEffect(()=>()=>{controller.current?.abort();readController.current?.abort();},[]);
 const currentStudent=data.students.find(s=>s.id===studentId);
 const activeSet=data.questionSets.find(q=>q.id===activeSetId);
 const filteredSets=data.questionSets.filter(q=>[q.title,q.university,q.department,data.students.find(s=>s.id===q.studentId)?.name].filter(Boolean).join(' ').toLowerCase().includes(setSearch.toLowerCase()));
 const currentSetPage=Math.min(setPage,Math.max(1,Math.ceil(filteredSets.length/6)));
 const currentActivityPage=Math.min(activityPage,Math.max(1,Math.ceil(activities.length/3)));
 const universities=[...new Set(catalogReferences.map(r=>r.university))].filter(v=>v!=='공통').sort((a,b)=>a.localeCompare(b,'ko'));
 const passageReferences=type==='제시문'?getPassageReferences({university,department}):[];
 function resetPreview(){setPreview(null);setConfirmed(false);setFreeConfirmed(false);setError('');}
 function clearLocal(){setActivityPage(1);readController.current?.abort();readController.current=null;setReading(false);setProgress(null);setLocalText('');setFileName('');setActivities([]);setLocalReviewed(false);setMessage('');resetPreview();}
 function changeType(value:InterviewType|''){clearLocal();setType(value);}
 function changeStudent(id:string){clearLocal();setStudentId(id);}
 async function loadPdf(file?:File){
  if(!file)return;clearLocal();const abort=new AbortController();readController.current=abort;setReading(true);
  try{
   const text=await extractPdf(file,p=>{if(readController.current===abort&&!abort.signal.aborted)setProgress(p);},abort.signal);
   if(readController.current!==abort||abort.signal.aborted)return;
   const safeText=sanitizeStudentText(text,data.students.map(s=>s.name));
   setFileName('학생부 PDF');setLocalText(safeText);setActivities(extractActivityCandidates(safeText));
   setMessage('학생부를 기기 안에서 읽었습니다. 사용할 활동 내용을 확인해 주세요.');
  }catch(cause){if(readController.current===abort&&!abort.signal.aborted)setError(cause instanceof Error?cause.message:'PDF를 읽지 못했습니다.');}
  finally{if(readController.current===abort){readController.current=null;setReading(false);setProgress(null);}}
 }
 function validateBasics(){
  if(!type){setError('면접 유형을 선택해 주세요.');return false;}
  if(!currentStudent){setError('대상 학생을 선택해 주세요.');return false;}
  if(!university.trim()||!department.trim()){setError('대학과 학과를 입력해 주세요.');return false;}
  return true;
 }
 function addSet(content:GeneratedContent,mode:QuestionSet['mode']){
  if(!type||!currentStudent)return;
  const set:QuestionSet={id:uid(),studentId,applicationId:data.applications.find(a=>a.studentId===studentId&&a.university.trim()===university.trim()&&a.department.trim()===department.trim())?.id||'',university:university.trim(),department:department.trim(),title:`${university.trim()} ${department.trim()} ${type} 질문지`.slice(0,100),type,createdAt:new Date().toISOString(),mode,passage:content.passage,questions:content.questions.map(q=>({...q,id:uid()})),sources:mode==='ai'&&preview?preview.references.map(r=>({...r})):[]};
  const current=latest.current;current.onChange({...current.data,questionSets:[set,...current.data.questionSets]});
  resetPreview();setActiveSetId(set.id);setMessage('');
 }
 function createLocal(){
  setError('');if(!validateBasics())return;
  if(!fileName){setError('대상 학생의 학생부 PDF를 먼저 업로드해 주세요.');return;}
  if(!localReviewed){setError('사용할 활동 내용을 확인한 뒤 확인란을 선택해 주세요.');return;}
  try{addSet(generateLocalStudentQuestions(activities.filter(a=>a.selected).map(a=>sanitizeStudentText(a.text,data.students.map(s=>s.name))),count,department),'local');}
  catch(cause){setError(cause instanceof Error?cause.message:'활동 내용을 확인해 주세요.');}
 }
 function preparePreview(){
  setError('');setMessage('');if(!validateBasics()||type==='학생부')return;
  if(type==='제시문'&&!passageReferences.length){setError('이 대학·학과에 맞는 기출 분석 자료가 아직 없습니다. 다른 대학의 자료로 대신 생성하지 않습니다. 대학·학과를 확인해 주세요.');return;}
  try{
   const payload=parseGenerationRequest({type,university:university.trim(),department:department.trim(),excerpt:'',references:type==='제시문'?passageReferences:[],count,confirmedNonPersonal:true});
   const serialized=JSON.stringify(payload);
   if(suspectedPersonalData(serialized)||data.students.some(s=>s.name.trim().length>=2&&serialized.includes(s.name.trim())))throw Error('PERSONAL_DATA');
   setPreview(payload);setConfirmed(false);setFreeConfirmed(false);
  }catch{setError('대학·학과 입력에 개인정보가 없는지 확인해 주세요. 학생 이름과 활동 내용은 AI로 보내지 않습니다.');}
 }
 async function requestGeneration(){
  if(!preview||!confirmed||!freeConfirmed||busy||demo)return;
  setBusy(true);setError('');const abort=new AbortController();controller.current=abort;
  try{const content=await generateQuestions(apiKey,preview,abort.signal);if(!abort.signal.aborted)addSet(content,'ai');}
  catch(cause){setError(cause instanceof Error?cause.message:'질문 생성에 실패했습니다.');}
  finally{setBusy(false);controller.current=null;}
 }
 function openSet(id:string){resetPreview();setActiveSetId(id);}
 function deleteSet(){
  if(!activeSet)return;
  if(data.practices.some(p=>p.questionSetId===activeSet.id)){setError('모의면접에서 사용하는 질문지는 삭제할 수 없습니다.');return;}
  if(!window.confirm('이 질문지를 삭제할까요?'))return;
  onChange({...data,questionSets:data.questionSets.filter(q=>q.id!==activeSet.id)});setActiveSetId('');
 }
 if(activeSet)return <>{error&&<div className="alert error no-print" role="alert">{error}</div>}<QuestionSheet set={activeSet} studentName={data.students.find(s=>s.id===activeSet.studentId)?.name||''} onBack={()=>{setActiveSetId('');setLibrary(true);setError('');}} onUpdate={patch=>onChange({...data,questionSets:data.questionSets.map(q=>q.id===activeSet.id?{...q,...patch}:q)})} onDelete={deleteSet} onPractice={onPractice}/></>;
 if(library)return <div className="generator-page"><header className="page-heading"><div><p className="eyebrow">QUESTION LIBRARY</p><h1>저장한 질문지</h1><p className="muted">학생·대학·학과·제목으로 찾아 질문지를 열어 보세요.</p></div><button className="btn primary" onClick={()=>setLibrary(false)}>+ 새 질문지 만들기</button></header><section className="panel"><label className="field">질문지 검색<input value={setSearch} onChange={e=>{setSetSearch(e.target.value);setSetPage(1);}} placeholder="학생, 대학, 학과 또는 제목"/></label><div className="compact-list">{filteredSets.slice((currentSetPage-1)*6,currentSetPage*6).map(q=><button className="list-card" key={q.id} onClick={()=>openSet(q.id)}><strong>{q.title}</strong><p className="muted">{data.students.find(s=>s.id===q.studentId)?.name||'학생 연결 없음'} · {q.type} · 본질문 {q.questions.length}개 · {q.mode==='local'?'로컬 초안':q.mode==='demo'?'고정 예시':q.mode==='ai'?'AI 생성':'직접 작성'}</p></button>)}</div>{!filteredSets.length&&<p className="empty-state">검색에 맞는 질문지가 없습니다.</p>}<Pagination page={currentSetPage} total={filteredSets.length} pageSize={6} onPage={setSetPage} label="저장한 질문지"/></section></div>;
 return <div className="generator-page">
  <header className="page-heading"><div><p className="eyebrow">QUESTION STUDIO</p><h1>질문 생성기</h1><p className="muted">유형과 학생을 선택하면 필요한 단계만 보여드려요.</p></div><div className="toolbar"><span className="badge"><ShieldCheck size={15}/> 학생 기록은 내 기기에</span><button className="btn secondary" onClick={()=>setLibrary(true)}>저장한 질문지 ({data.questionSets.length})</button></div></header>
  {error&&<div className="alert error" role="alert">{error}</div>}{message&&<p className="alert" role="status">{message}</p>}
  <section className="panel" aria-label="질문지 기본 설정"><h2>어떤 면접을 준비하나요?</h2>
   <fieldset className="form-grid" disabled={busy}>
    <label className="field">면접 유형<select required value={type} onChange={e=>changeType(e.target.value as InterviewType|'')}><option value="">유형 선택</option>{interviewTypes.map(t=><option key={t}>{t}</option>)}</select></label>
    <label className="field">대상 학생<select required value={studentId} onChange={e=>changeStudent(e.target.value)}><option value="">학생 선택</option>{data.students.map(s=><option key={s.id} value={s.id}>{s.number} {s.name}</option>)}</select></label>
    <label className="field">대학<input required list="generator-universities" maxLength={100} value={university} onChange={e=>{setUniversity(e.target.value);resetPreview();}} placeholder="예: 고려대학교"/><datalist id="generator-universities">{universities.map(v=><option key={v} value={v}/>)}</datalist></label>
    <label className="field">학과·전공<input required maxLength={100} value={department} onChange={e=>{setDepartment(e.target.value);resetPreview();}} placeholder="예: 경영학과"/></label>
    <label className="field">본질문 수<select value={count} onChange={e=>{setCount(Number(e.target.value));resetPreview();}}>{Array.from({length:10},(_,i)=>i+1).map(n=><option key={n} value={n}>{n}개</option>)}</select></label>
   </fieldset>
   {!data.students.length&&<p className="alert">학생 관리 탭에서 학생을 먼저 등록해 주세요.</p>}
   <p className="muted">본질문과 별도 꼬리질문을 한 세트로 저장합니다. 대상 학생은 기기 안에서만 연결합니다.</p>
  </section>
  {type==='학생부'&&<section className="panel" aria-label="학생부 로컬 질문 생성"><h2>학생부에서 질문 만들기</h2><p className="muted">PDF를 이 기기에서 읽고 선택한 활동에 맞춘 질문 초안을 만듭니다. 외부 AI 전송과 API 키가 필요 없습니다.</p>
   <label className="field"><span><Upload size={16}/> 학생부 PDF 업로드</span><input type="file" accept=".pdf,application/pdf" disabled={busy||reading||!currentStudent} onChange={e=>{void loadPdf(e.target.files?.[0]);e.target.value='';}}/></label>
   {!currentStudent&&<p className="muted">대상 학생을 먼저 선택해 주세요.</p>}
   {reading&&<div role="status"><p>{progress?`${progress.page}/${progress.total}쪽 · ${progress.status}`:'학생부 읽는 중…'}</p><progress max={1} value={progress?(progress.page-1+progress.progress)/progress.total:0}/><button className="btn secondary" onClick={()=>{clearLocal();setMessage('학생부 읽기를 취소했습니다.');}}>PDF 읽기 취소</button></div>}
   {!!fileName&&<><p className="muted">읽은 파일: {fileName} · 원본은 저장하지 않습니다.</p><details><summary>인식된 전체 내용 확인·수정</summary><label className="field">학생부 인식 내용<textarea rows={8} value={localText} onChange={e=>{setLocalText(e.target.value);setLocalReviewed(false);setActivities([]);}}/></label><button className="btn secondary" onClick={()=>{setActivities(extractActivityCandidates(localText));setLocalReviewed(false);}}>활동 내용 다시 찾기</button></details>
   <h3>질문에 사용할 활동</h3><p className="muted">활동 내용을 확인·수정하고 사용할 항목만 선택하세요. 선택한 짧은 근거와 질문만 이 브라우저에 저장합니다.</p>
   {!activities.length&&<p className="alert">읽을 수 있는 활동 문장을 찾지 못했습니다. 인식 내용을 확인·수정한 뒤 활동 내용을 다시 찾아 주세요.</p>}
   {activities.slice((currentActivityPage-1)*3,currentActivityPage*3).map((a,offset)=>{const i=(currentActivityPage-1)*3+offset;return <article className="list-card" key={a.id}><label className="checkbox-field"><input type="checkbox" checked={a.selected} onChange={e=>{setActivities(items=>items.map(v=>v.id===a.id?{...v,selected:e.target.checked}:v));setLocalReviewed(false);}}/> 활동 {i+1} 사용</label><label className="field">활동 {i+1} 내용<textarea rows={3} maxLength={600} value={a.text} onChange={e=>{setActivities(items=>items.map(v=>v.id===a.id?{...v,text:e.target.value}:v));setLocalReviewed(false);}}/></label></article>;})}<Pagination page={currentActivityPage} total={activities.length} pageSize={3} onPage={setActivityPage} label="학생부 활동"/>
   <label className="checkbox-field"><input type="checkbox" checked={localReviewed} onChange={e=>setLocalReviewed(e.target.checked)}/> 선택한 활동이 대상 학생의 기록과 일치함을 확인했습니다.</label></>}
   <button className="btn primary" disabled={reading||busy} onClick={createLocal}>학생부 질문지 만들기</button><p className="muted">로컬 초안은 활동별 질문 틀을 적용한 결과이며 AI 분석이 아닙니다.</p>
  </section>}
  {type==='인적성'&&<section className="panel"><h2>기본 인적성 질문</h2><p>지원동기 · 학업계획 · 졸업 후 진로 · 인상 깊은 활동 · 장단점</p><p className="muted">대학·학과만 AI에 전달합니다. 학생부 업로드는 필요 없습니다.</p></section>}
  {type==='제시문'&&<section className="panel"><h2>기출을 참고한 새 제시문</h2><p className="muted">해당 대학·계열의 기출 분석 자료를 참고해 AI가 연습용 제시문·질문·예시 답안을 만듭니다. 학생부는 필요 없습니다.</p>{university&&department&&<p className={passageReferences.length?'muted':'alert'}>{passageReferences.length?'해당 대학의 기출 분석 자료가 준비되어 있습니다.':'이 대학·학과에 맞는 기출 분석 자료가 아직 없습니다. 대학·학과를 확인해 주세요.'}</p>}</section>}
  {type&&type!=='학생부'&&<section className="panel"><h2>질문지 생성</h2><button className="btn primary" disabled={busy||demo} onClick={preparePreview}>AI 생성 준비</button>{demo&&<p className="muted">가상 체험에서는 외부 API를 호출하지 않습니다.</p>}
   {preview&&<div className="transmission-preview"><h3>{preview.university} · {preview.department} · 본질문 {preview.count}개</h3><details><summary>전송 내용 확인</summary><p>학생 이름·학생부·답변은 보내지 않습니다. 대학·학과{type==='제시문'?'와 비개인 기출 분석 요약':''}만 전송합니다.</p><pre tabIndex={0}>{JSON.stringify(createGeminiRequestBody(preview),null,2)}</pre></details><label className="checkbox-field"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/> 비개인 자료의 외부 전송에 동의합니다.</label><label className="checkbox-field"><input type="checkbox" checked={freeConfirmed} disabled={busy} onChange={e=>setFreeConfirmed(e.target.checked)}/> 결제를 활성화하지 않은 무료 프로젝트의 키인지 확인했습니다.</label>{!apiKey&&<p className="alert">내 작업 공간에서 본인의 무료 Gemini API 키를 입력해 주세요.</p>}<button className="btn primary" disabled={!confirmed||!freeConfirmed||!apiKey||busy} onClick={()=>void requestGeneration()}>{busy?'질문지 생성 중…':'질문지 생성하기'}</button>{busy&&<button className="btn secondary" onClick={()=>controller.current?.abort()}>생성 취소</button>}</div>}
  </section>}
  {demo&&<section className="panel"><button className="btn secondary" onClick={()=>{if(validateBasics()&&type)addSet(demoQuestions(type),'demo');}}>고정 예시 질문 보기 · 2개</button><p className="muted">체험용 고정 예시이며 업로드한 학생부를 분석한 결과가 아닙니다.</p></section>}

 </div>;
}
