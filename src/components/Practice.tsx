import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { DataProps, Practice as PracticeRecord, QuestionSet } from '../types';
import { uid } from '../types';
import { readableDate } from '../lib/schedule';

const blankPractice = (studentId = ''): PracticeRecord => ({
  id: '', studentId, applicationId: '', questionSetId: '', date: '', status: '준비',
  answers: {}, feedback: {}, strengths: '', improvements: '', nextTask: '',
});

function isCompatible(set: QuestionSet, studentId: string, applicationId: string) {
  return (!set.studentId || set.studentId === studentId) && (!set.applicationId || set.applicationId === applicationId);
}

interface Props extends DataProps {
  initialQuestionSetId?: string;
  onInitialSetConsumed?: () => void;
}

export default function Practice({ data, onChange, initialQuestionSetId, onInitialSetConsumed }: Props) {
  const [draft, setDraft] = useState<PracticeRecord | null>(null);
  const [filterStudent, setFilterStudent] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [message, setMessage] = useState('');
  const consumedInitialSet = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!initialQuestionSetId) {
      consumedInitialSet.current = undefined;
      return;
    }
    if (consumedInitialSet.current === initialQuestionSetId) return;
    consumedInitialSet.current = initialQuestionSetId;
    const set = data.questionSets.find((item) => item.id === initialQuestionSetId);
    if (set) {
      setDraft({ ...blankPractice(set.studentId), applicationId: set.applicationId, questionSetId: set.id });
      setMessage(set.studentId
        ? '선택한 질문지를 열었어요. 연습 일시와 답변을 기록한 뒤 저장해 주세요.'
        : '선택한 공통 질문지를 열었어요. 질문을 먼저 확인하고, 기록을 저장할 때 연습 학생과 일시를 선택해 주세요.');
    } else {
      setMessage('선택한 질문지를 찾을 수 없어요. 저장된 질문지를 다시 선택해 주세요.');
    }
    onInitialSetConsumed?.();
  }, [initialQuestionSetId, data.questionSets, onInitialSetConsumed]);
  const applications = data.applications.filter((item) => item.studentId === draft?.studentId);
  const questionSets = draft ? data.questionSets.filter((set) => isCompatible(set, draft.studentId, draft.applicationId)) : [];
  const selectedSet = questionSets.find((set) => set.id === draft?.questionSetId);
  const records = data.practices.filter((item) => (!filterStudent || item.studentId === filterStudent)
    && (!filterStatus || item.status === filterStatus)).sort((a, b) => a.date.localeCompare(b.date));
  const studentName = (studentId: string) => data.students.find((student) => student.id === studentId)?.name ?? '삭제된 학생';
  const applicationName = (applicationId: string) => {
    const item = data.applications.find((application) => application.id === applicationId);
    return item ? `${item.university} · ${item.department}` : '대학 미지정';
  };
  const update = <K extends keyof PracticeRecord>(key: K, value: PracticeRecord[K]) => setDraft((current) => current ? { ...current, [key]: value } : null);

  function startPractice() {
    const studentId = filterStudent || data.students[0]?.id || '';
    const applicationId = data.applications.find((item) => item.studentId === studentId && item.stage !== '불합격')?.id || '';
    const questionSetId = data.questionSets.find((set) => isCompatible(set, studentId, applicationId))?.id || '';
    setDraft({ ...blankPractice(studentId), applicationId, questionSetId });
    setMessage('');
  }

  function hasWrittenAnswers() {
    return !!draft && [...Object.values(draft.answers), ...Object.values(draft.feedback)].some((value) => value.trim());
  }

  function changeStudent(studentId: string) {
    if (!draft) return;
    if (hasWrittenAnswers() && !window.confirm('학생을 변경하면 현재 질문별 답변과 피드백을 초기화해요. 변경할까요?')) return;
    const applicationId = data.applications.find((item) => item.studentId === studentId && item.stage !== '불합격')?.id || '';
    const canKeep = data.questionSets.some((set) => set.id === draft.questionSetId && isCompatible(set, studentId, applicationId));
    const questionSetId = canKeep ? draft.questionSetId : data.questionSets.find((set) => isCompatible(set, studentId, applicationId))?.id || '';
    setDraft({ ...draft, studentId, applicationId, questionSetId, answers: {}, feedback: {}, strengths: '', improvements: '', nextTask: '' });
  }

  function changeApplication(applicationId: string) {
    if (!draft) return;
    const canKeep = data.questionSets.some((set) => set.id === draft.questionSetId && isCompatible(set, draft.studentId, applicationId));
    if (!canKeep && hasWrittenAnswers() && !window.confirm('대학을 변경하면 질문별 답변과 피드백을 초기화해요. 변경할까요?')) return;
    const questionSetId = canKeep ? draft.questionSetId : data.questionSets.find((set) => isCompatible(set, draft.studentId, applicationId))?.id || '';
    setDraft({ ...draft, applicationId, questionSetId, answers: canKeep ? draft.answers : {}, feedback: canKeep ? draft.feedback : {} });
  }

  function changeQuestionSet(questionSetId: string) {
    if (!draft || questionSetId === draft.questionSetId) return;
    if (hasWrittenAnswers() && !window.confirm('질문지를 바꾸면 현재 질문별 답변과 피드백을 초기화해요. 변경할까요?')) return;
    setDraft({ ...draft, questionSetId, answers: {}, feedback: {} });
  }

  function savePractice(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    if (!data.students.some((student) => student.id === draft.studentId)) { setMessage('등록된 학생을 선택해 주세요.'); return; }
    if (draft.applicationId && !data.applications.some((item) => item.id === draft.applicationId && item.studentId === draft.studentId)) {
      setMessage('학생에게 연결된 지원 대학을 선택해 주세요.'); return;
    }
    if (!selectedSet || !selectedSet.questions.length) { setMessage('사용할 질문지가 없어요. 질문 생성기에서 질문지를 먼저 저장해 주세요.'); return; }
    if (!draft.date || Number.isNaN(new Date(draft.date).getTime())) { setMessage('모의면접 일시를 입력해 주세요.'); return; }
    const saved = { ...draft, id: draft.id || uid() };
    onChange({ ...data, practices: draft.id ? data.practices.map((item) => item.id === draft.id ? saved : item) : [...data.practices, saved] });
    setDraft(null); setMessage('모의면접 기록을 브라우저에 저장했어요.');
  }

  function removePractice(item: PracticeRecord) {
    if (!window.confirm('이 모의면접 일정과 답변·피드백 기록을 삭제할까요?')) return;
    onChange({ ...data, practices: data.practices.filter((entry) => entry.id !== item.id) });
    if (draft?.id === item.id) setDraft(null);
    setMessage('모의면접 기록을 삭제했어요.');
  }

  return <section>
    <div className="page-heading"><div><p className="eyebrow">MOCK INTERVIEW</p><h1>모의면접</h1><p className="muted">질문에서 답변으로, 연습에서 자신감으로.</p></div><button className="btn primary" disabled={!data.students.length} onClick={startPractice}>+ 모의면접 추가</button></div>
    {message && <p className="alert" role="status">{message}</p>}
    {!data.students.length && <div className="panel empty-state"><h2>기록을 저장하려면 학생을 등록해 주세요</h2><p>공통 질문지는 아래에서 먼저 확인할 수 있어요. 답변을 저장하려면 면접 일정의 학생 관리에서 연습 학생을 등록해 주세요.</p></div>}
    {draft && <section className="panel" aria-label="모의면접 기록 편집"><h2>{draft.id ? '모의면접 기록 수정' : '새 모의면접 준비'}</h2><form onSubmit={savePractice}>
      <div className="form-grid">
        <label className="field">연습 학생<select required value={draft.studentId} onChange={(event) => changeStudent(event.target.value)}><option value="">학생 선택</option>{data.students.map((student) => <option key={student.id} value={student.id}>{student.name} {student.number}</option>)}</select></label>
        <label className="field">지원 대학<select value={draft.applicationId} onChange={(event) => changeApplication(event.target.value)}><option value="">대학 미지정 · 공통 연습</option>{applications.map((item) => <option key={item.id} value={item.id}>{item.university} · {item.department}{item.stage === '불합격' ? ' (불합격)' : ''}</option>)}</select></label>
        <label className="field">연습 일시<input required type="datetime-local" value={draft.date} onChange={(event) => update('date', event.target.value)} /></label>
        <label className="field">연습 상태<select value={draft.status} onChange={(event) => update('status', event.target.value as PracticeRecord['status'])}><option>준비</option><option>완료</option></select></label>
        <label className="field">사용할 질문지<select required value={draft.questionSetId} onChange={(event) => changeQuestionSet(event.target.value)}><option value="">질문지 선택</option>{questionSets.map((set) => <option key={set.id} value={set.id}>{set.title} · {set.type}</option>)}</select><small className="muted">선택한 학생·대학과 연결된 질문지 또는 공통 질문지만 표시해요.</small></label>
      </div>
      {!questionSets.length && <p className="alert">연결할 질문지가 없어요. 질문 생성기에서 해당 학생·대학의 질문지를 먼저 저장해 주세요.</p>}
      {selectedSet && <section aria-label="질문별 답변과 피드백"><div className="toolbar"><h3>{selectedSet.title}</h3><span className="badge">메인 질문 {selectedSet.questions.length}개</span><span className="badge">꼬리질문 별도</span><span className="badge">{selectedSet.mode === 'demo' ? '가상 예시' : selectedSet.mode === 'ai' ? 'AI 생성' : selectedSet.mode === 'local' ? '학생부 로컬 초안' : '직접 작성'}</span></div>
        {selectedSet.passage && <div className="list-card"><h4>연습 제시문 · AI 창작 여부는 질문지에서 확인</h4><p className="preserve-lines">{selectedSet.passage}</p></div>}
        {selectedSet.questions.map((question, index) => <article className="list-card" key={question.id}><p className="eyebrow">메인 질문 {String(index + 1).padStart(2, '0')}</p><h3 className="card-title">{question.text}</h3>
          {question.followUp && <p className="muted">꼬리질문 · {question.followUp}</p>}
          {(question.intent || question.rubric || question.sampleAnswer || question.evidence) && <details><summary>교사용 질문 의도와 평가 참고</summary>{question.intent && <p>{question.intent}</p>}{question.evidence && <p>활동 근거 · {question.evidence}</p>}{question.rubric && <p>평가 관점 · {question.rubric}</p>}{question.sampleAnswer && <p>예시 답안 · {question.sampleAnswer}</p>}</details>}
          <div className="grid-2"><label className="field">질문 {index + 1} 학생 답변<textarea rows={5} maxLength={10000} value={draft.answers[question.id] || ''} onChange={(event) => update('answers', { ...draft.answers, [question.id]: event.target.value })} placeholder="학생이 설명한 내용과 구체적인 사례를 기록해 주세요." /></label>
            <label className="field">질문 {index + 1} 교사 피드백<textarea rows={5} maxLength={10000} value={draft.feedback[question.id] || ''} onChange={(event) => update('feedback', { ...draft.feedback, [question.id]: event.target.value })} placeholder="잘한 점과 다음 답변에서 보완할 점을 남겨 주세요." /></label></div>
        </article>)}
      </section>}
      <div className="form-grid"><label className="field">종합 강점<textarea rows={3} maxLength={5000} value={draft.strengths} onChange={(event) => update('strengths', event.target.value)} /></label><label className="field">보완할 점<textarea rows={3} maxLength={5000} value={draft.improvements} onChange={(event) => update('improvements', event.target.value)} /></label><label className="field">다음 연습 과제<textarea rows={3} maxLength={5000} value={draft.nextTask} onChange={(event) => update('nextTask', event.target.value)} /></label></div>
      <p className="muted">답변과 교사 피드백은 AI에 전송하지 않아요. 아래 저장 버튼을 누르면 이 브라우저에 보관돼요.</p>
      <div className="toolbar"><button className="btn primary" type="submit" disabled={!selectedSet || !draft.studentId}>모의면접 저장</button><button className="btn ghost" type="button" onClick={() => setDraft(null)}>취소</button></div>
    </form></section>}
    <div className="panel toolbar"><label className="field">연습 학생 필터<select value={filterStudent} onChange={(event) => setFilterStudent(event.target.value)}><option value="">전체 학생</option>{data.students.map((student) => <option value={student.id} key={student.id}>{student.name}</option>)}</select></label><label className="field">연습 상태 필터<select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)}><option value="">전체 상태</option><option>준비</option><option>완료</option></select></label><span className="muted">{records.length}개의 연습 기록</span></div>
    {records.length ? records.map((item) => { const set = data.questionSets.find((entry) => entry.id === item.questionSetId); const answerCount = Object.values(item.answers).filter((answer) => answer.trim()).length; return <article className="list-card" key={item.id}><div className="toolbar"><div><p className="eyebrow">{applicationName(item.applicationId)}</p><h2 className="card-title">{studentName(item.studentId)}의 모의면접</h2></div><span className={`badge ${item.status === '완료' ? 'success' : ''}`}>{item.status}</span></div>
      <p><strong>{readableDate(item.date)}</strong></p><p className="muted">{set?.title || '연결된 질문지가 없어요'} · 답변 {answerCount}/{set?.questions.length ?? 0}개</p>
      {item.strengths && <p><strong>강점</strong> · {item.strengths}</p>}{item.improvements && <p><strong>보완</strong> · {item.improvements}</p>}{item.nextTask && <p><strong>다음 연습</strong> · {item.nextTask}</p>}
      <div className="toolbar"><button className="btn secondary" onClick={() => { setDraft({ ...item, answers: { ...item.answers }, feedback: { ...item.feedback } }); setMessage(''); }}>답변·피드백 기록</button><button className="btn ghost" onClick={() => { onChange({ ...data, practices: data.practices.map((entry) => entry.id === item.id ? { ...entry, status: item.status === '준비' ? '완료' : '준비' } : entry) }); setMessage('연습 상태를 변경했어요.'); }}>{item.status === '준비' ? '완료로 표시' : '준비로 되돌리기'}</button><button className="btn ghost danger" onClick={() => removePractice(item)}>연습 삭제</button></div>
    </article>; }) : <div className="panel empty-state"><h2>연습 기록을 차곡차곡</h2><p>질문지를 저장하고 모의면접을 추가하면 답변과 피드백을 함께 관리할 수 있어요.</p></div>}
  </section>;
}
