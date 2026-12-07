import { describe, expect, it } from 'vitest';
import type { Application } from '../types';
import { conflictingApplications } from './schedule';

const appointment = (id: string, date: string, endTime: string, changes: Partial<Application> = {}): Application => ({
  id, date, endTime, studentId: 'student-1', university: '가상대학교', department: '가상학과', admission: '', location: '', types: ['학생부'], stage: '미확인', note: '', ...changes,
});

describe('interview conflict detection', () => {
  it('flags overlapping intervals only for the same student', () => {
    const result = conflictingApplications([
      appointment('a', '2026-12-07T10:00', '11:00'), appointment('b', '2026-12-07T10:30', '11:30'),
      appointment('other-student', '2026-12-07T10:00', '11:00', { studentId: 'student-2' }),
    ]);
    expect([...result].sort()).toEqual(['a', 'b']);
  });
  it('excludes failed applications and permits touching endpoints', () => {
    expect(conflictingApplications([
      appointment('a', '2026-12-07T10:00', '11:00'), appointment('b', '2026-12-07T11:00', '12:00'),
      appointment('inactive', '2026-12-07T10:00', '12:00', { stage: '불합격' }),
    ]).size).toBe(0);
  });
  it('reserves 30 minutes when an end time is omitted', () => {
    expect([...conflictingApplications([
      appointment('a', '2026-12-07T10:00', ''), appointment('b', '2026-12-07T10:20', ''),
    ])].sort()).toEqual(['a', 'b']);
  });
});

import {calendarEvents} from './schedule';
import {emptyData} from '../types';
describe('combined classroom calendar',()=>{
 it('keeps interview, announcement and practice events distinct and sorted',()=>{
  const data=emptyData();
  data.applications=[appointment('a','2026-12-08T10:00','',{announcementDate:'2026-12-07T14:00'})];
  data.practices=[{id:'p',studentId:'student-1',applicationId:'a',questionSetId:'',date:'2026-12-07T09:00',status:'준비',answers:{},feedback:{},strengths:'',improvements:'',nextTask:''}];
  expect(calendarEvents(data).map(e=>[e.kind,e.recordId,e.date])).toEqual([
   ['모의면접','p','2026-12-07T09:00'],['발표','a','2026-12-07T14:00'],['면접','a','2026-12-08T10:00']]);
  expect(calendarEvents(data,{kind:'발표'})).toHaveLength(1);
 });
 it('supports legacy or undated applications without fabricating dates',()=>{
  const data=emptyData();data.applications=[appointment('a','',''),appointment('b','','',{announcementDate:'2026-12-07T14:00'}),appointment('c','2026-12-08T10:00','')];
  expect(calendarEvents(data).map(e=>e.id)).toEqual(['announcement:b','interview:c']);
  expect(conflictingApplications(data.applications).size).toBe(0);
 });
 it('hides failed application dates by default but preserves practice history, and filters students/types',()=>{
  const data=emptyData();data.applications=[appointment('a','2026-12-08T10:00','',{stage:'불합격',announcementDate:'2026-12-07T14:00'}),appointment('b','2026-12-08T10:00','',{studentId:'student-2',types:['인적성']})];
  data.practices=[{id:'p',studentId:'student-1',applicationId:'a',questionSetId:'',date:'2026-12-07T09:00',status:'완료',answers:{},feedback:{},strengths:'',improvements:'',nextTask:''}];
  expect(calendarEvents(data).map(e=>e.id)).toEqual(['practice:p','interview:b']);
  expect(calendarEvents(data,{showInactive:true,studentId:'student-1'})).toHaveLength(3);
  expect(calendarEvents(data,{interviewType:'인적성'}).map(e=>e.id)).toEqual(['interview:b']);
  expect(calendarEvents(data,{studentId:'missing'})).toHaveLength(0);
 });
});
