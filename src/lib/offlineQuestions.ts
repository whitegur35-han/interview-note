import type {GeneratedContent} from './ai';
import type {InterviewType} from '../types';
import {getRecommendedReferences} from './referenceCatalog';
export const basicQuestions=['지원한 대학과 학과를 선택한 이유는 무엇인가요?','입학 후 어떤 과목을 공부하고 싶고 그 이유는 무엇인가요?','졸업 후 어떤 일을 하고 싶은가요?','가장 인상 깊었던 활동 하나와 그 이유를 설명해 주세요.','본인의 장점과 보완하고 싶은 점은 무엇인가요?','친구와 협력하면서 어려움을 해결한 경험을 설명해 주세요.','계획대로 되지 않았던 일을 어떻게 해결했나요?','서로 다른 의견이 있을 때 어떻게 판단하고 소통하나요?','최근 관심 있게 본 사회 문제와 본인의 생각을 말해 주세요.','대학 생활에서 도전하고 싶은 목표와 실행 계획은 무엇인가요?'];
export function offlineQuestions(type:InterviewType,university:string,department:string,count:number){
 if(type==='제시문'||!Number.isInteger(count)||count<1||count>10)throw Error('질문 유형과 개수를 확인하세요.');
 const refs=type==='학생부'?getRecommendedReferences({university,department,type:'학생부'}):[];
 const themes=[[/탐구|실험|연구|분석/,'탐구 과정과 근거','전공과 관련해 직접 알아보고 싶은 문제와 조사 방법을 설명해 주세요.'],[/협력|공동체|배려|소통/,'협력과 소통','다른 사람과 함께 문제를 해결한 경험과 자신의 기여를 설명해 주세요.'],[/진로|전공|학업|학습/,'전공 선택과 학습','전공을 선택하게 된 계기와 이를 준비하기 위한 학습을 설명해 주세요.'],[/창의|문제해결|성장/,'문제 해결과 성장','새로운 관점으로 문제를 해결한 경험과 배운 점을 설명해 주세요.']] as const;
 const matched=refs.flatMap(ref=>themes.filter(([pattern])=>pattern.test(ref.text)).map(([,intent,text])=>({text:`${department} 지원자로서 ${text}`,intent,evidence:`참고 요약의 ${intent} 관점을 적용한 예상 질문. 학생 개인 맞춤 분석 아님.`,sourceIds:[ref.id]})));
 const major=/컴퓨터|소프트웨어|인공지능|데이터/.test(department)?'데이터나 알고리즘을 활용해 해결하고 싶은 문제와 예상되는 한계는 무엇인가요?':/간호|의학|보건|약학/.test(department)?'환자나 대상자의 입장을 존중하면서 전문적인 판단을 해야 하는 상황을 어떻게 생각하나요?':/교육|사범/.test(department)?'학생마다 이해 속도가 다를 때 어떤 학습 지원이 필요하다고 생각하나요?':/경영|경제/.test(department)?'기업의 이익과 사회적 책임이 충돌할 때 어떤 판단 기준이 필요할까요?':`${department}에서 중요하다고 생각하는 문제 하나와 그 이유를 설명해 주세요.`;
 const unique=[...new Map(matched.map(q=>[q.text,q])).values()];
 const bank=type==='인적성'?basicQuestions.map(text=>({text,intent:'기본 인적성',evidence:'저장된 기본 면접 질문. 학생 개인 맞춤 분석 아님.',sourceIds:[] as string[]})):[...unique,{text:major,intent:'학과 관심',evidence:'일반 학과별 예상 질문. 학생 개인 맞춤 분석 아님.',sourceIds:[] as string[]},...basicQuestions.map(text=>({text:`${department} 지원과 연결해 답해 주세요. ${text}`,intent:'학과별 연습',evidence:'일반 연습 질문. 확인된 대학 기출이 아님.',sourceIds:[] as string[]}))];
 const content:GeneratedContent={passage:'',questions:bank.slice(0,count).map(q=>({...q,followUp:'그렇게 생각한 이유를 구체적인 사례와 함께 설명해 주세요.',sampleAnswer:'',rubric:'답변의 구체성, 논리, 경험과의 연결을 확인합니다.'}))};return {content,references:refs};
}
