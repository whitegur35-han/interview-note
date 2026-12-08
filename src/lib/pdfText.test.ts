import {describe,it,expect} from 'vitest';
import {restorePdfText,type TextPage} from './pdfText';
const box=(text:string,x:number,y:number)=>({text,x,y,width:text.length*7,height:12});
const page=(boxes:TextPage['boxes']):TextPage=>({width:600,height:800,boxes});
describe('PDF paragraph restoration',()=>{
 it('joins wrapped lines across pages, removes repeated margins and page numbers',()=>{
  const text=restorePdfText([page([box('학교생활기록부',30,20),box('에너지 사용량을',100,700),box('조건별로 비교하고',100,716),box('발급 확인용',30,755),box('- 1 -',280,780)]),page([box('학교생활기록부',30,20),box('차이를 설명했습니다.',100,100),box('진로활동',30,140),box('별도 기록입니다.',100,160),box('발급 확인용',30,755),box('- 2 -',280,780)])]);
  expect(text).toContain('에너지 사용량을 조건별로 비교하고 차이를 설명했습니다.');expect(text).not.toMatch(/발급 확인용|학교생활기록부|- 1 -|- 2 -/);expect(text).toContain('\n진로활동\n');
 });
 it('keeps unique body at lower edge and separate columns',()=>{
  expect(restorePdfText([page([box('과목',20,150),box('짧은 내용',200,150),box('고유한 하단 본문입니다.',200,750)])])).toBe('과목\n짧은 내용\n고유한 하단 본문입니다.');
 });
 it('joins glyph fragments in reading order without extra spacing',()=>{
  expect(restorePdfText([page([{text:'탐',x:10,y:100,width:10,height:12},{text:'구',x:20,y:100,width:10,height:12}])])).toBe('탐구');
 });
});
