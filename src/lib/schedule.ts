import type { Application } from '../types';

/** An omitted end time reserves 30 minutes for conflict detection. */
export function appointmentBounds(application: Application): [number, number] {
  const start = new Date(application.date).getTime();
  const explicitEnd = application.endTime
    ? new Date(`${application.date.slice(0, 10)}T${application.endTime}`).getTime()
    : start + 30 * 60_000;
  return [start, explicitEnd];
}

export function conflictingApplications(applications: Application[]): Set<string> {
  const result = new Set<string>();
  const active = applications.filter((item) => item.stage !== '불합격');
  for (let index = 0; index < active.length; index++) {
    const first = active[index];
    const [start, end] = appointmentBounds(first);
    for (const second of active.slice(index + 1)) {
      if (first.studentId !== second.studentId) continue;
      const [otherStart, otherEnd] = appointmentBounds(second);
      if (start < otherEnd && otherStart < end) {
        result.add(first.id);
        result.add(second.id);
      }
    }
  }
  return result;
}

export function readableDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '일정 미정';
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(parsed);
}
