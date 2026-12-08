import {useEffect,useRef,useState} from 'react';
import Pagination from './Pagination';
import {ArrowLeft,Printer,Trash2} from 'lucide-react';
import type {Question,QuestionSet} from '../types';
interface Props{set:QuestionSet;studentName:string;onBack:()=>void;onUpdate:(patch:Partial<QuestionSet>)=>void;onDelete:()=>void;onPractice?:(id:string)=>void}
export default function QuestionSheet({set,studentName,onBack,onUpdate,onDelete,onPractice}:Props){
 const [teacherPrint,setTeacherPrint]=useState(false);const [page,setPage]=useState(1);const [showAll,setShowAll]=useState(true);
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{setPage(1);setShowAll(true);window.scrollTo(0,0);heading.current?.focus();},[set.id]);
 const edit=(id:string,patch:Partial<Question>)=>onUpdate({questions:set.questions.map(q=>q.id===id?{...q,...patch}:q)});
 const modeLabel=set.mode==='example'?'저장된 면접 예시 · 개인 맞춤 분석 아님':set.mode==='local'?'학생부 로컬 초안':set.mode==='demo'?'고정 가상 예시':set.mode==='manual'?'직접 작성':'AI 생성';
 return <div className="generator-page">
  <header className="page-heading no-print"><div><p className="eyebrow">QUESTION SHEET</p><h1 ref={heading} tabIndex={-1}>면접 질문지</h1><p className="muted">완성한 질문을 순서대로 확인하고 바로 연습하세요.</p></div><button className="btn secondary" onClick={onBack}><ArrowLeft size={16}/> 질문지 목록으로 돌아가기</button></header>
  <section className="panel print-area" aria-label="완성한 면접 질문지">
   <div className="card-title"><div><h2>{set.title}</h2><span className="badge">본질문 {set.questions.length}개 · 꼬리질문 별도</span></div><div className="toolbar no-print">{onPractice&&<button className="btn primary" onClick={()=>onPractice(set.id)}>이 질문지로 모의면접</button>}<button className="btn secondary" onClick={()=>window.print()}><Printer size={16}/> 인쇄·PDF</button><button className="btn ghost danger" onClick={onDelete}><Trash2 size={16}/> 삭제</button></div></div>
   <p className="muted">{studentName||'학생 연결 없음'} · {set.type} · {modeLabel}</p>
   {set.mode==='local'&&<p className="muted">선택한 학생부 활동을 질문 틀에 연결한 로컬 초안입니다. AI 분석 결과가 아니며 교사의 검토가 필요합니다.</p>}
   {set.mode==='demo'&&<p className="muted">입력 내용을 분석한 결과가 아닙니다.</p>}
   {set.mode==='ai'&&<p className="muted">새로 생성한 연습용 질문입니다. 사용 전 교사가 내용과 답안을 확인해 주세요.</p>}
   <details className="no-print"><summary>제목·인쇄 설정</summary><label className="field">질문지 제목 수정<input maxLength={100} value={set.title} onChange={e=>onUpdate({title:e.target.value})}/></label><label className="checkbox-field"><input type="checkbox" checked={teacherPrint} onChange={e=>setTeacherPrint(e.target.checked)}/> 교사용 인쇄: 예시 답안·질문 의도·평가 관점 포함</label></details>
   {set.passage&&<><details className="no-print"><summary>연습 제시문 읽기 · AI 창작</summary><p className="preserve-lines">{set.passage}</p></details><div className="print-only"><h3>연습 제시문 · AI 창작</h3><p className="preserve-lines">{set.passage}</p></div><details className="no-print"><summary>연습 제시문 수정</summary><label className="field">연습 제시문<textarea rows={8} value={set.passage} onChange={e=>onUpdate({passage:e.target.value})}/></label></details></>}
   <div className="sheet-view-tools no-print"><button className="btn secondary" aria-pressed={!showAll} onClick={()=>setShowAll(false)}>질문별 보기</button><button className="btn secondary" aria-pressed={showAll} onClick={()=>setShowAll(true)}>전체 질문 보기</button><span className="muted">모든 질문은 한 세트로 생성·저장됩니다.</span></div>
   {!showAll&&<Pagination page={page} total={set.questions.length} pageSize={1} onPage={setPage} label="질문지 문항"/>}
   {set.questions.map((question,index)=><article className={`question-card ${!showAll&&index!==page-1?'screen-hidden':''}`} key={question.id}>
    <h3>본질문 {String(index+1).padStart(2,'0')}</h3><p className="preserve-lines main-question">{question.text}</p>
    {!!question.followUp&&<p className="preserve-lines"><strong>꼬리질문</strong> · {question.followUp}</p>}
    <details className="no-print"><summary>교사용 검토 내용</summary><p>질문 의도: {question.intent}</p><p>활동 근거: {question.evidence}</p>{question.sampleAnswer&&<p>답변 방향: {question.sampleAnswer}</p>}<p>평가 관점: {question.rubric}</p></details>
    <details className="no-print"><summary>질문 {index+1} 내용 수정</summary>{(['text','followUp','intent','evidence','sampleAnswer','rubric'] as const).map((key,i)=><label className="field" key={key}>{['질문','꼬리질문','질문 의도','활동 근거','예시 답안·답변 방향','평가 관점'][i]}<textarea rows={2} value={question[key]} onChange={e=>edit(question.id,{[key]:e.target.value})}/></label>)}</details>
    {teacherPrint&&<div className="print-only"><p>의도: {question.intent}</p><p>근거: {question.evidence}</p>{question.sampleAnswer&&<p>답변 방향: {question.sampleAnswer}</p>}<p>평가 관점: {question.rubric}</p></div>}
   </article>)}
  </section>
 </div>;
}
