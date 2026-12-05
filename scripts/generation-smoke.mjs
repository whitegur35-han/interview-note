// No paid call: intercepts Google's API with a fictional response to verify browser-direct BYOK.
import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const browser = await chromium.launch({headless: true});
try {
  const page = await browser.newPage();
  const url = process.env.APP_URL || 'http://127.0.0.1:5174';
  const key = 'mock_only_key_not_a_real_credential';
  const calls = [];
  await page.route('https://generativelanguage.googleapis.com/v1beta/models/*:generateContent', async route => {
    calls.push({headers: route.request().headers(), body: route.request().postDataJSON()});
    const content = {passage: '', questions: [{text: '측정 기준은 어떻게 정했나요?', followUp: '다른 변수는 무엇인가요?', intent: '탐구 과정 확인', evidence: '가상 활동 발췌문', sourceIds: ['ref-public'], sampleAnswer: '측정 시간과 교실 사용 목적을 함께 기록했습니다.', rubric: '변수 통제를 설명하는지 확인'}]};
    await route.fulfill({status: 200, contentType: 'application/json', headers: {'Access-Control-Allow-Origin': new URL(url).origin}, body: JSON.stringify({candidates: [{finishReason: 'STOP', content: {parts: [{text: JSON.stringify(content)}]}}]})});
  });
  await page.goto(url);
  await page.evaluate(async () => {
    const data = {version: 1, students: [], applications: [], practices: [], questionSets: [], references: [
      {id: 'ref-public', university: '가상대학', department: '환경공학과', year: '2026', kind: '면접 후기', source: '가상 공개 자료', text: '탐구 방법과 변수 통제를 질문하는 가상 예시.'},
      {id: 'ref-unselected', university: '미선택대학', department: '', year: '', kind: '면접 후기', source: '미선택 자료', text: 'UNSELECTED_CONTENT_MUST_NOT_LEAVE'},
    ]};
    await new Promise((resolve, reject) => {
      const opening = indexedDB.open('interview-note', 1);
      opening.onupgradeneeded = () => opening.result.createObjectStore('workspaces');
      opening.onerror = () => reject(opening.error);
      opening.onsuccess = () => {
        const db = opening.result; const transaction = db.transaction('workspaces', 'readwrite');
        transaction.objectStore('workspaces').put(data, 'personal');
        transaction.oncomplete = () => {db.close(); resolve();};
        transaction.onerror = () => {db.close(); reject(transaction.error);};
      };
    });
  });
  await page.reload();
  await page.getByRole('button', {name: '내 작업 공간', exact: true}).click();
  await page.getByLabel('Gemini API 키', {exact: true}).fill(key);
  await expect(page.getByLabel('중계 서버 주소', {exact: true})).toHaveCount(0);
  await page.getByRole('button', {name: '질문 만들기', exact: true}).click();
  await page.getByLabel('학과·전공', {exact: true}).fill('환경공학과');
  await page.getByRole('button', {name: '가상 발췌문 넣기', exact: true}).click();
  await page.getByRole('checkbox', {name: /가상대학/}).check();
  await page.getByRole('button', {name: '전송 내용 미리보기', exact: true}).click();
  expect(calls).toHaveLength(0);
  await expect(page.getByRole('button', {name: '확인한 내용으로 AI 질문 생성', exact: true})).toBeDisabled();
  await page.getByRole('checkbox', {name: /위 내용 전체가/}).check();
  expect(calls).toHaveLength(0);
  await expect(page.getByRole('button', {name: '확인한 내용으로 AI 질문 생성', exact: true})).toBeDisabled();
  await page.getByRole('checkbox', {name: /결제를 활성화하지 않은/}).check();
  await page.getByRole('button', {name: '확인한 내용으로 AI 질문 생성', exact: true}).click();
  await expect(page.getByText('질문지를 저장했습니다. 질문과 근거를 검토하고 수정해 주세요.', {exact: true})).toBeVisible();
  expect(calls).toHaveLength(1);
  expect(calls[0].headers['x-goog-api-key']).toBe(key);
  expect(JSON.parse(calls[0].body.contents[0].parts[0].text).references).toHaveLength(1);
  expect(JSON.stringify(calls[0].body)).not.toContain(key);
  expect(JSON.stringify(calls[0].body)).not.toContain('UNSELECTED_CONTENT');
  const stored = await page.evaluate(async () => {
    const data = await new Promise((resolve, reject) => {
      const opening = indexedDB.open('interview-note', 1);
      opening.onerror = () => reject(opening.error);
      opening.onsuccess = () => {
        const db = opening.result; const transaction = db.transaction('workspaces', 'readonly');
        const request = transaction.objectStore('workspaces').get('personal');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        transaction.oncomplete = () => db.close();
      };
    });
    return {data, localStorage: {...localStorage}, sessionStorage: {...sessionStorage}};
  });
  expect(JSON.stringify(stored)).not.toContain(key);
  expect(stored.data.questionSets).toHaveLength(1);
  await page.reload();
  await page.getByRole('button', {name: '내 작업 공간', exact: true}).click();
  await expect(page.getByLabel('Gemini API 키', {exact: true})).toHaveValue('');
  const result = {mockOnly: true, realApiVerified: false, connection: 'Google browser-direct BYOK', assertions: {noRequestBeforeConsent: true, bothConfirmationsRequired: true, onlySelectedReferences: true, keyHeaderOnly: true, keyNotPersisted: true, keyClearedOnReload: true, generatedResultStored: true, noRelaySetting: true}};
  await mkdir('test-results/generation-smoke', {recursive: true});
  await writeFile('test-results/generation-smoke/result.json', JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
} finally {await browser.close();}
