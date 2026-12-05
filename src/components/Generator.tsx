import { useEffect, useRef, useState } from 'react';
import { FileText, Plus, Printer, ShieldCheck, Sparkles, Upload, X } from 'lucide-react';
import type { DataProps, InterviewType, Question, QuestionSet, Reference } from '../types';
import { interviewTypes, uid } from '../types';
import { AI_MODEL, createGeminiRequestBody, demoQuestions, generateQuestions, parseGenerationRequest, suspectedPersonalData } from '../lib/ai';
import type { GeneratedContent, GenerationRequest } from '../lib/ai';
import { extractPdf } from '../lib/pdf';
import type { PdfProgress } from '../lib/pdf';
import { catalogReferences, findCatalogReferences } from '../lib/referenceCatalog';

interface Props extends DataProps {apiKey: string; demo: boolean}
const newReference = (): Reference => ({id: '', university: '', department: '', year: '', kind: '면접 후기', source: '', text: ''});
const exampleExcerpt = '가상 활동: 교내 에너지 사용량을 조사하고 교실별 사용 시간과 전력량을 비교했다. 팀원들과 측정 기준을 정하고, 사용 목적에 따른 차이를 고려해 절전 방안을 제안했다.';

export default function Generator({data, onChange, apiKey, demo}: Props) {
  const [type, setType] = useState<InterviewType>('학생부');
  const [studentId, setStudentId] = useState('');
  const [applicationId, setApplicationId] = useState('');
  const [department, setDepartment] = useState('');
  const [university, setUniversity] = useState('');
  const [field, setField] = useState('전체');
  const [title, setTitle] = useState('');
  const [count, setCount] = useState(4);
  const [localText, setLocalText] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [selectedRefs, setSelectedRefs] = useState<string[]>([]);
  const [refForm, setRefForm] = useState<Reference>(newReference);
  const [showRefForm, setShowRefForm] = useState(false);
  const [progress, setProgress] = useState<PdfProgress | null>(null);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<GenerationRequest | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [freeConfirmed, setFreeConfirmed] = useState(false);
  const [activeSetId, setActiveSetId] = useState('');
  const controller = useRef<AbortController | null>(null);
  const readController = useRef<AbortController | null>(null);
  const latest = useRef({data, onChange});
  latest.current = {data, onChange};
  useEffect(() => () => {controller.current?.abort(); readController.current?.abort();}, []);
  const activeSet = data.questionSets.find(set => set.id === activeSetId);
  const applications = data.applications.filter(app => app.studentId === studentId);
  const currentStudent = data.students.find(student => student.id === studentId);
  const allReferences: Reference[] = [...data.references, ...catalogReferences];
  const selectedReferences = allReferences.filter(ref => selectedRefs.includes(ref.id));
  const catalogMatches = findCatalogReferences({university, field, type});
  const catalogUniversities = [...new Set(catalogReferences.map(ref => ref.university))].filter(value => value && value !== '공통').sort((a, b) => a.localeCompare(b, 'ko'));
  const normalizeUniversity = (value: string) => value.replace(/\s/g, '').replace(/대학교$/, '대').replace(/대학$/, '대');
  const mismatchedManualReferences = data.references.filter(ref => selectedRefs.includes(ref.id) && university.trim() && ref.university.trim() && ref.university !== '공통' && normalizeUniversity(ref.university) !== normalizeUniversity(university));

  const resetPreview = () => { setPreview(null); setConfirmed(false); setFreeConfirmed(false); };
  function toggleReference(id: string, checked: boolean) {
    if (checked && selectedRefs.length >= 5) {setError('참고 자료는 직접 등록한 자료와 PDF 분석 자료를 합쳐 최대 5개까지 선택할 수 있습니다.'); return;}
    setSelectedRefs(checked ? [...selectedRefs, id] : selectedRefs.filter(item => item !== id));
    resetPreview();
  }
  function clearCatalogSelection() {
    setSelectedRefs(selectedRefs.filter(id => !catalogReferences.some(ref => ref.id === id)));
  }
  function selectApplication(id: string) {
    setApplicationId(id);
    const app = applications.find(item => item.id === id);
    if (app) {setDepartment(app.department); setUniversity(app.university);}
    else setUniversity('');
    clearCatalogSelection();
    resetPreview();
  }
  async function loadPdf(file?: File) {
    if (!file) return;
    setError(''); setMessage(''); setReading(true);
    const abort = new AbortController(); readController.current = abort;
    try {
      const text = await extractPdf(file, setProgress, abort.signal);
      if (!abort.signal.aborted) {setLocalText(text); setMessage('기기 안에서 읽었습니다. 인식 내용을 확인하고 수정해 주세요. AI로 전송하지 않았습니다.');}
    } catch (cause) { setError(cause instanceof Error && cause.name === 'AbortError' ? 'PDF 읽기를 취소했습니다.' : cause instanceof Error ? cause.message : 'PDF 읽기에 실패했습니다.'); }
    finally { setReading(false); setProgress(null); readController.current = null; }
  }
  function saveReference() {
    if (!refForm.text.trim()) {setError('참고 자료 내용을 입력해 주세요.'); return;}
    const reference = {...refForm, id: refForm.id || uid()};
    const exists = data.references.some(item => item.id === reference.id);
    onChange({...data, references: exists ? data.references.map(item => item.id === reference.id ? reference : item) : [...data.references, reference]});
    setRefForm(newReference()); setShowRefForm(false); resetPreview(); setError(''); setMessage('참고 자료를 이 브라우저에 저장했습니다.');
  }
  function removeReference(id: string) {
    if (!window.confirm('참고 자료를 삭제할까요? 출처 사본을 함께 저장한 질문지는 출처가 유지됩니다. 이전 질문지는 원문 연결이 사라질 수 있습니다.')) return;
    onChange({...data, references: data.references.filter(item => item.id !== id)});
    setSelectedRefs(selectedRefs.filter(item => item !== id)); resetPreview();
  }
  function preparePreview() {
    setError(''); setMessage('');
    try {
      const payload = parseGenerationRequest({type, department: department.trim(), excerpt: excerpt.trim(), count, references: selectedReferences, confirmedNonPersonal: true});
      const text = JSON.stringify(payload);
      if (suspectedPersonalData(text) || data.students.some(student => student.name.trim().length >= 2 && text.includes(student.name.trim()))) {
        throw new Error('PERSONAL_DATA');
      }
      setPreview(payload); setConfirmed(false); setFreeConfirmed(false);
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      setError(code === 'PERSONAL_DATA' ? '학생 이름이나 개인정보로 보이는 내용이 있습니다. 무료 API에 실제 학생 자료를 보내지 마세요. 가상·비개인 자료로 다시 작성해 주세요.' : code === 'EXCERPT_REQUIRED' ? '학생부형에는 비개인 활동 발췌문을 10자 이상 입력해 주세요.' : code === 'REFERENCE_REQUIRED' ? '제시문형에는 참고할 제시문 자료를 하나 이상 선택해 주세요.' : code === 'TOO_LARGE' ? '전송 내용은 40KB 이하여야 합니다. 발췌문과 참고 자료를 줄여 주세요.' : '학과와 자료 내용을 확인해 주세요. 발췌문은 8,000자, 참고 자료는 각 6,000자·최대 5개까지입니다.');
    }
  }
  function addSet(content: GeneratedContent, mode: 'demo' | 'ai') {
    const current = latest.current;
    const set: QuestionSet = {id: uid(), studentId, applicationId, title: title.trim() || `${type} 면접 연습`, type, createdAt: new Date().toISOString(), mode, passage: content.passage, questions: content.questions.map(question => ({...question, id: uid()})), sources: mode === 'ai' && preview ? preview.references.map(ref => ({...ref})) : []};
    current.onChange({...current.data, questionSets: [set, ...current.data.questionSets]});
    setActiveSetId(set.id); setMessage(mode === 'demo' ? '고정된 가상 예시를 불러왔습니다. 입력 자료를 분석한 AI 결과가 아닙니다.' : '질문지를 저장했습니다. 질문과 근거를 검토하고 수정해 주세요.');
  }
  async function requestGeneration() {
    if (!preview || !confirmed || !freeConfirmed || busy) return;
    setBusy(true); setError(''); setMessage('');
    const abort = new AbortController(); controller.current = abort;
    try {
      const generated = await generateQuestions(apiKey, preview, abort.signal);
      if (!abort.signal.aborted) {addSet(generated, 'ai'); resetPreview();}
    } catch (cause) {setError(cause instanceof Error ? cause.message : '질문 생성에 실패했습니다.');}
    finally {setBusy(false); controller.current = null;}
  }
  function editSet(patch: Partial<QuestionSet>) {
    if (!activeSet) return;
    onChange({...data, questionSets: data.questionSets.map(set => set.id === activeSet.id ? {...set, ...patch} : set)});
  }
  function editQuestion(id: string, patch: Partial<Question>) {
    if (activeSet) editSet({questions: activeSet.questions.map(question => question.id === id ? {...question, ...patch} : question)});
  }
  function deleteSet() {
    if (!activeSet) return;
    if (data.practices.some(practice => practice.questionSetId === activeSet.id)) {setError('모의면접에서 사용하는 질문지는 삭제할 수 없습니다. 연결된 모의면접을 먼저 변경해 주세요.'); return;}
    if (!window.confirm('이 질문지를 삭제할까요?')) return;
    onChange({...data, questionSets: data.questionSets.filter(set => set.id !== activeSet.id)}); setActiveSetId('');
  }
  return <div className="generator-page">
    <header className="page-heading no-print"><div><p className="eyebrow">QUESTION STUDIO</p><h1>질문 생성기</h1><p className="muted">활동의 맥락을 질문으로, 질문을 다음 연습으로 연결하세요.</p></div><span className="badge"><ShieldCheck size={15}/> 원본은 내 기기에</span></header>
    {error && <div className="alert error no-print" role="alert">{error}</div>}
    {message && <div className="alert no-print" role="status">{message}</div>}
    <section className="panel no-print">
      <div className="card-title"><h2>01 · 연습 방향 정하기</h2><span className="badge">{demo ? '가상 체험' : '내 브라우저 기록'}</span></div>
      <fieldset disabled={busy} className="form-grid">
        <label className="field">면접 유형<select value={type} onChange={event => {setType(event.target.value as InterviewType); clearCatalogSelection(); resetPreview();}}>{interviewTypes.map(value => <option key={value}>{value}</option>)}</select></label>
        <label className="field">학생 연결<select value={studentId} onChange={event => {setStudentId(event.target.value); setApplicationId(''); setUniversity(''); clearCatalogSelection(); resetPreview();}}><option value="">연결하지 않음</option>{data.students.map(student => <option key={student.id} value={student.id}>{student.number} {student.name}</option>)}</select></label>
        <label className="field">지원 대학 연결<select value={applicationId} onChange={event => selectApplication(event.target.value)}><option value="">연결하지 않음</option>{applications.map(app => <option key={app.id} value={app.id}>{app.university} · {app.department}</option>)}</select></label>
        <label className="field">학과·전공<input value={department} maxLength={100} placeholder="예: 환경공학과" onChange={event => {setDepartment(event.target.value); resetPreview();}}/></label>
        <label className="field">질문지 제목<input value={title} maxLength={100} placeholder={`${type} 면접 연습`} onChange={event => setTitle(event.target.value)}/></label>
        <label className="field">AI 질문 수<select value={count} onChange={event => {setCount(Number(event.target.value)); resetPreview();}}>{[2, 4, 6, 8].map(n => <option key={n} value={n}>{n}개</option>)}</select></label>
      </fieldset>
      <p className="muted">학생·지원 일정의 연결 ID와 학생 이름·번호는 AI 요청 항목에 포함하지 않습니다. 입력한 학과·발췌문과 선택한 참고자료의 대학·출처·분석 내용은 전송 확인 후 AI에 전달합니다.</p>
    </section>
    <section className="panel no-print">
      <div className="card-title"><h2>02 · 자료 읽기와 발췌</h2><FileText size={20}/></div>
      <details>
        <summary>학생부·PDF를 내 기기에서 읽기</summary>
        <p className="muted">텍스트·스캔 PDF 모두 지원합니다. 원본은 저장하거나 전송하지 않으며, 아래 인식 내용은 이 화면을 떠나면 지워집니다. 최대 25MB·40쪽.</p>
        <label className="field"><span><Upload size={15}/> PDF 선택</span><input type="file" accept="application/pdf,.pdf" disabled={reading || busy} onChange={event => {void loadPdf(event.target.files?.[0]); event.target.value = '';}}/></label>
        {reading && <div role="status"><p>{progress ? `${progress.page}/${progress.total}쪽 · ${progress.status}` : 'PDF 준비 중'}</p><progress max={1} value={progress ? (progress.page - 1 + progress.progress) / progress.total : 0}/><button className="btn secondary" onClick={() => readController.current?.abort()}>PDF 읽기 취소</button></div>}
        <label className="field">로컬 인식 내용 · 외부 전송 안 함<textarea rows={8} value={localText} onChange={event => setLocalText(event.target.value)} placeholder="PDF 인식 결과를 확인하고 잘못 읽힌 글자를 수정하세요. 텍스트를 직접 붙여넣을 수도 있습니다."/></label>
        <button className="btn ghost" onClick={() => setLocalText('')} disabled={!localText}>인식 내용 지우기</button>
      </details>
      <div className="alert"><ShieldCheck size={18}/><div><strong>무료 AI에는 가상·비개인·비기밀 자료만</strong><p>실제 학생부 전문은 보내지 않습니다. 이름만 가려도 개인을 식별할 수 있습니다. 로컬 인식 내용은 아래 칸에 자동으로 복사되지 않습니다.</p></div></div>
      <label className="field">전송할 활동 발췌문·관심 주제<textarea rows={5} maxLength={8000} value={excerpt} disabled={busy} onChange={event => {setExcerpt(event.target.value); resetPreview();}} placeholder="가상 활동 또는 개인을 식별하지 않는 일반적인 탐구 주제를 직접 작성하세요."/></label>
      <div className="toolbar"><span className="muted">{excerpt.length.toLocaleString()} / 8,000자</span><button className="btn ghost" disabled={busy} onClick={() => {setExcerpt(exampleExcerpt); if (!department) setDepartment('환경공학과'); resetPreview();}}>가상 발췌문 넣기</button></div>
    </section>
    <section className="panel no-print" aria-label="PDF 분석 참고자료">
      <div className="card-title"><div><p className="eyebrow">SOURCE LIBRARY</p><h2>PDF에서 정리한 면접 참고자료</h2></div><span className="badge">{catalogMatches.length}개 검색 결과</span></div>
      <p className="muted">대학·계열·현재 면접 유형에 맞는 분석 요약을 선택하세요. 원본 PDF 전체를 보내지 않고, 선택한 요약과 파일명·PDF 페이지를 질문 생성에 사용합니다. 자료 속 전형 정보는 해당 자료 연도 기준입니다.</p>
      <fieldset className="form-grid" disabled={busy}>
        <label className="field">참고자료 대학 검색<input list="catalog-universities" maxLength={100} value={university} placeholder="예: 서울대학교 · 비워 두면 전체 대학" onChange={event => {setUniversity(event.target.value); clearCatalogSelection(); resetPreview();}}/><datalist id="catalog-universities">{catalogUniversities.map(value => <option key={value} value={value}/>)}</datalist></label>
        <label className="field">참고자료 계열<select value={field} onChange={event => {setField(event.target.value); clearCatalogSelection(); resetPreview();}}>{['전체', '인문사회', '자연과학', '공통'].map(value => <option key={value}>{value}</option>)}</select></label>
      </fieldset>
      <p className="muted">현재 유형: {type} · 대학 공통 자료는 특정 대학의 기출을 뜻하지 않습니다. 페이지는 책에 인쇄된 쪽수가 아닌 PDF 파일의 1쪽부터 셉니다.</p>
      {university.trim() && catalogMatches.length > 0 && catalogMatches.every(ref => ref.university === '공통') && <div className="alert" role="status">현재 조건에 맞는 {university}의 대학별 분석 자료가 없어 공통 자료만 표시합니다. 이 자료를 해당 대학의 기출 경향으로 단정하지 마세요.</div>}
      {!catalogMatches.length && <div className="empty-state">조건에 맞는 분석 자료가 없습니다. 다른 대학의 자료를 해당 대학의 기출로 대신 사용하지 않습니다. 대학 검색이나 계열을 바꾸거나 직접 자료를 등록해 주세요.</div>}
      <div style={{maxHeight: '32rem', overflowY: 'auto'}}>
        {catalogMatches.map(ref => <article className="list-card" key={ref.id}>
          <label className="checkbox-field"><input type="checkbox" checked={selectedRefs.includes(ref.id)} disabled={busy || (!selectedRefs.includes(ref.id) && selectedRefs.length >= 5)} onChange={event => toggleReference(ref.id, event.target.checked)}/><strong>{ref.university || '대학 공통'} · {ref.department || ref.field} · {ref.interviewType}</strong></label>
          <p className="muted">{ref.year} · {ref.kind}</p>
          <p className="preserve-lines">{ref.fileName} · PDF {ref.pages.join(', ')}쪽</p>
          <details><summary>AI에 전달할 분석 내용 확인</summary><p className="preserve-lines">{ref.text}</p></details>
        </article>)}
      </div>
      <div className="transmission-preview" aria-label="선택한 참고자료">
        <h3>질문 생성에 사용할 자료 · {selectedReferences.length}/5</h3>
        {!selectedReferences.length ? <p className="muted">아직 선택한 자료가 없습니다. 목록을 보는 것만으로 전송되지 않습니다.</p> : selectedReferences.map(ref => <div key={ref.id} className="list-card"><strong>{ref.university || '대학 공통'} · {ref.department} · {ref.kind}</strong><p className="muted">{ref.source || '출처 미기재'}</p><button className="btn ghost" disabled={busy} onClick={() => toggleReference(ref.id, false)}>선택 해제</button></div>)}
        <p className="muted">대학·계열·면접 유형을 바꾸면 PDF 분석 자료 선택을 해제합니다. 직접 등록한 자료는 유지되므로 전송 전에 목적에 맞는지 확인하세요.</p>
        {mismatchedManualReferences.length > 0 && <p className="alert">직접 선택한 자료 중 현재 대학 검색과 다른 대학의 자료가 있습니다: {[...new Set(mismatchedManualReferences.map(ref => ref.university))].join(', ')}. 비교 연습 목적이 아니라면 선택을 해제해 주세요.</p>}
      </div>
    </section>
    <section className="panel no-print">
      <div className="card-title"><h2>직접 등록한 참고 자료</h2><button className="btn secondary" onClick={() => {setRefForm(newReference()); setShowRefForm(!showRefForm);}} disabled={busy}><Plus size={16}/> 자료 추가</button></div>
      <p className="muted">대학별 공개 면접 후기·기출 자료를 직접 등록하세요. 선택한 자료의 내용과 출처만 전송 미리보기에 포함됩니다.</p>
      {showRefForm && <form className="reference-form" onSubmit={event => {event.preventDefault(); saveReference();}}>
        <div className="form-grid">
          <label className="field">대학<input maxLength={100} value={refForm.university} onChange={e => setRefForm({...refForm, university: e.target.value})}/></label>
          <label className="field">학과<input maxLength={100} value={refForm.department} onChange={e => setRefForm({...refForm, department: e.target.value})}/></label>
          <label className="field">연도<input maxLength={10} value={refForm.year} placeholder="예: 2026" onChange={e => setRefForm({...refForm, year: e.target.value})}/></label>
          <label className="field">자료 종류<select value={refForm.kind} onChange={e => setRefForm({...refForm, kind: e.target.value})}>{['면접 후기', '기출 제시문', '공식 안내', '기타'].map(value => <option key={value}>{value}</option>)}</select></label>
        </div>
        <label className="field">출처·문서명<input maxLength={500} value={refForm.source} placeholder="공개 URL 또는 문서명·쪽수" onChange={e => setRefForm({...refForm, source: e.target.value})}/></label>
        <label className="field">참고할 내용<textarea rows={6} maxLength={6000} required value={refForm.text} onChange={e => setRefForm({...refForm, text: e.target.value})}/></label>
        <div className="toolbar"><button className="btn primary" type="submit">자료 저장</button><button className="btn ghost" type="button" onClick={() => setShowRefForm(false)}>취소</button></div>
      </form>}
      {!data.references.length && <div className="empty-state">직접 등록한 자료가 없습니다. 위의 PDF 분석 자료를 선택하거나 새로운 자료를 추가할 수 있습니다.</div>}
      {data.references.map(ref => <div className="list-card" key={ref.id}>
        <label><input type="checkbox" checked={selectedRefs.includes(ref.id)} disabled={busy || (!selectedRefs.includes(ref.id) && selectedRefs.length >= 5)} onChange={e => toggleReference(ref.id, e.target.checked)}/> <strong>{ref.university || '대학 미지정'} · {ref.kind}</strong> <span className="muted">{ref.year} {ref.department}</span></label>
        <p className="muted">{ref.source || '출처 미기재'} · {ref.text.length.toLocaleString()}자</p>
        <div className="toolbar"><button className="btn ghost" disabled={busy} onClick={() => {setRefForm({...ref}); setShowRefForm(true);}}>수정</button><button className="btn ghost danger" disabled={busy} onClick={() => removeReference(ref.id)}>삭제</button></div>
      </div>)}
    </section>
    <section className="panel no-print">
      <h2>03 · 확인하고 질문 만들기</h2>
      <p className="muted">AI 모델: {AI_MODEL}. 무료 사용량은 계정마다 다르며, 유료 프로젝트의 키에는 요금이 발생할 수 있습니다.</p>
      <div className="toolbar"><button className="btn primary" disabled={busy || reading || demo} onClick={preparePreview}><ShieldCheck size={17}/> 전송 내용 미리보기</button><button className="btn secondary" disabled={busy} onClick={() => {setError(''); addSet(demoQuestions(type), 'demo');}}><Sparkles size={17}/> 고정 예시 질문 보기</button></div>
      {demo && <p className="muted">가상 체험 모드에서는 외부 API를 호출하지 않습니다. 실제 생성은 내 기록 모드에서 사용할 수 있습니다.</p>}
      {preview && <div className="transmission-preview">
        <h3>AI 서비스로 보내는 내용 전체</h3>
        <p className="muted">이 브라우저에서 Google API로 직접 전송됩니다. GitHub에는 전송하지 않습니다. 서비스 제공사의 처리·보관 정책이 적용됩니다. 키는 헤더로만 보내며 아래 내용에 표시하지 않습니다.</p>
        <p className="muted">직접 연결에서는 이 페이지를 실행하는 브라우저가 키를 다룹니다. 공용 PC를 피하고 본인의 제한된 무료 키만 사용하세요.</p>
        <pre tabIndex={0}>{JSON.stringify(preview, null, 2)}</pre>
        <details><summary>고정 생성 지침을 포함한 요청 본문 전체</summary><pre tabIndex={0}>{JSON.stringify(createGeminiRequestBody(preview), null, 2)}</pre></details>
        <label className="checkbox-field"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e => setConfirmed(e.target.checked)}/> 위 내용 전체가 가상·비개인·비기밀 자료이며, 외부 전송 내용을 확인했습니다.</label>
        <label className="checkbox-field"><input type="checkbox" checked={freeConfirmed} disabled={busy} onChange={e => setFreeConfirmed(e.target.checked)}/> 결제를 활성화하지 않은 무료 프로젝트의 API 키인지 직접 확인했습니다.</label>
        {!apiKey && <p className="muted">설정에서 API 키를 입력한 후 진행하세요.</p>}
        <div className="toolbar"><button className="btn primary" disabled={!confirmed || !freeConfirmed || !apiKey || busy} onClick={() => void requestGeneration()}>{busy ? '질문 생성 중…' : '확인한 내용으로 AI 질문 생성'}</button>{busy ? <button className="btn secondary" onClick={() => controller.current?.abort()}>생성 취소</button> : <button className="btn ghost" onClick={resetPreview}>전송 취소</button>}</div>
      </div>}
    </section>
    <section className="panel no-print">
      <div className="card-title"><h2>저장한 질문지</h2><span className="badge">{data.questionSets.length}개</span></div>
      {!data.questionSets.length ? <div className="empty-state"><FileText size={28}/><p>첫 질문지를 만들어 보세요.</p></div> : <label className="field">질문지 선택<select value={activeSetId} onChange={e => setActiveSetId(e.target.value)}><option value="">선택해 주세요</option>{data.questionSets.map(set => <option key={set.id} value={set.id}>{set.title} · {set.mode === 'demo' ? '고정 예시' : 'AI 생성'} · {new Date(set.createdAt).toLocaleDateString('ko-KR')}</option>)}</select></label>}
    </section>
    {activeSet && <section className="panel print-area">
      <div className="card-title"><div><p className="eyebrow">INTERVIEW QUESTIONS</p><h2>{activeSet.title}</h2></div><div className="toolbar no-print"><button className="btn secondary" onClick={() => window.print()}><Printer size={16}/> 인쇄·PDF</button><button className="btn ghost danger" onClick={deleteSet}><X size={16}/> 삭제</button></div></div>
      <p className="muted">{data.students.find(student => student.id === activeSet.studentId)?.name || '학생 연결 없음'} · {activeSet.type} · {activeSet.mode === 'demo' ? '고정 가상 예시 — 입력 내용을 분석한 결과가 아닙니다.' : 'AI 생성 — 교사의 검토가 필요합니다.'}</p>
      <label className="field no-print">질문지 제목 수정<input maxLength={100} value={activeSet.title} onChange={e => editSet({title: e.target.value})}/></label>
      {activeSet.type === '제시문' && <><label className="field no-print">연습 제시문 · 창작 자료<textarea rows={7} value={activeSet.passage} onChange={e => editSet({passage: e.target.value})}/></label><div className="print-only"><h3>연습 제시문 · 창작 자료</h3><p className="preserve-lines">{activeSet.passage}</p></div></>}
      {activeSet.questions.map((question, index) => <article className="question-card" key={question.id}>
        <div className="card-title"><h3>질문 {String(index + 1).padStart(2, '0')}</h3><span className="badge">{question.sourceIds.length ? '등록 자료 참고' : '일반 연습 질문'}</span></div>
        <div className="no-print">
          <label className="field">질문<textarea rows={2} value={question.text} onChange={e => editQuestion(question.id, {text: e.target.value})}/></label>
          <label className="field">꼬리질문<textarea rows={2} value={question.followUp} onChange={e => editQuestion(question.id, {followUp: e.target.value})}/></label>
          <div className="grid-2"><label className="field">질문 의도<textarea rows={2} value={question.intent} onChange={e => editQuestion(question.id, {intent: e.target.value})}/></label><label className="field">활동 근거<textarea rows={2} value={question.evidence} onChange={e => editQuestion(question.id, {evidence: e.target.value})}/></label></div>
          <label className="field">예시 답안·답변 방향<textarea rows={3} value={question.sampleAnswer} onChange={e => editQuestion(question.id, {sampleAnswer: e.target.value})}/></label>
          <label className="field">평가 관점<textarea rows={2} value={question.rubric} onChange={e => editQuestion(question.id, {rubric: e.target.value})}/></label>
        </div>
        <div className="print-only"><p>{question.text}</p><p>꼬리질문: {question.followUp}</p><p>의도: {question.intent}</p><p>근거: {question.evidence}</p><p>답변 방향: {question.sampleAnswer}</p><p>평가 관점: {question.rubric}</p></div>
        {!!question.sourceIds.length && <div className="reference-citations"><strong>참고한 자료 · 파일명과 PDF 페이지</strong>{question.sourceIds.map(id => {const ref = activeSet.sources?.find(item => item.id === id) ?? allReferences.find(item => item.id === id); return <p className="muted" key={id}>{ref ? `${ref.university} ${ref.kind} · ${ref.source || '출처 미기재'}` : '이전 질문지의 참고 자료를 찾을 수 없습니다.'}</p>;})}<p className="muted">출처를 참고해 새로 만든 연습 질문입니다. 원본의 실제 기출 문항과 같다는 뜻은 아닙니다.</p></div>}
      </article>)}
    </section>}
    {!currentStudent && studentId && <p className="alert no-print">연결된 학생이 없습니다. 학생 선택을 다시 확인해 주세요.</p>}
  </div>;
}
