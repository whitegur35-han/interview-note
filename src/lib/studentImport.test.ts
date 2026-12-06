import {describe,expect,it} from 'vitest';
import {canImportStudents,parseStudentsCsv,STUDENT_CSV_TEMPLATE} from './studentImport';
import type {Student} from '../types';
const existing:Student[]=[{id:'existing',number:'30101',name:'가상 가람',note:''}];

describe('local student CSV import',()=>{
 it('provides a BOM template and preserves leading zeros while trimming data',()=>{
  expect(STUDENT_CSV_TEMPLATE.charCodeAt(0)).toBe(0xFEFF);
  const result=parseStudentsCsv(STUDENT_CSV_TEMPLATE+'001, 가상 학생 , 메모 \r\n002,가상 둘,\r\n',[]);
  expect(canImportStudents(result)).toBe(true);
  expect(result.rows.map(({number,name,note})=>({number,name,note}))).toEqual([{number:'001',name:'가상 학생',note:'메모'},{number:'002',name:'가상 둘',note:''}]);
 });
 it('supports escaped quotes, commas and multiline memo with physical source rows',()=>{
  const result=parseStudentsCsv('학번,이름,메모\r\n1,"가상,학생","첫 줄\r\n둘째 ""인용"""\r\n2,다음,\r\n',[]);
  expect(canImportStudents(result)).toBe(true);
  expect(result.rows[0]).toMatchObject({line:2,name:'가상,학생',note:'첫 줄\n둘째 "인용"'});
  expect(result.rows[1].line).toBe(4);
 });
 it('rejects malformed quotes instead of silently importing partial records',()=>{
  for(const body of ['1,"닫히지 않음,메모','1,이"름,메모','1,"이름"x,메모']){
   const result=parseStudentsCsv('학번,이름,메모\n'+body,[]);
   expect(canImportStudents(result)).toBe(false);expect(result.rows).toEqual([]);expect(result.errors.join('')).toContain('행');
  }
 });
 it('requires the template headers and required values',()=>{
  for(const header of ['이름,학번,메모','학번,이름','학번,이름,메모,기타','학번,학번,메모',''])expect(canImportStudents(parseStudentsCsv(header+'\n1,가상,',[]))).toBe(false);
  for(const row of [',가상,','1,,','1,가상','1,가상,메모,추가'])expect(canImportStudents(parseStudentsCsv(STUDENT_CSV_TEMPLATE+row,[]))).toBe(false);
  expect(canImportStudents(parseStudentsCsv(STUDENT_CSV_TEMPLATE,[]))).toBe(false);
 });
 it('marks every duplicate and rejects existing numbers without changing input',()=>{
  const snapshot=structuredClone(existing);
  const result=parseStudentsCsv(STUDENT_CSV_TEMPLATE+'30101,다른 가상,\n2,가상 둘,\n2,가상 셋,',existing);
  expect(canImportStudents(result)).toBe(false);
  expect(result.rows.every(row=>row.errors.length)).toBe(true);
  expect(existing).toEqual(snapshot);
  const before=parseStudentsCsv(STUDENT_CSV_TEMPLATE+'2,가상,',existing);
  expect(canImportStudents(before)).toBe(true);
  const latest=[...existing,{id:'new',number:'2',name:'다른 가상',note:''}];
  expect(canImportStudents(parseStudentsCsv(STUDENT_CSV_TEMPLATE+'2,가상,',latest))).toBe(false);
 });
 it('enforces field sizes and blocks spreadsheet formula cells and invalid text',()=>{
  for(const marker of ['=','+','-','@'])expect(canImportStudents(parseStudentsCsv(STUDENT_CSV_TEMPLATE+`1,가상,  ${marker}SUM(1)`,[]))).toBe(false);
  expect(canImportStudents(parseStudentsCsv(STUDENT_CSV_TEMPLATE+'1,'+'가'.repeat(61)+',',[]))).toBe(false);
  expect(canImportStudents(parseStudentsCsv(STUDENT_CSV_TEMPLATE+'1,가상,'+'가'.repeat(2001),[]))).toBe(false);
  expect(canImportStudents(parseStudentsCsv(STUDENT_CSV_TEMPLATE+'1,가상,\u0000',[]))).toBe(false);
  expect(canImportStudents(parseStudentsCsv(STUDENT_CSV_TEMPLATE+'1,가상,\uFFFD',[]))).toBe(false);
 });
 it('enforces both file size and total student count, including the exact boundary',()=>{
  const thousand=Array.from({length:1000},(_,i)=>`${i},가상 ${i},`).join('\n');
  expect(canImportStudents(parseStudentsCsv(STUDENT_CSV_TEMPLATE+thousand,[]))).toBe(true);
  expect(canImportStudents(parseStudentsCsv(STUDENT_CSV_TEMPLATE+thousand,existing))).toBe(false);
  expect(canImportStudents(parseStudentsCsv(STUDENT_CSV_TEMPLATE+thousand+'\n1001,가상,',[]))).toBe(false);
  expect(canImportStudents(parseStudentsCsv('a'.repeat(1_048_577),[]))).toBe(false);
 });
});
