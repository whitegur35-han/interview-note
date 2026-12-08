import {useEffect,useRef,useState} from 'react';
import {ShieldCheck,Upload} from 'lucide-react';
import type {DataProps,InterviewType,QuestionSet} from '../types';
import {interviewTypes,uid} from '../types';
import {generateQuestions,parseGenerationRequest} from '../lib/ai';
import type {GeneratedContent,GenerationRequest} from '../lib/ai';
import {extractPdf} from '../lib/pdf';
import type {PdfProgress} from '../lib/pdf';
import {catalogReferences,getRecommendedReferences} from '../lib/referenceCatalog';
import {sanitizeStudentText} from '../lib/localStudentQuestions';

import QuestionSheet from './QuestionSheet';
import Pagination from './Pagination';
import {offlineQuestions} from '../lib/offlineQuestions';

interface Props extends DataProps{apiKey:string;demo:boolean;onPractice?:(id:string)=>void}
export default function Generator({data,onChange,apiKey,demo,onPractice}:Props){
 const [library,setLibrary]=useState(false);const [setPage,setSetPage]=useState(1);const [setSearch,setSetSearch]=useState('');
 const [type,setType]=useState<InterviewType|''>('');
 const [studentId,setStudentId]=useState('');const [applicationId,setApplicationId]=useState('');
 const [university,setUniversity]=useState('');const [department,setDepartment]=useState('');
 const [count,setCount]=useState(10);const [activeSetId,setActiveSetId]=useState('');
 const [error,setError]=useState('');const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);const [reading,setReading]=useState(false);
 const [localText,setLocalText]=useState('');

 const [progress,setProgress]=useState<PdfProgress|null>(null);
 const [preview,setPreview]=useState<GenerationRequest|null>(null);

 const controller=useRef<AbortController|null>(null);const readController=useRef<AbortController|null>(null);
 const latest=useRef({data,onChange});latest.current={data,onChange};
 useEffect(()=>()=>{controller.current?.abort();readController.current?.abort();},[]);
 const studentApplications=data.applications.filter(a=>a.studentId===studentId);
 const currentStudent=data.students.find(s=>s.id===studentId);
 const activeSet=data.questionSets.find(q=>q.id===activeSetId);
 const filteredSets=data.questionSets.filter(q=>[q.title,q.university,q.department,data.students.find(s=>s.id===q.studentId)?.name].filter(Boolean).join(' ').toLowerCase().includes(setSearch.toLowerCase()));
 const currentSetPage=Math.min(setPage,Math.max(1,Math.ceil(filteredSets.length/6)));
 const universities=[...new Set(catalogReferences.map(r=>r.university))].filter(v=>v!=='공통').sort((a,b)=>a.localeCompare(b,'ko'));
 const references=getRecommendedReferences({university,department,type:'학생부'});
 useEffect(()=>{if(error)document.getElementById('generation-error')?.scrollIntoView({block:'center',behavior:'smooth'});},[error]);
 useEffect(()=>{if(preview)document.getElementById('transmission-preview')?.scrollIntoView({block:'start',behavior:'smooth'});},[!!preview]);
 function resetPreview(){setPreview(null);setError('');}
 function clearLocal(){readController.current?.abort();readController.current=null;setReading(false);setProgress(null);setLocalText('');setMessage('');resetPreview();}
 function changeType(value:InterviewType|''){resetPreview();setType(value);}
 function changeStudent(id:string){const apps=data.applications.filter(a=>a.studentId===id);const app=apps.length===1?apps[0]:undefined;setApplicationId(app?.id||'');setUniversity(app?.university||'');setDepartment(app?.department||'');clearLocal();setStudentId(id);const record=data.students.find(s=>s.id===id)?.record;setLocalText(record?.text||'');}

 function saveRecord(text:string){
  if(!text.trim()||text.length>100000){setError('인식 내용이 비어 있거나 100,000자를 초과합니다. 내용을 확인해 주세요.');return false;}
  const current=latest.current;current.onChange({...current.data,students:current.data.students.map(s=>s.id===studentId?{...s,record:{text,updatedAt:new Date().toISOString()}}:s)});return true;
 }
 function deleteRecord(){if(!window.confirm('이 학생의 저장된 학생부 내용을 삭제할까요? 기존 질문지는 유지됩니다.'))return;const current=latest.current;current.onChange({...current.data,students:current.data.students.map(s=>{if(s.id!==studentId)return s;const {record,...rest}=s;void record;return rest;})});clearLocal();}
 function newSet(){setActiveSetId('');setLibrary(false);resetPreview();}
 async function loadPdf(file?:File){
  if(!file)return;readController.current?.abort();resetPreview();const abort=new AbortController();readController.current=abort;setReading(true);
  try{
   const text=await extractPdf(file,p=>{if(readController.current===abort&&!abort.signal.aborted)setProgress(p);},abort.signal);
   if(readController.current!==abort||abort.signal.aborted)return;
   const safeText=sanitizeStudentText(text,data.students.map(s=>s.name));
   if(!safeText.trim()){setError('본문을 읽지 못했습니다. 다른 PDF를 사용하거나 인식 내용을 직접 입력해 주세요.');return;}
   if(!saveRecord(safeText))return;setLocalText(safeText);
   setMessage('학생부를 기기 안에서 읽고 저장했습니다. 새 질문지에도 다시 사용할 수 있습니다.');
  }catch(cause){if(readController.current===abort&&!abort.signal.aborted)setError(cause instanceof Error?cause.message:'PDF를 읽지 못했습니다.');}
  finally{if(readController.current===abort){readController.current=null;setReading(false);setProgress(null);}}
 }
 function validateBasics(){
  if(!type){setError('면접 유형을 선택해 주세요.');return false;}
  if(!currentStudent){setError('대상 학생을 선택해 주세요.');return false;}
  if(!university.trim()||!department.trim()){setError('대학과 학과를 입력해 주세요.');return false;}
  return true;
 }
 function addSet(content:GeneratedContent,mode:QuestionSet['mode'],savedRefs=preview?.references||[]){
  if(!type||!currentStudent)return;
  const set:QuestionSet={id:uid(),studentId,applicationId:data.applications.find(a=>a.studentId===studentId&&a.university.trim()===university.trim()&&a.department.trim()===department.trim())?.id||'',university:university.trim(),department:department.trim(),title:`${university.trim()} ${department.trim()} ${type} 질문지`.slice(0,100),type,createdAt:new Date().toISOString(),mode,passage:content.passage,questions:content.questions.map(q=>({...q,id:uid()})),sources:savedRefs.map(({id,university,department,year,kind,source,text})=>({id,university,department,year,kind,source,text}))};
  const current=latest.current;current.onChange({...current.data,questionSets:[set,...current.data.questionSets]});
  resetPreview();setActiveSetId(set.id);setMessage('');
 }
 function createLocal(){setError('');if(!validateBasics()||!type)return;try{const result=offlineQuestions(type,university,department,count);addSet(result.content,'example',result.references);}catch(e){setError((e as Error).message);}}
 function preparePreview(){setError('');if(demo){setError('가상 자료 체험에서는 외부 API를 호출하지 않습니다. 내 기록으로 돌아가서 실행해 주세요.');return;}if(!apiKey){setError('내 작업 공간에서 API 키를 입력해 주세요.');return;}if(!validateBasics()||type!=='학생부')return;
 if(!localText.trim()){setError('학생부를 업로드하거나 인식 내용을 입력해 주세요.');return;}
 const excerpt=sanitizeStudentText(localText,data.students.map(s=>s.name));
 if(excerpt.length>80000){setError('전송 내용은 80,000자까지 지원합니다. 인식 내용을 정리해 주세요. 저장된 내용은 유지됩니다.');return;}
 if(!saveRecord(excerpt))return;setLocalText(excerpt);
 const previousQuestions=data.questionSets.filter(q=>q.studentId===studentId&&q.type==='학생부'&&q.mode==='ai').flatMap(q=>q.questions.map(x=>x.text)).slice(0,50);
 setPreview({type:'학생부',university:university.trim(),department:department.trim(),excerpt,references:references.map(({id,university,department,year,kind,source,text})=>({id,university,department,year,kind,source,text})),count,previousQuestions,confirmedNonPersonal:true});
 }
 async function requestGeneration(){
  if(busy)return;
  if(demo){setError('가상 자료 체험에서는 외부 API를 호출하지 않습니다. 내 기록으로 돌아가서 실행해 주세요.');return;}
  if(!apiKey){setError('내 작업 공간에서 API 키를 입력해 주세요.');return;}
  if(!preview){setError('학생부 전송 내용을 먼저 확인해 주세요.');return;}
  let payload:GenerationRequest;
  try{payload=parseGenerationRequest(preview);if(data.students.some(s=>s.name.trim().length>=2&&JSON.stringify(payload).includes(s.name.trim())))throw Error('PERSONAL_DATA');}
  catch{setError('전송할 내용에서 개인정보를 삭제하고 길이(25~80,000자)를 확인해 주세요. 수정 내용은 화면에 유지됩니다.');return;}
  if(!saveRecord(payload.excerpt))return;setLocalText(payload.excerpt);
  setBusy(true);setError('');const abort=new AbortController();controller.current=abort;
  try{const content=await generateQuestions(apiKey,payload,abort.signal);if(!abort.signal.aborted)addSet(content,'ai');}
  catch(cause){setError(cause instanceof Error?cause.message:'질문 생성에 실패했습니다.');}
  finally{setBusy(false);controller.current=null;}
 }
 function openSet(id:string){resetPreview();const q=data.questionSets.find(q=>q.id===id);if(q){clearLocal();setLocalText(data.students.find(s=>s.id===q.studentId)?.record?.text||'');setStudentId(q.studentId);setUniversity(q.university||'');setDepartment(q.department||'');setType(q.type);setCount(q.questions.length);}setActiveSetId(id);}
 function deleteSet(){
  if(!activeSet)return;
  if(data.practices.some(p=>p.questionSetId===activeSet.id)){setError('모의면접에서 사용하는 질문지는 삭제할 수 없습니다.');return;}
  if(!window.confirm('이 질문지를 삭제할까요?'))return;
  onChange({...data,questionSets:data.questionSets.filter(q=>q.id!==activeSet.id)});setActiveSetId('');
 }
 if(activeSet)return <><button className="btn primary no-print" onClick={newSet}>질문 새로 생성하기</button>{error&&<div className="alert error no-print" role="alert">{error}</div>}<QuestionSheet set={activeSet} studentName={data.students.find(s=>s.id===activeSet.studentId)?.name||''} onBack={()=>{setActiveSetId('');setLibrary(true);setError('');}} onUpdate={patch=>onChange({...data,questionSets:data.questionSets.map(q=>q.id===activeSet.id?{...q,...patch}:q)})} onDelete={deleteSet} onPractice={onPractice}/></>;
 if(library)return <div className="generator-page"><header className="page-heading"><div><p className="eyebrow">QUESTION LIBRARY</p><h1>저장한 질문지</h1><p className="muted">학생·대학·학과·제목으로 찾아 질문지를 열어 보세요.</p></div><button className="btn primary" onClick={()=>setLibrary(false)}>+ 새 질문지 만들기</button></header><section className="panel"><label className="field">질문지 검색<input value={setSearch} onChange={e=>{setSetSearch(e.target.value);setSetPage(1);}} placeholder="학생, 대학, 학과 또는 제목"/></label><div className="compact-list">{filteredSets.slice((currentSetPage-1)*6,currentSetPage*6).map(q=><button className="list-card" key={q.id} onClick={()=>openSet(q.id)}><strong>{q.title}</strong><p className="muted">{data.students.find(s=>s.id===q.studentId)?.name||'학생 연결 없음'} · {q.type} · 본질문 {q.questions.length}개 · {q.mode==='local'?'로컬 초안':q.mode==='demo'?'고정 예시':q.mode==='ai'?'AI 생성':q.mode==='example'?'면접 예시':'직접 작성'}</p></button>)}</div>{!filteredSets.length&&<p className="empty-state">검색에 맞는 질문지가 없습니다.</p>}<Pagination page={currentSetPage} total={filteredSets.length} pageSize={6} onPage={setSetPage} label="저장한 질문지"/></section></div>;
 return <div className="generator-page">
  <header className="page-heading"><div><p className="eyebrow">QUESTION STUDIO</p><h1>질문 생성기</h1><p className="muted">유형과 학생을 선택하면 필요한 단계만 보여드려요.</p></div><div className="toolbar"><span className="badge"><ShieldCheck size={15}/> 학생 기록은 내 기기에</span><button className="btn secondary" onClick={()=>setLibrary(true)}>저장한 질문지 ({data.questionSets.length})</button></div></header>
  {error&&<div id="generation-error" className="alert error" role="alert">{error}</div>}{message&&<p className="alert" role="status">{message}</p>}
  <section className="panel" aria-label="질문지 기본 설정"><h2>어떤 면접을 준비하나요?</h2>
   <fieldset className="form-grid" disabled={busy}>
    <label className="field">면접 유형<select required value={type} onChange={e=>changeType(e.target.value as InterviewType|'')}><option value="">유형 선택</option>{interviewTypes.map(t=><option key={t}>{t}</option>)}</select></label>
    <label className="field">대상 학생<select required value={studentId} onChange={e=>changeStudent(e.target.value)}><option value="">학생 선택</option>{data.students.map(s=><option key={s.id} value={s.id}>{s.number} {s.name}</option>)}</select></label>
    {studentApplications.length>0&&<label className="field">지원 대학·학과 선택<select value={applicationId} onChange={e=>{const app=studentApplications.find(a=>a.id===e.target.value);setApplicationId(e.target.value);setUniversity(app?.university||'');setDepartment(app?.department||'');resetPreview();}}><option value="">대학 선택 / 직접 입력</option>{studentApplications.map(a=><option key={a.id} value={a.id}>{a.university} · {a.department}{a.stage==='불합격'?' (1단계 불합격)':''}</option>)}</select></label>}
    <label className="field">대학<input readOnly={!!applicationId} required list="generator-universities" maxLength={100} value={university} onChange={e=>{setUniversity(e.target.value);resetPreview();}} placeholder="예: 고려대학교"/><datalist id="generator-universities">{universities.map(v=><option key={v} value={v}/>)}</datalist></label>
    <label className="field">학과·전공<input readOnly={!!applicationId} required maxLength={100} value={department} onChange={e=>{setDepartment(e.target.value);resetPreview();}} placeholder="예: 경영학과"/></label>
    <label className="field">본질문 수<select value={count} onChange={e=>{setCount(Number(e.target.value));resetPreview();}}>{Array.from({length:10},(_,i)=>i+1).map(n=><option key={n} value={n}>{n}개</option>)}</select></label>
   </fieldset>
   {!data.students.length&&<p className="alert">학생 관리 탭에서 학생을 먼저 등록해 주세요.</p>}
   <p className="muted">본질문과 별도 꼬리질문을 한 세트로 저장합니다. 대상 학생은 기기 안에서만 연결합니다.</p>
  </section>
  {type==='학생부'&&<section className="panel" aria-label="학생부 확인"><h2>학생부에서 질문 만들기</h2><p className="muted">인식 내용은 학생별로 이 브라우저에 저장됩니다. 원본 PDF는 저장하지 않습니다.</p>
   <label className="field"><span><Upload size={16}/> 학생부 PDF 업로드</span><input type="file" accept=".pdf,application/pdf" disabled={busy||reading||!currentStudent} onChange={e=>{void loadPdf(e.target.files?.[0]);e.target.value='';}}/></label>
   {currentStudent?.record&&<p className="badge">저장된 학생부 · {currentStudent.record.text.length.toLocaleString()}자</p>}
   {reading&&<div role="status"><p>{progress?`${progress.page}/${progress.total}쪽 · ${progress.status}`:'학생부 읽는 중…'}</p><progress max={1} value={progress?(progress.page-1+progress.progress)/progress.total:0}/><button className="btn secondary" onClick={()=>{readController.current?.abort();setReading(false);setMessage('읽기를 취소했습니다. 기존 학생부는 유지됩니다.');}}>PDF 읽기 취소</button></div>}
   <details><summary>인식 내용 확인·수정</summary><label className="field">학생부 인식 내용<textarea rows={10} maxLength={100000} disabled={!currentStudent||busy||reading} value={localText} onChange={e=>{setLocalText(e.target.value);resetPreview();}}/></label><button className="btn secondary" disabled={!currentStudent||busy||reading} onClick={()=>{const text=sanitizeStudentText(localText,data.students.map(s=>s.name));resetPreview();if(saveRecord(text)){setLocalText(text);setMessage('학생부 내용을 저장했습니다.');}}}>인식 내용 저장</button></details>
   <div className="toolbar"><button className="btn primary" disabled={reading||busy} onClick={preparePreview}>학생부 맞춤 질문 만들기</button>{currentStudent?.record&&<button className="btn ghost" disabled={busy||reading} onClick={deleteRecord}>저장된 학생부 삭제</button>}</div>
   {!apiKey&&<p className="helper">맞춤 질문 생성은 내 작업 공간에서 API 키를 연결한 뒤 사용할 수 있습니다.</p>}
  </section>}
  {type&&<section className="panel"><h2>{type==='인적성'?'기본 인적성 질문':'학과별 예상 질문'}</h2><p>API 없이 저장된 질문과 참고자료의 평가 관점을 활용합니다. 학생부 개인 맞춤 분석이나 실제 기출 원문이 아닙니다.</p><button className="btn primary" disabled={busy} onClick={createLocal}>면접 질문 예시 만들기</button>{type==='학생부'&&!apiKey&&<p className="helper">내 작업 공간에서 API 키를 연결하면 확인한 학생부 활동을 바탕으로 맞춤 질문도 만들 수 있습니다.</p>}</section>}
  {preview&&<section id="transmission-preview" className="panel transmission-preview"><h2>외부 전송 전 확인</h2><p>아래 내용에서 개인정보를 직접 수정·삭제하세요. 저장해서 전송하면 수정한 내용을 이 브라우저에 저장하고 Gemini로 전송합니다. PDF 원본은 보내지 않습니다.</p><label className="field">전송할 학생부 내용<textarea rows={12} maxLength={80000} disabled={busy} value={preview.excerpt} onChange={e=>{setPreview({...preview,excerpt:e.target.value});setError('');}}/></label><p className="helper">{preview.excerpt.length.toLocaleString()}자 · 개인정보·기밀정보가 없는지 확인하세요. 자동 필터는 완전한 익명화를 보장하지 않습니다. API 제공사의 자료 처리 조건과 키의 과금 설정을 확인한 후 전송하세요.</p><button className="btn primary" disabled={busy} onClick={()=>void requestGeneration()}>{busy?'질문 생성 중…':'저장해서 전송하기'}</button>{busy&&<><p role="status">AI 응답을 기다리고 있습니다. 최대 60초가 걸릴 수 있습니다.</p><button className="btn secondary" onClick={()=>controller.current?.abort()}>생성 취소</button></>}</section>}
  {demo&&<p className="helper">가상 체험에서는 외부 API를 호출하지 않습니다.</p>}
 </div>;
}
