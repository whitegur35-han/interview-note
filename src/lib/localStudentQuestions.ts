import type {GeneratedContent} from './ai';

export interface ActivityCandidate {id:string; text:string; selected:boolean}
const activityWords=/탐구|연구|조사|실험|분석|발표|토론|프로젝트|동아리|봉사|제작|설계|독서|읽고|협력|협업|비교|수업|관찰|참여|학습|보고서|문제를/;
const administrativeLine=/출결상황|수업일수|결석일수|지각|조퇴|결과\s*일수|원점수\s*[/／(]|과목평균|석차등급|이수단위|성취도\s*[(（]|학적사항/;
const identifyingLine=/성명|학생명|학번\s*[:：]|주민등록|생년월일|보호자|연락처|전화번호|도로명주소|인적사항|인적·학적|학교생활기록부|학교명|학교코드|담임교사|사진\s*[:：]|성별\s*[:：]|주소\s*[:：]/;

/** Minimise identifying text in the UI and snippets. Only cleaned text is persisted; original PDF bytes are never stored. */
export function sanitizeStudentText(text:string,knownNames:string[]=[]):string{
 let safe=text.split(/\r?\n/).filter(line=>!/^\s*(?:성명|학생명|이름|성별|주소|학번|주민등록번호|생년월일|보호자|연락처|전화번호|도로명주소|학교명|학교코드|담임교사|사진)(?:\s|[:：])/.test(line)&&!/^\s*(?:학교생활기록부|인적사항|인적·학적사항)\s*$/.test(line)).join('\n');
 safe=safe.replace(/\b\d{6}\s*[-–]\s*[1-4]\d{6}\b/g,'[개인번호 제외]').replace(/\b01[016789][\s-]?\d{3,4}[\s-]?\d{4}\b/g,'[연락처 제외]').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[이메일 제외]');
 for(const name of knownNames.map(v=>v.trim()).filter(v=>v.length>=2))safe=safe.split(name).join('[학생]');
 return safe;
}

/** Local text heuristics, never a claim of AI analysis. Only teacher-selected snippets are retained. */
export function extractActivityCandidates(text:string):ActivityCandidate[]{
 const seen=new Set<string>();
 const lines=sanitizeStudentText(text).replace(/\[?PDF\s*\d+\s*(?:쪽|페이지)\]?/gi,'').split(/[\r\n]+|(?<=[.!?])\s+/);
 return lines.map(line=>line.replace(/\s+/g,' ').trim()).filter(line=>{
  if(line.length<25||!activityWords.test(line)||identifyingLine.test(line)||administrativeLine.test(line)||/^\d[\d\s.,%/-]+$/.test(line))return false;
  if(seen.has(line))return false;seen.add(line);return true;
 }).slice(0,40).map((line,index)=>({id:`activity-${index}`,text:line.slice(0,600),selected:true}));
}

export function generateLocalStudentQuestions(activities:string[],count:number,department:string):GeneratedContent{
 if(!Number.isInteger(count)||count<1||count>10)throw Error('본질문 수는 1~10개여야 합니다.');
 const snippets=[...new Set(activities.map(v=>v.replace(/\s+/g,' ').trim()).filter(Boolean))];
 if(!snippets.length||snippets.some(s=>s.length<25||s.length>600||identifyingLine.test(s)))throw Error('25~600자의 활동 내용만 선택해 주세요. 인적 사항이나 표 제목은 제외해 주세요.');
 const intents=['활동 동기','본인의 역할','방법과 선택','근거와 검증','어려움과 대응','관점과 소통','배운 점','한계 인식','전공 연결','후속 탐구'];
 const stems=[
  '이 활동에 관심을 갖고 참여한 이유와 처음 세운 목표를 설명해 주세요.',
  '이 활동에서 본인이 직접 맡아 수행한 부분을 구체적으로 설명해 주세요.',
  '활동을 진행한 순서와 그 방법을 선택한 이유를 설명해 주세요.',
  '활동에서 얻은 결론이나 판단을 뒷받침하는 근거를 설명해 주세요.',
  '이 과정에서 어려웠던 점이 있었다면 어떻게 대응했는지 설명해 주세요.',
  '다른 사람의 의견이나 다른 관점을 검토한 경험이 있다면 설명해 주세요.',
  '이 경험 전후로 달라진 생각이나 새로 이해한 점을 설명해 주세요.',
  '활동 결과를 해석할 때 주의해야 할 한계와 개선할 부분은 무엇인가요?',
  `이 경험과 ${department.trim()||'지원 전공'}에서 배우고 싶은 내용을 어떻게 연결할 수 있나요?`,
  '이 활동을 이어 간다면 새롭게 확인하고 싶은 질문과 실행 계획은 무엇인가요?',
 ];
 const tails=[
  '그 목표가 본인에게 중요했던 이유를 한 가지 사례로 더 설명해 주세요.',
  '본인의 기여와 다른 사람의 도움을 구분해서 말해 주세요.',
  '다른 방법을 택했다면 어떤 차이가 있었을까요?',
  '그 근거의 신뢰성을 어떻게 확인했나요? 확인하지 못했다면 무엇이 필요한가요?',
  '비슷한 상황을 다시 만나면 무엇을 바꾸겠나요?',
  '의견이 달랐던 경우 판단 기준은 무엇이었나요? 해당 경험이 없다면 고려할 기준을 말해 주세요.',
  '그 배움을 이후 행동에 적용한 사례가 있나요?',
  '한계를 줄이려면 어떤 자료나 조건을 추가해야 할까요?',
  '대학 입학 후 그 관심을 확인하기 위해 어떤 학습을 해 보고 싶나요?',
  '계획의 성과를 확인할 기준과 예상되는 어려움은 무엇인가요?',
 ];
 return {passage:'',questions:Array.from({length:count},(_,index)=>{
  const snippet=snippets[index%snippets.length];
  const anchor=snippet.length>180?`${snippet.slice(0,177)}…`:snippet;
  let followUp=tails[index];
  if(index===3&&/실험|측정|관찰/.test(snippet))followUp='측정·관찰 조건과 오차 가능성을 어떻게 확인했나요?';
  if(index===2&&/제작|설계|개발/.test(snippet))followUp='설계나 제작 과정에서 대안을 비교할 때 어떤 기준을 사용했나요?';
  return {text:`학생부에 “${anchor}”라는 기록이 있습니다. ${stems[index]}`,followUp,intent:intents[index],evidence:snippet,sourceIds:[],sampleAnswer:'',rubric:'기록된 활동과 답변이 일치하는지, 본인의 역할과 근거를 구체적으로 설명하는지 확인합니다. 기록에 없는 경험을 답안으로 만들어 주지 않습니다.'};
 })};
}
