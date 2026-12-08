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
  const active = applications.filter((item) => item.stage !== '불합격' && !!item.date && Number.isFinite(new Date(item.date).getTime()));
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
import type {AppData,InterviewType} from '../types';
export type CalendarEventKind='면접'|'발표'|'모의면접'|'최종합격';
export interface CalendarEvent {id:string;recordId:string;kind:CalendarEventKind;date:string;studentId:string;university:string;department:string;inactive:boolean;status:string;types:InterviewType[]}
export interface CalendarFilters {studentId?:string;interviewType?:InterviewType|'';showInactive?:boolean;kind?:CalendarEventKind|''}
/** Build dated events without inventing dates for applications awaiting a schedule. */
export function calendarEvents(data:AppData,filters:CalendarFilters={}):CalendarEvent[]{
 const events:CalendarEvent[]=[];
 const applicationsById=new Map(data.applications.map(item=>[item.id,item]));
 const setsById=new Map(data.questionSets.map(item=>[item.id,item]));
 for(const app of data.applications){
  if((!filters.showInactive&&app.stage==='불합격')||(filters.studentId&&app.studentId!==filters.studentId)||(filters.interviewType&&!app.types.includes(filters.interviewType)))continue;
  const common={recordId:app.id,studentId:app.studentId,university:app.university,department:app.department,inactive:app.stage==='불합격',status:`1단계 ${app.stage}`,types:app.types};
  if(app.date)events.push({...common,id:`interview:${app.id}`,kind:'면접',date:app.date});
  if(app.finalAnnouncementDate)events.push({...common,id:`final:${app.id}`,kind:'최종합격',date:app.finalAnnouncementDate,status:`최종 ${app.finalResult||'미확인'}`});
  if(app.announcementDate)events.push({...common,id:`announcement:${app.id}`,kind:'발표',date:app.announcementDate});
 }
 for(const practice of data.practices){
  const app=applicationsById.get(practice.applicationId);const set=setsById.get(practice.questionSetId);
  const types=app?.types||(set?[set.type]:[]);
  if((filters.studentId&&practice.studentId!==filters.studentId)||(filters.interviewType&&!types.includes(filters.interviewType))||!practice.date)continue;
  events.push({id:`practice:${practice.id}`,recordId:practice.id,kind:'모의면접',date:practice.date,studentId:practice.studentId,university:app?.university||set?.university||'공통 연습',department:app?.department||set?.department||'',inactive:false,status:practice.status,types});
 }
 return events.filter(event=>(!filters.kind||event.kind===filters.kind)&&Number.isFinite(new Date(event.date).getTime())).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
