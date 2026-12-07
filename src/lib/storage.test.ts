import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AppData } from '../types';
import { emptyData } from '../types';
import { clearData, loadData, saveData, validateData } from './storage';

function fixture(): AppData {
  return {
    version: 1,
    students: [{ id: 's1', name: '가상학생', number: '1', note: '개인정보 없는 테스트 자료' }, { id: 's2', name: '가상학생2', number: '2', note: '' }],
    applications: [{ id: 'a1', studentId: 's1', university: '가상대', department: '가상학과', admission: '', date: '2026-12-10T09:00', endTime: '09:30', location: '', types: ['학생부'], stage: '합격', note: '' }],
    references: [],
    questionSets: [{ id: 'q1', studentId: 's1', applicationId: 'a1', title: '가상 질문지', type: '학생부', createdAt: '2026-12-05T10:00:00.000Z', mode: 'manual', passage: '', questions: [{ id: 'item1', text: '가상 활동을 설명해 주세요.', followUp: '', intent: '', evidence: '', sourceIds: [], sampleAnswer: '', rubric: '' }] }],
    practices: [{ id: 'p1', studentId: 's1', applicationId: 'a1', questionSetId: 'q1', date: '2026-12-08T09:00', status: '준비', answers: { item1: '가상 답변' }, feedback: { item1: '가상 피드백' }, strengths: '', improvements: '', nextTask: '' }],
  };
}

describe('persisted data validation', () => {
  it('preserves old records and optional announcement dates and college metadata in storage',async()=>{
    const old=fixture();expect(validateData(old).applications[0].announcementDate).toBeUndefined();
    const data=fixture();data.applications[0].announcementDate='2026-12-15T14:00';
    data.applications[0].date='';data.applications[0].endTime='';
    data.questionSets[0].university='가상대';data.questionSets[0].department='가상학과';
    await saveData(data,false);const loaded=await loadData(false);
    expect(loaded.applications[0].announcementDate).toBe('2026-12-15T14:00');
    expect(loaded.questionSets[0].department).toBe('가상학과');
    data.applications[0].announcementDate='2026-02-30T14:00';expect(()=>validateData(data)).toThrow();
  });
  it('persists explicitly labelled local question drafts without original PDF fields',async()=>{
    const data=fixture();data.questionSets[0].mode='local';
    await saveData(data,false);expect((await loadData(false)).questionSets[0].mode).toBe('local');
    Object.assign(data.questionSets[0],{originalPdf:'not-allowed'});
    expect(()=>validateData(data)).toThrow();
  });
  it('preserves source snapshots and rejects broken citations or secret snapshot fields', async () => {
    const data=fixture();
    const ref={id:'pdf-reference',university:'가상대학교',department:'',year:'2026',kind:'요약',source:'가상.pdf · PDF 3쪽',text:'가상 참고 자료'};
    data.questionSets[0].sources=[ref];
    data.questionSets[0].questions[0].sourceIds=[ref.id];
    await saveData(data,false);
    expect((await loadData(false)).questionSets[0].sources).toEqual([ref]);
    const broken=structuredClone(data);broken.questionSets[0].sources=[];
    expect(()=>validateData(broken)).toThrow();
    Object.assign(ref,{apiKey:'not-real'});
    expect(()=>validateData(data)).toThrow();
  });
  it('accepts coherent records, empty workspaces, and generic question sets', () => {
    expect(validateData(fixture())).toEqual(fixture());
    expect(validateData(emptyData())).toEqual(emptyData());
    const data = fixture();
    data.questionSets[0].studentId = '';
    data.questionSets[0].applicationId = '';
    expect(validateData(data)).toEqual(data);
  });

  it('rejects secret or original-file fields instead of silently persisting them', () => {
    expect(() => validateData({ ...fixture(), apiKey: 'synthetic-secret-not-a-real-key' })).toThrow();
    const studentExtra = fixture();
    Object.assign(studentExtra.students[0], { originalPdf: 'synthetic-pdf-bytes' });
    expect(() => validateData(studentExtra)).toThrow();
    const nestedExtra = fixture();
    Object.assign(nestedExtra.questionSets[0].questions[0], { apiKey: 'synthetic-secret' });
    expect(() => validateData(nestedExtra)).toThrow();
  });

  it('rejects duplicate record ids and dangling student links', () => {
    const duplicate = fixture(); duplicate.students.push({ ...duplicate.students[0] });
    expect(() => validateData(duplicate)).toThrow();
    const dangling = fixture(); dangling.applications[0].studentId = 'missing';
    expect(() => validateData(dangling)).toThrow();
  });

  it('rejects cross-student application and practice links', () => {
    const questionMismatch = fixture(); questionMismatch.questionSets[0].studentId = 's2';
    expect(() => validateData(questionMismatch)).toThrow();
    const practiceMismatch = fixture(); practiceMismatch.practices[0].studentId = 's2';
    expect(() => validateData(practiceMismatch)).toThrow();
    const missingQuestionSet = fixture(); missingQuestionSet.practices[0].questionSetId = 'missing';
    expect(() => validateData(missingQuestionSet)).toThrow();
  });

  it('rejects dates that would break calendar and dashboard rendering', () => {
    const applicationDate = fixture(); applicationDate.applications[0].date = 'not-a-date';
    expect(() => validateData(applicationDate)).toThrow();
    const practiceDate = fixture(); practiceDate.practices[0].date = 'not-a-date';
    expect(() => validateData(practiceDate)).toThrow();
  });

  it('rejects duplicate question ids and answers for unrelated questions', () => {
    const duplicateQuestion = fixture(); duplicateQuestion.questionSets[0].questions.push({ ...duplicateQuestion.questionSets[0].questions[0] });
    expect(() => validateData(duplicateQuestion)).toThrow();
    const unknownAnswer = fixture(); unknownAnswer.practices[0].answers.otherStudentQuestion = '잘못된 연결';
    expect(() => validateData(unknownAnswer)).toThrow();
    const unknownFeedback = fixture(); unknownFeedback.practices[0].feedback.otherStudentQuestion = '잘못된 연결';
    expect(() => validateData(unknownFeedback)).toThrow();
  });
});

describe('IndexedDB workspaces', () => {
  beforeEach(async () => { await clearData(false); await clearData(true); });

  it('persists personal and demo data separately and loads a detached copy', async () => {
    const personal = fixture(); const demo = fixture(); demo.students[0].name = '체험용 가상학생';
    await saveData(personal, false); await saveData(demo, true);
    expect((await loadData(false)).students[0].name).toBe('가상학생');
    expect((await loadData(true)).students[0].name).toBe('체험용 가상학생');
    const loaded = await loadData(false); loaded.students[0].name = '저장하지 않은 수정';
    expect((await loadData(false)).students[0].name).toBe('가상학생');
  });

  it('clears only the selected workspace and does not recreate its old contents', async () => {
    await saveData(fixture(), false); await saveData(fixture(), true);
    await clearData(true);
    expect(await loadData(true)).toEqual(emptyData());
    expect(await loadData(false)).toEqual(fixture());
    await clearData(false);
    expect(await loadData(false)).toEqual(emptyData());
  });

  it('rejects malformed replacements without overwriting existing records', async () => {
    await saveData(fixture(), false);
    const malicious = Object.assign(fixture(), { apiKey: 'synthetic-secret' });
    await expect(saveData(malicious, false)).rejects.toThrow();
    expect(await loadData(false)).toEqual(fixture());
  });
});
