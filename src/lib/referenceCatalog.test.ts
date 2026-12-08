import {describe,expect,it} from 'vitest';
import {catalogReferences,findCatalogReferences,getRecommendedReferences,getPassageReferences} from './referenceCatalog';
import files from '../data/reference-files.json';
import {parseGenerationRequest} from './ai';

describe('PDF reference catalog',()=>{
 it('uses substantive same-school passage evidence rather than workbooks or overviews',()=>{
  expect(getPassageReferences({university:'고려대',department:'경영학과'}).map(r=>r.id)).toEqual(['text-3-073']);
  expect(getPassageReferences({university:'서울대',department:'역사학과'}).map(r=>r.id)).toEqual(['text-3-074']);
  expect(getPassageReferences({university:'KAIST',department:'물리학과'})).toEqual([]);
  expect(getPassageReferences({university:'없는대',department:'경영학과'})).toEqual([]);
  expect(getPassageReferences({university:'KENTECH',department:'에너지공학과'}).map(r=>r.id)).toEqual(['text-3-083']);
 });
 it('automatically picks a few relevant sources without borrowing another major or university',()=>{
  const refs=getRecommendedReferences({university:'가천대',department:'환경공학과',type:'학생부'});
  expect(refs.length).toBeGreaterThan(0);expect(refs.length).toBeLessThanOrEqual(3);
  expect(refs.every(r=>r.university==='가천대학교'||r.university==='공통')).toBe(true);
  expect(refs.every(r=>!r.department.includes('간호'))).toBe(true);
  expect(getRecommendedReferences({university:'',department:'환경공학과',type:'학생부'})).toEqual([]);
  expect(getRecommendedReferences({university:'없는가상대',department:'환경공학과',type:'학생부'}).every(r=>r.university==='공통')).toBe(true);
 });
 it('preserves six filenames and valid physical page citations without duplicate ids',()=>{
  expect(new Set(catalogReferences.map(r=>r.fileName)).size).toBe(6);
  expect(new Set(catalogReferences.map(r=>r.id)).size).toBe(catalogReferences.length);
  for(const ref of catalogReferences){
   expect(ref.text.length).toBeGreaterThan(30);
   expect(ref.text.length).toBeLessThanOrEqual(6000);
   expect(ref.pages.length).toBeGreaterThan(0);
   expect(ref.pages.every(p=>Number.isInteger(p)&&p>0)).toBe(true);
   const file=files.find(f=>f.fileName===ref.fileName);
   expect(file).toBeDefined();
   expect(ref.pages.every(p=>p<=file!.pageCount)).toBe(true);
   expect(ref.source).toContain(ref.fileName);
   expect(ref.source).toContain('PDF');
   expect(['학생부','제시문','인적성']).toContain(ref.interviewType);
   expect(['인문사회','자연과학','공통']).toContain(ref.field);
   if(ref.interviewType==='학생부')expect(()=>parseGenerationRequest({type:'학생부',university:ref.university,department:ref.department||'가상학과',excerpt:'가상 활동에서 에너지 사용량을 측정하고 실험 조건을 비교하여 결과를 발표했습니다.',references:[ref],count:2,confirmedNonPersonal:true})).not.toThrow();
  }
 });
 it('matches university aliases but never substitutes an unrelated university',()=>{
  const exact=catalogReferences.find(r=>r.university!=='공통'&&r.university.endsWith('대학교'))!;
  expect(exact).toBeDefined();
  const found=findCatalogReferences({university:exact.university.replace(/대학교$/,'대'),field:'전체',type:exact.interviewType});
  expect(found).toContain(exact);
  expect(found.every(r=>r.university===exact.university||r.university==='공통')).toBe(true);
  expect(findCatalogReferences({university:'없는가상대학교',field:'전체',type:'제시문'}).every(r=>r.university==='공통')).toBe(true);
 });
 it('keeps type and field boundaries and labels common guidance separately',()=>{
  for(const type of ['학생부','제시문','인적성'] as const){
   const found=findCatalogReferences({university:'',field:'자연과학',type});
   expect(found.every(r=>r.interviewType===type&&['공통','자연과학'].includes(r.field))).toBe(true);
  }
 });
});
