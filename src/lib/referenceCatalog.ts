import type {InterviewType, Reference} from '../types';
import textEntries from '../data/catalog-text.json';
import scanEntries from '../data/catalog-scans.json';

export interface CatalogReference extends Reference {
  field:string;
  interviewType:InterviewType;
  fileName:string;
  /** Physical PDF page numbers, starting at one, not printed page labels. */
  pages:number[];
}
export const catalogReferences = [...textEntries,...scanEntries] as CatalogReference[];
// Reviewed question/assessment structures. Admissions overviews and invented workbook
// exercises are deliberately not counted as historical problem evidence.
const passageEvidenceIds=new Set(['text-3-073','text-3-074','text-3-076','text-3-078','text-3-083']);
const aliases:Record<string,string>={KAIST:'한국과학기술원',GIST:'광주과학기술원',UNIST:'울산과학기술원',POSTECH:'포항공과대학교',KENTECH:'한국에너지공과대학교'};
const normalize = (value:string) => (aliases[value.trim().toUpperCase()]||value).replace(/\s/g,'').replace(/대학교$/,'대').replace(/대학$/,'대');

/** Never substitute another university's entry when the requested school is absent. */
export function findCatalogReferences({university,field,type}:{university:string;field:string;type:InterviewType}):CatalogReference[]{
  const query=normalize(university);
  return catalogReferences.filter(ref=>ref.interviewType===type
    && (!field || field==='전체' || ref.field===field || ref.field==='공통')
    && (!query || ref.university==='공통' || normalize(ref.university)===query))
    .sort((a,b)=>Number(b.university!=='공통')-Number(a.university!=='공통') || a.university.localeCompare(b.university,'ko') || a.id.localeCompare(b.id));
}

/** Conservative background selection: prefer no specific source to an unrelated major. */
export function getRecommendedReferences({university,department,type}:{university:string;department:string;type:InterviewType}):CatalogReference[]{
 if(!university.trim()||!department.trim())return [];
 const major=department.replace(/\s/g,'').replace(/(학과|학부|전공)$/,'');
 const field=/교육|사범|경영|경제|사회|문학|어문|독문|국문|철학|심리|정치|행정|법학|언론|영상|예술|디자인/.test(department)?'인문사회':/공학|과학|수학|물리|화학|생명|환경|의학|의예|간호|보건|약학|컴퓨터|소프트웨어|인공지능|데이터|전자|기계|건축|항공|해양|반도체/.test(department)?'자연과학':'공통';
 const subjectGroups=[['간호'],['의학','의예'],['컴퓨터','소프트웨어','인공지능','사이버'],['화학'],['생명','바이오'],['물리'],['지구과학'],['수학'],['건축'],['환경'],['항공'],['반도체'],['경영'],['경제'],['독어','독문'],['특수교육'],['초등교육'],['영화','영상']];
 const candidates=findCatalogReferences({university,field,type}).filter(ref=>{
  if(ref.department.includes('2028'))return false; // future research examples are not a default interview profile
  if(ref.department.includes(major)&&major.length>=2)return true;
  const scopes=ref.department.match(/[가-힣]+(?:학과|학부|전공)/g)||[];
  if(scopes.some(scope=>!['기초교육학부','자율학부','자유전공'].includes(scope)))return false;
  const groups=subjectGroups.filter(group=>group.some(word=>ref.department.includes(word)));
  if(groups.length&&!groups.some(group=>group.some(word=>department.includes(word))))return false;
  if(ref.kind.includes('후기'))return false;
  return true;
 });
 return candidates.sort((a,b)=>{
  const score=(ref:CatalogReference)=>Number(ref.university!=='공통')*100+Number(ref.department.includes(major))*40+Number(ref.field===field)*10;
  return score(b)-score(a);
 }).slice(0,3);
}

export function getPassageReferences({university,department}:{university:string;department:string}):CatalogReference[]{
 if(!university.trim()||!department.trim())return [];
 const matches=getRecommendedReferences({university,department,type:'제시문'});
 // Filter before limiting so practice workbook entries cannot displace evidence.
 const school=normalize(university);
 const eligible=catalogReferences.filter(ref=>passageEvidenceIds.has(ref.id)&&normalize(ref.university)===school);
 return eligible.filter(ref=>ref.field==='공통'||matches.some(candidate=>candidate.field===ref.field||candidate.field==='공통') ||
  (ref.field==='인문사회'&&/교육|사범|경영|경제|사회|문학|어문|독문|국문|역사|사학|철학|심리|정치|행정|법학|언론|영상|예술|디자인/.test(department)) ||
  (ref.field==='자연과학'&&/공학|과학|수학|물리|화학|생명|환경|의학|의예|간호|보건|약학|컴퓨터|소프트웨어|인공지능|데이터|전자|기계|건축|항공|해양|반도체/.test(department))).slice(0,3);
}
