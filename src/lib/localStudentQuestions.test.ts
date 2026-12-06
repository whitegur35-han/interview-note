import {describe,it,expect} from 'vitest';
import {extractActivityCandidates,generateLocalStudentQuestions,sanitizeStudentText} from './localStudentQuestions';
const water='과학 동아리에서 하천 수질을 조사하며 측정 시간과 위치에 따른 차이를 비교하고, 실험 오차를 줄이는 방안을 보고서로 정리함.';
const design='교내 에너지 절약 프로젝트에서 교실별 전력 사용량을 분석하고 센서 위치를 설계하여 동료와 개선안을 발표함.';
describe('local student-record questions',()=>{
 it('minimises identifying headers and known student names before display',()=>{
  const safe=sanitizeStudentText(`성명 가상학생\n주소: 가상주소\n생년월일 2008-01-01\n가상학생은 ${water}\n연구 문의 010-1234-5678 test@example.com`,['가상학생']);
  expect(safe).not.toMatch(/가상학생|가상주소|2008|010-1234|test@example/);expect(safe).toContain(water);
 });
 it('extracts reviewable activities without identity headers and duplicates',()=>{
  const items=extractActivityCandidates(`성명: 가상학생\n학교생활기록부\n1 3 4 55\n${water}\n${water}\n${design}`);
  expect(items.map(x=>x.text)).toEqual([water,design]);
 });
 it('excludes attendance and grade tables even when they mention classes or learning',()=>{
  const text=`학년 수업일수 결석일수 지각 조퇴 결과 학습 참여 기록 190 0 0 0\n교과 학습 과목평균 원점수/과목평균 성취도(수강자수) 석차등급\n${water}`;
  expect(extractActivityCandidates(text).map(x=>x.text)).toEqual([water]);
 });
 it('grounds all ten distinct main questions in selected actual snippets, with separate followups',()=>{
  const result=generateLocalStudentQuestions([water,design],10,'환경공학과');
  expect(result.questions).toHaveLength(10);
  expect(new Set(result.questions.map(q=>q.text)).size).toBe(10);
  expect(new Set(result.questions.map(q=>q.intent)).size).toBe(10);
  for(const q of result.questions){expect([water,design]).toContain(q.evidence);expect(q.text).toContain(q.evidence);expect(q.followUp).not.toBe('');expect(q.sampleAnswer).toBe('');expect(q.sourceIds).toEqual([]);}
  expect(result.questions[8].text).toContain('환경공학과');
 });
 it('changes the grounded output when the selected student activity changes',()=>{
  const before=generateLocalStudentQuestions([water],2,'환경공학과');
  const after=generateLocalStudentQuestions([design],2,'환경공학과');
  expect(after).not.toEqual(before);expect(JSON.stringify(after)).not.toContain(water);
 });
 it('rejects empty, short, identity and invalid-count inputs instead of fabricating activities',()=>{
  for(const snippets of [[],['짧은 기록'],['성명: 실제학생이 참여한 탐구 활동의 개인정보를 포함한 내용입니다.']])expect(()=>generateLocalStudentQuestions(snippets,10,'')).toThrow();
  expect(()=>generateLocalStudentQuestions([water],11,'')).toThrow();
 });
});
