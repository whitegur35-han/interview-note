import {useEffect, useState} from 'react';
import type {FormEvent} from 'react';
import type {Application, DataProps, Stage} from '../types';
import {interviewTypes, uid} from '../types';
import './day3-calendar.css';

export const blankApplication = (studentId = ''):Application => ({id:'',studentId,university:'',department:'',admission:'',date:'',announcementDate:'',endTime:'',location:'',types:['학생부'],stage:'미확인',note:''});
interface Props extends DataProps {initial:Application; onClose:()=>void; onSaved?:(item:Application)=>void; onDirtyChange?:(dirty:boolean)=>void}
export default function ApplicationForm({data,onChange,initial,onClose,onSaved,onDirtyChange}:Props){
 const [draft,setDraft]=useState<Application>(()=>({...initial,types:[...initial.types]}));
 const [step,setStep]=useState(0),[message,setMessage]=useState('');
 const dirty=JSON.stringify(draft)!==JSON.stringify(initial);
 useEffect(()=>{onDirtyChange?.(dirty);return()=>onDirtyChange?.(false);},[dirty,onDirtyChange]);
 const update=<K extends keyof Application>(key:K,value:Application[K])=>setDraft(current=>({...current,[key]:value}));
 function basicError(){return !data.students.some(student=>student.id===draft.studentId)?'등록된 학생을 선택해 주세요.':!draft.university.trim()||!draft.department.trim()?'대학과 학과를 입력해 주세요.':!draft.types.length?'면접 방식을 하나 이상 선택해 주세요.':'';}
 function save(event:FormEvent){
  event.preventDefault();const basic=basicError();if(basic){setStep(0);setMessage(basic);return;}
  if(step===0){setStep(1);setMessage('');window.scrollTo(0,0);return;}
  if(draft.date&&Number.isNaN(new Date(draft.date).getTime())){setMessage('면접 일시를 입력해 주세요.');return;}
  if(draft.announcementDate&&Number.isNaN(new Date(draft.announcementDate).getTime())){setMessage('발표 일시를 확인해 주세요.');return;}
  if(draft.endTime&&(!draft.date||draft.endTime<=draft.date.slice(11,16))){setMessage('종료 시간은 면접 시작 시간보다 늦어야 해요.');return;}
  if(draft.id&&data.applications.find(item=>item.id===draft.id)?.studentId!==draft.studentId&&(data.questionSets.some(item=>item.applicationId===draft.id)||data.practices.some(item=>item.applicationId===draft.id))){setStep(0);setMessage('연결된 기록이 있어 학생을 변경할 수 없어요. 새 지원 대학을 등록해 주세요.');return;}
  const saved={...draft,id:draft.id||uid(),university:draft.university.trim(),department:draft.department.trim()};
  onChange({...data,applications:draft.id?data.applications.map(item=>item.id===draft.id?saved:item):[...data.applications,saved]});onDirtyChange?.(false);onSaved?.(saved);onClose();
 }
 function cancel(){if(dirty&&!window.confirm('저장하지 않은 지원 정보 변경을 버리고 돌아갈까요?'))return;onDirtyChange?.(false);onClose();}
 return <section className="application-editor"><div className="page-heading"><div><p className="eyebrow">APPLICATION & DATES</p><h1>{initial.id?'지원 대학·일정 수정':'지원 대학·일정 등록'}</h1><p className="muted">지원 정보를 먼저 확인하고 면접일과 발표일을 등록하세요.</p></div><button className="btn secondary" onClick={cancel}>← 돌아가기</button></div>
  <section className="panel" aria-label="면접 일정 편집"><div className="toolbar step-indicator"><span className={'badge '+(step===0?'success':'')}>1. 지원 정보</span><span className={'badge '+(step===1?'success':'')}>2. 일정·준비</span></div>
   {message&&<p className="alert error" role="alert">{message}</p>}
   <form onSubmit={save}><div className="form-grid">
    {step===0?<>
     <label className="field">학생<select required value={draft.studentId} onChange={e=>update('studentId',e.target.value)}><option value="">학생 선택</option>{data.students.map(s=><option key={s.id} value={s.id}>{s.name} {s.number}</option>)}</select></label>
     <label className="field">대학<input required maxLength={100} value={draft.university} onChange={e=>update('university',e.target.value)} placeholder="예: 가상대학교"/></label>
     <label className="field">학과<input required maxLength={100} value={draft.department} onChange={e=>update('department',e.target.value)}/></label>
     <label className="field">전형<input maxLength={100} value={draft.admission} onChange={e=>update('admission',e.target.value)}/></label>
     <fieldset className="field"><legend>면접 방식 (복수 선택)</legend><div className="toolbar">{interviewTypes.map(type=><label key={type}><input type="checkbox" checked={draft.types.includes(type)} onChange={e=>update('types',e.target.checked?[...draft.types,type]:draft.types.filter(value=>value!==type))}/> {type}</label>)}</div></fieldset>
     <label className="field">1단계 상태<select value={draft.stage} onChange={e=>update('stage',e.target.value as Stage)}><option>미확인</option><option>합격</option><option>불합격</option></select></label>
    </>:<>
     <label className="field">면접 일시 (선택)<input type="datetime-local" value={draft.date} onChange={e=>update('date',e.target.value)}/></label>
     <label className="field">발표 일시 (선택)<input type="datetime-local" value={draft.announcementDate||''} onChange={e=>update('announcementDate',e.target.value)}/></label>
     <label className="field">종료 시간 (선택)<input type="time" value={draft.endTime} onChange={e=>update('endTime',e.target.value)}/><small className="muted">미입력 시 30분으로 면접 시간 겹침을 확인해요.</small></label>
     <label className="field">장소<input maxLength={200} value={draft.location} onChange={e=>update('location',e.target.value)}/></label>
     <label className="field">준비 메모<textarea rows={3} maxLength={3000} value={draft.note} onChange={e=>update('note',e.target.value)}/></label>
    </>}
   </div><div className="toolbar">{step===1&&<button type="button" className="btn secondary" onClick={()=>{setStep(0);setMessage('');}}>← 지원 정보</button>}<button className="btn primary" type="submit">{step===0?'다음: 일정·준비':'일정 저장'}</button><button className="btn ghost" type="button" onClick={cancel}>취소</button></div></form>
  </section>
 </section>;
}
