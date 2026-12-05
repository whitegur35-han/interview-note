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
