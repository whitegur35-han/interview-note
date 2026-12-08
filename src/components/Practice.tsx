import {useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import type {DataProps,Practice as PracticeRecord,QuestionSet,Application} from '../types';
import {uid} from '../types';
import {readableDate} from '../lib/schedule';
import Pagination from './Pagination';
import './day3-practice.css';

const blankPractice=(studentId=''):PracticeRecord=>({id:'',studentId,applicationId:'',questionSetId:'',date:'',status:'준비',answers:{},feedback:{},strengths:'',improvements:'',nextTask:''});
const clone=(record:PracticeRecord):PracticeRecord=>({...record,answers:{...record.answers},feedback:{...record.feedback}});
const normalize=(value:string)=>value.replace(/\s/g,'').toLowerCase();
function compatible(set:QuestionSet,studentId:string,application?:Application){
 if(set.studentId&&set.studentId!==studentId)return false;
 if(set.applicationId)return set.applicationId===application?.id;
 if(set.university||set.department)return !!application&&normalize(set.university||'')===normalize(application.university)&&normalize(set.department||'')===normalize(application.department);
 return true;
}
interface Props extends DataProps{initialQuestionSetId?:string;onInitialSetConsumed?:()=>void;initialPracticeId?:string;onInitialPracticeConsumed?:()=>void;onDirtyChange?:(dirty:boolean)=>void}
export default function Practice({data,onChange,initialQuestionSetId,onInitialSetConsumed,initialPracticeId,onInitialPracticeConsumed,onDirtyChange}:Props){
 const [studentId,setStudentId]=useState('');
 const [draft,setDraft]=useState<PracticeRecord|null>(null),[baseline,setBaseline]=useState('');
 const [picker,setPicker]=useState(false),[pickerPage,setPickerPage]=useState(1);
 const [search,setSearch]=useState(''),[cardPage,setCardPage]=useState(1),[historyPage,setHistoryPage]=useState(1);
 const [universityFilter,setUniversityFilter]=useState(''),[statusFilter,setStatusFilter]=useState('');
 const [message,setMessage]=useState('');
 const consumedSet=useRef(''),consumedRecord=useRef('');
 const dirty=!!draft&&JSON.stringify(draft)!==baseline;
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{onDirtyChange?.(dirty);},[dirty,onDirtyChange]);
 useEffect(()=>()=>{onDirtyChange?.(false);},[onDirtyChange]);
 useEffect(()=>{if(!dirty)return;const guard=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);},[dirty]);
 useEffect(()=>{window.scrollTo(0,0);heading.current?.focus();},[studentId,draft?.id,picker]);
 function open(record:PracticeRecord){const next=clone(record);setStudentId(next.studentId);setDraft(next);setBaseline(JSON.stringify(next));setPicker(false);setPickerPage(1);setMessage('');window.scrollTo(0,0);}
 useEffect(()=>{
  if(!initialPracticeId){consumedRecord.current='';return;}if(consumedRecord.current===initialPracticeId)return;
  consumedRecord.current=initialPracticeId;if(initialPracticeId==='new'){open(blankPractice());onInitialPracticeConsumed?.();return;}const record=data.practices.find(item=>item.id===initialPracticeId);
  if(record)open(record);else setMessage('선택한 연습 기록을 찾을 수 없어요.');onInitialPracticeConsumed?.();
 },[initialPracticeId,data.practices,onInitialPracticeConsumed]);
 useEffect(()=>{
  if(!initialQuestionSetId){consumedSet.current='';return;}if(consumedSet.current===initialQuestionSetId)return;
  consumedSet.current=initialQuestionSetId;const set=data.questionSets.find(item=>item.id===initialQuestionSetId);
  if(set){const application=data.applications.find(item=>item.id===set.applicationId)||(set.university&&set.department?data.applications.find(item=>item.studentId===set.studentId&&normalize(item.university)===normalize(set.university!)&&normalize(item.department)===normalize(set.department!)):undefined);open({...blankPractice(set.studentId),applicationId:application?.id||'',questionSetId:set.id});setMessage('질문지를 가져왔어요. 지원 대학과 연습 일시를 확인하고 저장해 주세요.');}
  else setMessage('선택한 질문지를 찾을 수 없어요.');onInitialSetConsumed?.();
 },[initialQuestionSetId,data.questionSets,data.applications,onInitialSetConsumed]);
 const student=data.students.find(item=>item.id===studentId);
 const applications=data.applications.filter(item=>item.studentId===(draft?.studentId||studentId));
 const application=applications.find(item=>item.id===draft?.applicationId);
 const selectedSet=data.questionSets.find(item=>item.id===draft?.questionSetId);
 const sets=draft?data.questionSets.filter(set=>compatible(set,draft.studentId,application)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)):[];
 const allRecords=data.practices.filter(item=>item.studentId===studentId).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 const records=allRecords.filter(item=>(!universityFilter||item.applicationId===universityFilter)&&(!statusFilter||item.status===statusFilter));
 const students=data.students.filter(item=>`${item.name} ${item.number} ${data.applications.filter(a=>a.studentId===item.id).map(a=>`${a.university} ${a.department}`).join(' ')}`.toLowerCase().includes(search.toLowerCase()));
 const pageCards=Math.min(cardPage,Math.max(1,Math.ceil(students.length/6))),pageHistory=Math.min(historyPage,Math.max(1,Math.ceil(records.length/8))),pagePicker=Math.min(pickerPage,Math.max(1,Math.ceil(sets.length/6)));
 const recordIndex=allRecords.findIndex(item=>item.id===draft?.id);
 const count=selectedSet?.questions.length||0;
 const appName=(id:string)=>{const app=data.applications.find(item=>item.id===id);return app?`${app.university} · ${app.department}`:'대학 미지정 · 이전 공통 기록';};
 const leave=()=>!dirty||window.confirm('저장하지 않은 변경이 있어요. 저장하지 않고 이동할까요?');
 const update=<K extends keyof PracticeRecord>(key:K,value:PracticeRecord[K])=>setDraft(current=>current?{...current,[key]:value}:null);
 const hasContent=()=>!!draft&&[...Object.values(draft.answers),...Object.values(draft.feedback),draft.strengths,draft.improvements,draft.nextTask].some(value=>value.trim());
 function start(){open({...blankPractice(studentId),applicationId:universityFilter});}
 function chooseApplication(id:string){
  if(!draft||id===draft.applicationId)return;
  const nextApp=applications.find(item=>item.id===id);
  const keep=selectedSet&&compatible(selectedSet,draft.studentId,nextApp);
  if(hasContent()&&!window.confirm('지원 대학을 바꾸면 현재 답변·피드백과 종합 기록을 초기화해요. 변경할까요?'))return;
  setDraft({...draft,applicationId:id,questionSetId:keep?draft.questionSetId:'',answers:{},feedback:{},strengths:'',improvements:'',nextTask:''});setPicker(false);
 }
 function importSet(set:QuestionSet){
  if(!draft)return;
  if(set.id!==draft.questionSetId&&hasContent()&&!window.confirm('질문지를 바꾸면 현재 답변·피드백과 종합 기록을 초기화해요. 가져올까요?'))return;
  setDraft(set.id===draft.questionSetId?draft:{...draft,questionSetId:set.id,answers:{},feedback:{},strengths:'',improvements:'',nextTask:''});setPicker(false);setMessage('질문지를 가져왔어요. 이번 회차의 질문과 답변을 한 페이지에서 기록하세요.');window.scrollTo(0,0);
 }
 function save(event:FormEvent){
  event.preventDefault();if(!draft)return;window.scrollTo(0,0);heading.current?.focus();
  if(!data.students.some(item=>item.id===draft.studentId)){setMessage('연습 학생을 선택해 주세요.');return;}
  if((!draft.id&&!application)||(draft.applicationId&&!application)){setMessage('학생의 지원 대학을 선택해 주세요. 학생 관리에서 지원 대학을 먼저 등록할 수 있어요.');return;}
  if(draft.questionSetId&&(!selectedSet||!compatible(selectedSet,draft.studentId,application))){setMessage('선택한 대학에 맞는 질문지를 다시 가져와 주세요.');return;}
  if(!draft.date||!Number.isFinite(new Date(draft.date).getTime())){setMessage('연습 일시를 입력해 주세요.');return;}
  if(draft.status==='완료'&&!selectedSet?.questions.length){setMessage('완료로 저장하려면 질문지를 먼저 가져와 주세요. 일정만 예약할 때는 준비 상태로 저장하세요.');return;}
  const saved={...draft,id:draft.id||uid()};onChange({...data,practices:draft.id?data.practices.map(item=>item.id===draft.id?saved:item):[...data.practices,saved]});setDraft(saved);setBaseline(JSON.stringify(saved));setStudentId(saved.studentId);setMessage(saved.status==='준비'?'연습 일정을 예약했습니다. 면접 일정 달력에서 확인할 수 있습니다.':'모의면접 기록을 브라우저에 저장했어요.');
 }
 function remove(){if(!draft?.id||!window.confirm('이 모의면접 일정과 답변·피드백을 삭제할까요?'))return;onChange({...data,practices:data.practices.filter(item=>item.id!==draft.id)});setDraft(null);setBaseline('');setMessage('연습 기록을 삭제했어요.');}
 function moveRecord(offset:number){const next=allRecords[recordIndex+offset];if(next&&leave())open(next);}
 const alert=message&&<p className="alert" role="status">{message}</p>;
 if(draft)return <section className="practice-workspace">
  <header className="page-heading"><div><p className="eyebrow">PRACTICE RECORD</p><h1 ref={heading} tabIndex={-1}>{draft.id?'모의면접 기록':'새 모의면접'}</h1><p className="muted">{data.students.find(item=>item.id===draft.studentId)?.name||'학생 선택 필요'} · {application?`${application.university} · ${application.department}`:'지원 대학 선택 필요'}</p></div><button className="btn secondary" onClick={()=>{if(leave()){setDraft(null);setBaseline('');setPicker(false);setMessage('');}}}>학생 기록 목록으로</button></header>
  <div className="practice-record-nav"><button className="btn secondary" disabled={recordIndex<=0} onClick={()=>moveRecord(-1)}>← 이전 모의면접</button><span>{draft.id?`${recordIndex+1} / ${allRecords.length}개 기록`:'새 기록'} · {dirty?'저장 전 변경 있음':'변경 없음'}</span><button className="btn secondary" disabled={recordIndex<0||recordIndex>=allRecords.length-1} onClick={()=>moveRecord(1)}>다음 모의면접 →</button></div>
  {alert}
  {picker?<section className="panel" aria-label="질문지 가져오기 목록"><div className="toolbar"><h2>질문지 가져오기</h2><button className="btn secondary" onClick={()=>setPicker(false)}>기록으로 돌아가기</button></div><p className="muted">선택한 학생·대학의 질문지와 대학 연결 정보가 없는 이전 공통 질문지만 표시해요.</p>
   {sets.length?sets.slice((pagePicker-1)*6,pagePicker*6).map(set=><div className="list-card" key={set.id}><h3>{set.title}</h3><p className="muted">{set.type} · 본질문 {set.questions.length}개 · {new Date(set.createdAt).toLocaleDateString('ko-KR')}{!set.applicationId&&!set.university&&!set.department?' · 대학 정보 없는 이전/공통 질문지':''}</p><button className="btn primary" aria-label={`이 질문지 가져오기: ${set.title}`} onClick={()=>importSet(set)}>이 질문지 가져오기</button></div>):<div className="empty-state">가져올 질문지가 없어요. 질문 만들기에서 해당 학생·대학·학과의 질문지를 먼저 생성해 주세요.</div>}
   <Pagination page={pagePicker} total={sets.length} pageSize={6} onPage={setPickerPage} label="가져올 질문지"/>
  </section>:<section className="panel" aria-label="모의면접 기록 편집"><form onSubmit={save}>
   <h2>연습 계획</h2><p className="helper">학생·대학·일시만 정하고 준비 상태로 저장하면 달력에 표시됩니다. 질문지와 답변은 나중에 추가할 수 있습니다.</p><div className="form-grid">
    <label className="field">연습 학생<select value={draft.studentId} disabled={!!draft.id} onChange={event=>{if(hasContent()&&!window.confirm('학생을 바꾸면 작성한 답변과 피드백을 초기화해요. 변경할까요?'))return;setDraft({...blankPractice(event.target.value),date:draft.date});setStudentId(event.target.value);}}><option value="">학생 선택</option>{data.students.map(item=><option key={item.id} value={item.id}>{item.name} {item.number}</option>)}</select></label>
    <label className="field">지원 대학<select value={draft.applicationId} onChange={event=>chooseApplication(event.target.value)}><option value="">대학 선택</option>{applications.map(item=><option key={item.id} value={item.id}>{item.university} · {item.department}{item.stage==='불합격'?' (불합격)':''}</option>)}</select></label>
    <label className="field">연습 일시<input type="datetime-local" value={draft.date} onChange={event=>update('date',event.target.value)}/></label>
    <label className="field">연습 상태<select value={draft.status} onChange={event=>update('status',event.target.value as PracticeRecord['status'])}><option>준비</option><option>완료</option></select></label>
   </div>
   {!applications.length&&<p className="alert">학생 관리에서 지원 대학·학과를 먼저 등록해 주세요.</p>}
   <div className="practice-editor-controls"><button type="button" className="btn secondary" disabled={!application} onClick={()=>{setPickerPage(1);setPicker(true);}}>질문지 가져오기</button><span className="muted">{selectedSet?.title||'아직 질문지 없음'}{selectedSet?` · 본질문 ${count}개`:''}</span></div>
   {!selectedSet&&<p className="helper">질문지 없이 준비 상태로 일정을 먼저 저장할 수 있어요. 대학을 선택한 뒤 질문지 가져오기를 누르면 답변을 기록할 수 있어요.</p>}
   {!!selectedSet?.passage&&<details className="practice-passage"><summary>연습 제시문 보기</summary><p className="preserve-lines">{selectedSet.passage}</p></details>}
   {selectedSet?.questions.map((question,index)=><article className="practice-question" aria-label={`질문 ${index+1} 기록`} key={question.id}>
    <p className="eyebrow">QUESTION {String(index+1).padStart(2,'0')} / {count}</p><h2>{question.text}</h2>{question.followUp&&<p className="muted">꼬리질문 · {question.followUp}</p>}
    <details><summary>교사용 질문 의도와 평가 참고</summary>{question.intent&&<p>{question.intent}</p>}{question.evidence&&<p>활동 근거 · {question.evidence}</p>}{question.rubric&&<p>평가 관점 · {question.rubric}</p>}{question.sampleAnswer&&<p>예시 답안 · {question.sampleAnswer}</p>}</details>
    <div className="grid-2"><label className="field">질문 {index+1} 학생 답변<textarea rows={3} maxLength={10000} value={draft.answers[question.id]||''} onChange={event=>update('answers',{...draft.answers,[question.id]:event.target.value})}/></label><label className="field">질문 {index+1} 교사 피드백<textarea rows={3} maxLength={10000} value={draft.feedback[question.id]||''} onChange={event=>update('feedback',{...draft.feedback,[question.id]:event.target.value})}/></label></div>
   </article>)}
   <section className="practice-summary" aria-label="종합 피드백"><h2>종합 피드백</h2><div className="form-grid"><label className="field">종합 강점<textarea rows={3} maxLength={5000} value={draft.strengths} onChange={event=>update('strengths',event.target.value)}/></label><label className="field">보완할 점<textarea rows={3} maxLength={5000} value={draft.improvements} onChange={event=>update('improvements',event.target.value)}/></label><label className="field">다음 연습 과제<textarea rows={3} maxLength={5000} value={draft.nextTask} onChange={event=>update('nextTask',event.target.value)}/></label></div></section>
   <p className="helper">한 회차의 질문·답변·피드백을 이 페이지에 기록합니다. 다른 회차는 이전·다음 모의면접으로 이동하세요. 저장 버튼을 눌러 브라우저에 보관하며 외부 AI에는 전송하지 않습니다.</p>
   <div className="toolbar"><button type="submit" className="btn primary">모의면접 저장</button>{draft.id&&<button type="button" className="btn ghost danger" onClick={remove}>연습 삭제</button>}</div>
  </form></section>}
 </section>;
 if(studentId)return <section className="practice-workspace"><header className="page-heading"><div><p className="eyebrow">STUDENT HISTORY</p><h1 ref={heading} tabIndex={-1}>{student?.name||'학생'}의 모의면접</h1><p className="muted">연습 기록 {allRecords.length}개 · 한 기록씩 열어 답변과 변화를 살펴보세요.</p></div><button className="btn secondary" onClick={()=>{setStudentId('');setMessage('');}}>학생 카드로</button></header>{alert}
  <section className="panel"><div className="toolbar"><label className="field">지원 대학별 기록<select value={universityFilter} onChange={event=>{setUniversityFilter(event.target.value);setHistoryPage(1);}}><option value="">전체 지원 대학</option>{applications.map(item=><option key={item.id} value={item.id}>{item.university} · {item.department}</option>)}</select></label><label className="field">연습 상태 필터<select value={statusFilter} onChange={event=>{setStatusFilter(event.target.value);setHistoryPage(1);}}><option value="">전체 상태</option><option>준비</option><option>완료</option></select></label><button className="btn primary" onClick={start}>+ 모의면접 추가</button></div>
   <div className="practice-history" aria-label="학생 모의면접 기록 목록">{records.length?records.slice((pageHistory-1)*8,pageHistory*8).map(record=><button className="practice-history-row" key={record.id} aria-label={`모의면접 열기 ${readableDate(record.date)} ${appName(record.applicationId)}`} onClick={()=>open(record)}><time>{readableDate(record.date)}</time><span title={appName(record.applicationId)}>{appName(record.applicationId)}</span><span title={data.questionSets.find(item=>item.id===record.questionSetId)?.title}>{data.questionSets.find(item=>item.id===record.questionSetId)?.title||'질문지 미정'}</span><span className={`badge ${record.status==='완료'?'success':''}`}>{record.status}</span><span aria-hidden="true">→</span></button>):<div className="empty-state"><h2>아직 표시할 연습 기록이 없어요</h2><p>지원 대학을 선택하고 새 모의면접을 추가하거나 필터를 바꿔 보세요.</p></div>}</div>
   <Pagination page={pageHistory} total={records.length} pageSize={8} onPage={setHistoryPage} label="연습 기록"/>
  </section>
 </section>;
 return <section className="practice-workspace"><header className="page-heading"><div><p className="eyebrow">MOCK INTERVIEW</p><h1 ref={heading} tabIndex={-1}>모의면접</h1><p className="muted">학생을 선택하면 지원 대학별 연습 기록을 모아 볼 수 있어요.</p></div><div className="toolbar"><span className="badge">{data.students.length}명</span><button className="btn primary" disabled={!data.students.length} onClick={()=>open(blankPractice())}>+ 연습 일정 예약</button></div></header><label className="field practice-search">학생·대학 검색<input type="search" value={search} onChange={event=>{setSearch(event.target.value);setCardPage(1);}} placeholder="학생 이름, 번호, 대학 또는 학과"/></label>{alert}
  <div className="practice-student-grid">{students.slice((pageCards-1)*6,pageCards*6).map(item=>{const apps=data.applications.filter(app=>app.studentId===item.id),history=data.practices.filter(record=>record.studentId===item.id);return <button className="practice-student-card" key={item.id} aria-label={`${item.name} 모의면접 기록`} onClick={()=>{setStudentId(item.id);setUniversityFilter('');setStatusFilter('');setHistoryPage(1);setMessage('');}}><span className="practice-card-heading"><span className="avatar">{item.name.slice(-2)}</span><strong>{item.name}</strong><span className="muted">{item.number}</span></span><span className="practice-colleges">{apps.length?apps.slice(0,3).map(app=><span key={app.id}><strong>{app.university}</strong><span>{app.department}</span></span>):<span>지원 대학 미등록</span>}{apps.length>3&&<small>외 {apps.length-3}개 지원 · 카드에서 확인</small>}</span><span className="practice-card-footer">연습 {history.length}회 · 완료 {history.filter(record=>record.status==='완료').length}회 <span aria-hidden="true">→</span></span></button>;})}</div>
  {!students.length&&<div className="panel empty-state"><h2>{data.students.length?'검색 결과가 없어요':'학생을 먼저 등록해 주세요'}</h2><p>{data.students.length?'이름·번호·대학 검색어를 바꿔 보세요.':'학생 관리에서 학생과 지원 대학을 등록하면 연습을 시작할 수 있어요.'}</p></div>}
  <Pagination page={pageCards} total={students.length} pageSize={6} onPage={setCardPage} label="모의면접 학생"/>
 </section>;
}
