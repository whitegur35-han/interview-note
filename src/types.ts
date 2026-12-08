export type InterviewType = '학생부' | '제시문' | '인적성';
export type Stage = '미확인' | '합격' | '불합격';
export interface Student {id:string; name:string; number:string; note:string; record?:{text:string;updatedAt:string}}
export interface Application {id:string; studentId:string; university:string; department:string; admission:string; date:string; announcementDate?:string; endTime:string; location:string; types:InterviewType[]; stage:Stage; finalResult?:Stage; finalAnnouncementDate?:string; note:string}
export interface Reference {id:string; university:string; department:string; year:string; kind:string; source:string; text:string}
export interface Question {id:string; text:string; followUp:string; intent:string; evidence:string; sourceIds:string[]; sampleAnswer:string; rubric:string}
export interface QuestionSet {id:string; studentId:string; applicationId:string; university?:string; department?:string; title:string; type:InterviewType; createdAt:string; mode:'demo'|'ai'|'manual'|'local'|'example'; passage:string; questions:Question[]; sources?:Reference[]}
export interface Practice {id:string; studentId:string; applicationId:string; questionSetId:string; date:string; status:'준비'|'완료'; answers:Record<string,string>; feedback:Record<string,string>; strengths:string; improvements:string; nextTask:string}
export interface AppData {version:1; students:Student[]; applications:Application[]; references:Reference[]; questionSets:QuestionSet[]; practices:Practice[]}
export interface DataProps {data:AppData; onChange:(data:AppData)=>void}
export const emptyData = ():AppData => ({version:1,students:[],applications:[],references:[],questionSets:[],practices:[]});
export const uid = () => crypto.randomUUID();
export const interviewTypes:InterviewType[]=['학생부','인적성'];
