import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Application, DataProps, InterviewType, Stage, Student } from '../types';
import { interviewTypes, uid } from '../types';
import { conflictingApplications, readableDate } from '../lib/schedule';
import StudentImport from './StudentImport';

const blankStudent = (): Student => ({ id: '', name: '', number: '', note: '' });
const blankApplication = (studentId = ''): Application => ({
  id: '', studentId, university: '', department: '', admission: '', date: '', endTime: '',
  location: '', types: ['학생부'], stage: '미확인', note: '',
});

export default function Schedule({ data, onChange }: DataProps) {
  const [studentDraft, setStudentDraft] = useState<Student>(blankStudent);
  const [studentForm, setStudentForm] = useState(false);
  const [application, setApplication] = useState<Application | null>(null);
  const [studentFilter, setStudentFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [message, setMessage] = useState('');
  const conflictIds = useMemo(() => conflictingApplications(data.applications), [data.applications]);
  const filtered = data.applications.filter((item) =>
    (showInactive || item.stage !== '불합격') && (!studentFilter || item.studentId === studentFilter)
    && (!typeFilter || item.types.includes(typeFilter as InterviewType)),
  ).sort((a, b) => a.date.localeCompare(b.date));
  const studentName = (id: string) => data.students.find((student) => student.id === id)?.name ?? '삭제된 학생';
  const updateApplication = <K extends keyof Application>(key: K, value: Application[K]) => {
    setApplication((current) => current ? { ...current, [key]: value } : null);
  };

  function saveStudent(event: FormEvent) {
    event.preventDefault();
    if (!studentDraft.name.trim()) { setMessage('학생 이름 또는 별칭을 입력해 주세요.'); return; }
    if (!studentDraft.id && data.students.length >= 1000) {setMessage('학생은 최대 1,000명까지 등록할 수 있어요.'); return;}
    const saved = { ...studentDraft, id: studentDraft.id || uid(), name: studentDraft.name.trim(), number: studentDraft.number.trim() };
    if (saved.number && data.students.some((student) => student.id !== saved.id && student.number === saved.number)) {
      setMessage('이미 등록된 번호예요. 학생 번호를 확인해 주세요.'); return;
    }
    onChange({ ...data, students: studentDraft.id ? data.students.map((item) => item.id === saved.id ? saved : item) : [...data.students, saved] });
    setStudentDraft(blankStudent()); setStudentForm(false); setMessage('학생 정보를 저장했어요.');
  }

  function removeStudent(student: Student) {
    if (data.applications.some((item) => item.studentId === student.id) || data.questionSets.some((item) => item.studentId === student.id)
      || data.practices.some((item) => item.studentId === student.id)) {
      setMessage('이 학생의 지원 대학·질문지·모의면접 기록이 있어요. 연결된 기록을 먼저 정리해 주세요.'); return;
    }
    if (!window.confirm(`${student.name} 학생을 삭제할까요?`)) return;
    onChange({ ...data, students: data.students.filter((item) => item.id !== student.id) });
    if (studentFilter === student.id) setStudentFilter('');
    if (studentDraft.id === student.id) { setStudentForm(false); setStudentDraft(blankStudent()); }
    setMessage('학생을 삭제했어요.');
  }

  function saveApplication(event: FormEvent) {
    event.preventDefault();
    if (!application) return;
    if (!data.students.some((student) => student.id === application.studentId)) { setMessage('등록된 학생을 선택해 주세요.'); return; }
    if (!application.university.trim() || !application.department.trim() || !application.date || Number.isNaN(new Date(application.date).getTime())) {
      setMessage('대학, 학과와 면접 일시를 확인해 주세요.'); return;
    }
    if (!application.types.length) { setMessage('면접 방식을 하나 이상 선택해 주세요.'); return; }
    if (application.endTime && application.endTime <= application.date.slice(11, 16)) {
      setMessage('종료 시간은 시작 시간보다 늦어야 해요. 같은 날의 종료 시간을 입력해 주세요.'); return;
    }
    if (application.id && data.applications.find((item) => item.id === application.id)?.studentId !== application.studentId
      && (data.questionSets.some((item) => item.applicationId === application.id) || data.practices.some((item) => item.applicationId === application.id))) {
      setMessage('연결된 질문지 또는 모의면접이 있어 학생을 변경할 수 없어요. 새 일정을 등록해 주세요.'); return;
    }
    const saved = { ...application, id: application.id || uid(), university: application.university.trim(), department: application.department.trim() };
    onChange({ ...data, applications: application.id ? data.applications.map((item) => item.id === saved.id ? saved : item) : [...data.applications, saved] });
    setMonth(new Date(new Date(saved.date).getFullYear(), new Date(saved.date).getMonth(), 1));
    setApplication(null); setMessage('면접 일정을 저장했어요.');
  }

  function removeApplication(item: Application) {
    if (data.questionSets.some((questionSet) => questionSet.applicationId === item.id) || data.practices.some((practice) => practice.applicationId === item.id)) {
      setMessage('연결된 질문지 또는 모의면접 기록이 있어 삭제할 수 없어요. 기록을 먼저 정리하거나 1단계 상태를 변경해 주세요.'); return;
    }
    if (!window.confirm(`${item.university} 면접 일정을 삭제할까요?`)) return;
    onChange({ ...data, applications: data.applications.filter((entry) => entry.id !== item.id) });
    if (application?.id === item.id) setApplication(null);
    setMessage('면접 일정을 삭제했어요.');
  }

  function changeStage(item: Application, stage: Stage) {
    onChange({ ...data, applications: data.applications.map((entry) => entry.id === item.id ? { ...entry, stage } : entry) });
    setMessage(stage === '불합격' ? '예정 일정에서 제외했어요. ‘불합격 포함’을 켜면 다시 확인하고 복구할 수 있어요.' : '1단계 상태를 변경했어요.');
  }

  const card = (item: Application) => <article className="list-card" key={item.id}>
    <div className="toolbar"><div><p className="eyebrow">{studentName(item.studentId)} · {item.admission || '전형 미입력'}</p><h3 className="card-title">{item.university} <span className="muted">{item.department}</span></h3></div><span className={`badge ${item.stage === '불합격' ? 'inactive' : item.stage === '합격' ? 'success' : ''}`}>{item.stage === '불합격' ? '불합격 · 비활성' : `1단계 ${item.stage}`}</span></div>
    <p><strong>{readableDate(item.date)}</strong>{item.endTime ? ` ~ ${item.endTime}` : ''} · {item.location || '장소 미입력'}</p>
    <div className="toolbar"><div>{item.types.map((type) => <span className="badge" key={type}>{type}</span>)}</div>{conflictIds.has(item.id) && <span className="badge warning">같은 학생의 일정 겹침</span>}</div>
    {item.note && <p className="muted">{item.note}</p>}
    <div className="toolbar"><label className="field">1단계 결과<select aria-label={`${studentName(item.studentId)} ${item.university} 1단계 결과`} value={item.stage} onChange={(event) => changeStage(item, event.target.value as Stage)}><option>미확인</option><option>합격</option><option>불합격</option></select></label><div className="toolbar"><button className="btn secondary" onClick={() => { setApplication({ ...item, types: [...item.types] }); setMessage(''); }}>일정 수정</button><button className="btn ghost danger" onClick={() => removeApplication(item)}>일정 삭제</button></div></div>
  </article>;

  const firstWeekday = month.getDay();
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const monthPrefix = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;

  return <section>
    <div className="page-heading"><div><p className="eyebrow">INTERVIEW SCHEDULE</p><h1>면접 일정</h1><p className="muted">우리 반의 다음 면접, 빠짐없이 준비해요.</p></div><button className="btn primary" disabled={!data.students.length} onClick={() => { setApplication(blankApplication(studentFilter || data.students[0]?.id)); setMessage(''); }}>+ 면접 일정 추가</button></div>
    {message && <p className="alert" role="status">{message}</p>}
    <details className="panel" open={studentForm || !data.students.length}><summary>학생 관리 <span className="badge">{data.students.length}명</span></summary><p className="muted">이름 대신 별칭을 사용해도 좋아요. 이 정보는 브라우저에만 보관돼요.</p>
      <StudentImport data={data} onChange={onChange}/>
      <button className="btn ghost" onClick={() => { setStudentDraft(blankStudent()); setStudentForm(true); }}>+ 학생 등록</button>
      {studentForm && <form className="form-grid" onSubmit={saveStudent}>
        <label className="field">학생 이름 / 별칭<input required maxLength={60} value={studentDraft.name} onChange={(event) => setStudentDraft({ ...studentDraft, name: event.target.value })} placeholder="예: 가상학생 가람" /></label>
        <label className="field">학생 번호<input maxLength={20} value={studentDraft.number} onChange={(event) => setStudentDraft({ ...studentDraft, number: event.target.value })} placeholder="예: 30101" /></label>
        <label className="field">학생 메모<textarea maxLength={2000} value={studentDraft.note} onChange={(event) => setStudentDraft({ ...studentDraft, note: event.target.value })} /></label>
        <div className="toolbar"><button className="btn primary" type="submit">학생 저장</button><button className="btn ghost" type="button" onClick={() => { setStudentForm(false); setStudentDraft(blankStudent()); }}>취소</button></div>
      </form>}
      <div className="student-list">{data.students.map((student) => <div className="list-card" key={student.id}><div className="toolbar"><div><strong>{student.name}</strong> <span className="muted">{student.number}</span>{student.note && <p className="muted">{student.note}</p>}</div><div className="toolbar"><button className="btn ghost" onClick={() => { setStudentDraft({ ...student }); setStudentForm(true); }}>학생 수정</button><button className="btn ghost danger" onClick={() => removeStudent(student)}>학생 삭제</button></div></div></div>)}</div>
      {!data.students.length && <p className="empty-state">학생을 먼저 등록하면 대학별 면접 일정을 추가할 수 있어요.</p>}
    </details>
    {application && <section className="panel" aria-label="면접 일정 편집"><h2>{application.id ? '면접 일정 수정' : '새 면접 일정'}</h2><form className="form-grid" onSubmit={saveApplication}>
      <label className="field">학생<select required value={application.studentId} onChange={(event) => updateApplication('studentId', event.target.value)}><option value="">학생 선택</option>{data.students.map((student) => <option key={student.id} value={student.id}>{student.name} {student.number}</option>)}</select></label>
      <label className="field">대학<input required maxLength={100} value={application.university} onChange={(event) => updateApplication('university', event.target.value)} placeholder="예: 가상대학교" /></label>
      <label className="field">학과<input required maxLength={100} value={application.department} onChange={(event) => updateApplication('department', event.target.value)} /></label>
      <label className="field">전형<input maxLength={100} value={application.admission} onChange={(event) => updateApplication('admission', event.target.value)} /></label>
      <label className="field">면접 일시<input required type="datetime-local" value={application.date} onChange={(event) => updateApplication('date', event.target.value)} /></label>
      <label className="field">종료 시간 (선택)<input type="time" value={application.endTime} onChange={(event) => updateApplication('endTime', event.target.value)} /><small className="muted">미입력 시 30분으로 일정 겹침을 확인해요.</small></label>
      <label className="field">장소<input maxLength={200} value={application.location} onChange={(event) => updateApplication('location', event.target.value)} /></label>
      <label className="field">1단계 상태<select value={application.stage} onChange={(event) => updateApplication('stage', event.target.value as Stage)}><option>미확인</option><option>합격</option><option>불합격</option></select></label>
      <fieldset className="field"><legend>면접 방식 (복수 선택)</legend><div className="toolbar">{interviewTypes.map((type) => <label key={type}><input type="checkbox" checked={application.types.includes(type)} onChange={(event) => updateApplication('types', event.target.checked ? [...application.types, type] : application.types.filter((item) => item !== type))} /> {type}</label>)}</div></fieldset>
      <label className="field">준비 메모<textarea maxLength={3000} value={application.note} onChange={(event) => updateApplication('note', event.target.value)} /></label>
      <div className="toolbar"><button className="btn primary" type="submit">일정 저장</button><button className="btn ghost" type="button" onClick={() => setApplication(null)}>취소</button></div>
    </form></section>}
    <div className="panel"><div className="toolbar">
      <label className="field">학생 필터<select value={studentFilter} onChange={(event) => setStudentFilter(event.target.value)}><option value="">전체 학생</option>{data.students.map((student) => <option key={student.id} value={student.id}>{student.name}</option>)}</select></label>
      <label className="field">면접 방식 필터<select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option value="">전체 방식</option>{interviewTypes.map((type) => <option key={type}>{type}</option>)}</select></label>
      <label><input type="checkbox" checked={showInactive} onChange={(event) => setShowInactive(event.target.checked)} /> 불합격 포함</label>
      <div className="toolbar"><button className={`btn ${view === 'list' ? 'primary' : 'secondary'}`} aria-pressed={view === 'list'} onClick={() => setView('list')}>목록</button><button className={`btn ${view === 'calendar' ? 'primary' : 'secondary'}`} aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>달력</button></div>
    </div><p className="muted">{filtered.length}개의 면접 · 종료 시간이 없는 일정은 30분으로 겹침을 확인해요.</p></div>
    {view === 'list' ? <div>{filtered.length ? filtered.map(card) : <div className="panel empty-state"><h2>표시할 면접 일정이 없어요</h2><p>새 일정을 추가하거나 필터와 불합격 포함 설정을 확인해 주세요.</p></div>}</div>
      : <section className="panel calendar" aria-label="월간 면접 달력"><div className="toolbar"><button className="btn secondary" aria-label="이전 달" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>←</button><h2>{month.getFullYear()}년 {month.getMonth() + 1}월</h2><button className="btn secondary" aria-label="다음 달" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>→</button><button className="btn ghost" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>이번 달</button></div>
        <div className="calendar-grid">{['일', '월', '화', '수', '목', '금', '토'].map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
          {Array.from({ length: firstWeekday }, (_, index) => <div className="calendar-day empty" key={`blank-${index}`} aria-hidden="true" />)}
          {Array.from({ length: daysInMonth }, (_, index) => { const day = index + 1; const date = `${monthPrefix}-${String(day).padStart(2, '0')}`; return <div className="calendar-day" key={date}><strong>{day}</strong>{filtered.filter((item) => item.date.startsWith(date)).map((item) => <button className={`calendar-event ${item.stage === '불합격' ? 'inactive' : ''}`} key={item.id} title={`${studentName(item.studentId)} ${item.university} ${readableDate(item.date)}`} onClick={() => setApplication({ ...item, types: [...item.types] })}><span>{item.date.slice(11, 16)} {studentName(item.studentId)}</span><span>{item.university}</span>{conflictIds.has(item.id) && <span>시간 겹침</span>}{item.stage === '불합격' && <span>비활성</span>}</button>)}</div>; })}
        </div>
      </section>}
  </section>;
}
