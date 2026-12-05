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
const normalize = (value:string) => value.replace(/\s/g,'').replace(/대학교$/,'대').replace(/대학$/,'대');

/** Never substitute another university's entry when the requested school is absent. */
export function findCatalogReferences({university,field,type}:{university:string;field:string;type:InterviewType}):CatalogReference[]{
  const query=normalize(university);
  return catalogReferences.filter(ref=>ref.interviewType===type
    && (!field || field==='전체' || ref.field===field || ref.field==='공통')
    && (!query || ref.university==='공통' || normalize(ref.university)===query))
    .sort((a,b)=>Number(b.university!=='공통')-Number(a.university!=='공통') || a.university.localeCompare(b.university,'ko') || a.id.localeCompare(b.id));
}
