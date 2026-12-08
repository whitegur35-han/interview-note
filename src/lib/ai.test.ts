import { afterEach, describe, expect, it, vi } from 'vitest';
import { AI_ENDPOINT, AI_MODEL, createGeminiRequestBody, generateQuestions, parseGeneratedContent, parseGenerationRequest, suspectedPersonalData } from './ai';
import type { GenerationRequest } from './ai';

const key = 'test_key_for_mock_requests_only_12345';
const input: GenerationRequest = {type: '학생부', department: '환경공학과', excerpt: '가상 활동에서 에너지 사용량을 측정하고 실험 조건을 비교하여 결과를 발표했습니다.', references: [], count: 1, confirmedNonPersonal: true};
const question = {text: '측정 조건을 어떻게 통제했나요?', followUp: '다른 변수는 무엇이 있나요?', intent: '탐구 타당성', evidence: '입력된 가상 활동', sourceIds: [], sampleAnswer: '사용 시간을 함께 기록합니다.', rubric: '변수 통제의 구체성'};
const envelope = (content: unknown = {passage: '', questions: [question]}, finishReason = 'STOP') => ({candidates: [{finishReason, content: {parts: [{text: JSON.stringify(content)}]}}]});
afterEach(() => {vi.unstubAllGlobals(); vi.useRealTimers();});

describe('generation input boundary', () => {
  it('keeps only reviewed fields and drops student names and unknown fields', () => {
    const parsed = parseGenerationRequest({...input, studentName: '홍길동', apiKey: 'should-not-be-retained', originalPdf: 'bytes'});
    expect(parsed).toEqual(input); expect(JSON.stringify(parsed)).not.toContain('홍길동');
  });
  it('blocks obvious personal identifiers and missing confirmation', () => {
    expect(suspectedPersonalData('연락처 010-1234-5678')).toBe(true);
    expect(suspectedPersonalData('성명: 가상학생')).toBe(true);
    expect(() => parseGenerationRequest({...input, excerpt: '연락처 010-1234-5678'})).toThrow();
    expect(() => parseGenerationRequest({...input, confirmedNonPersonal: false})).toThrow();
  });
  it('accepts only reviewed student activity excerpts with bounded counts',()=>{
 expect(parseGenerationRequest({...input,university:'가상대학교'}).university).toBe('가상대학교');
 for(const type of ['인적성','제시문'])expect(()=>parseGenerationRequest({...input,type})).toThrow();
 expect(()=>parseGenerationRequest({...input,excerpt:''})).toThrow('EXCERPT_REQUIRED');
 expect(parseGenerationRequest({...input,count:10}).count).toBe(10);
 for(const count of [0,11])expect(()=>parseGenerationRequest({...input,count})).toThrow();
 expect(()=>parseGenerationRequest({...input,excerpt:'a'.repeat(80001)})).toThrow();
 });
  it('rejects invented reference IDs and malformed output', () => {
    expect(() => parseGeneratedContent({passage: '', questions: [{...question, sourceIds: ['invented']}]}, [])).toThrow();
    expect(() => parseGeneratedContent({passage: '', questions: []}, [])).toThrow();
    expect(parseGeneratedContent({passage: '', questions: [question]}, []).questions).toHaveLength(1);
  });
  it('requires each grounded question to cite a supplied reference without duplicate IDs', () => {
    expect(() => parseGeneratedContent({passage: '', questions: [question]}, ['pdf-source'])).toThrow('INVALID_OUTPUT');
    expect(() => parseGeneratedContent({passage: '', questions: [{...question, sourceIds: ['pdf-source', 'pdf-source']}]}, ['pdf-source'])).toThrow('INVALID_OUTPUT');
    expect(parseGeneratedContent({passage: '', questions: [{...question, sourceIds: ['pdf-source']}]}, ['pdf-source']).questions[0].sourceIds).toEqual(['pdf-source']);
  });
  it('preserves reviewed PDF provenance while dropping catalog-only metadata', () => {
    const ref = {id: 'pdf-source', university: '가상대학교', department: '인문사회', year: '2027', kind: '분석 요약', source: '가상 면접 자료.pdf · PDF 12, 13쪽', text: '서로 다른 관점을 비교하고 근거를 들어 평가한다.'};
    const parsed = parseGenerationRequest({...input, references: [{...ref, fileName: '가상 면접 자료.pdf', pages: [12, 13], privatePath: 'never sent'}]});
    expect(parsed.references).toEqual([ref]);
    expect(JSON.stringify(createGeminiRequestBody(parsed))).toContain('PDF 12, 13쪽');
    expect(JSON.stringify(parsed)).not.toContain('privatePath');
    expect(() => parseGenerationRequest({...input, references: [ref, ref]})).toThrow('INVALID_INPUT');
  });
});

describe('Google browser-direct BYOK', () => {
  it('requests and accepts exactly ten main questions, excluding follow-ups from the count', async () => {
    const questions = Array.from({length: 10}, (_, index) => ({...question, text: `주질문 ${index + 1}`, followUp: `꼬리질문 ${index + 1}`}));
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(envelope({passage: '', questions})))); vi.stubGlobal('fetch', fetchMock);
    const result = await generateQuestions(key, {...input, count: 10});
    expect(result.questions).toHaveLength(10);
    expect(result.questions.every(item => item.followUp)).toBe(true);
    const config = JSON.parse(fetchMock.mock.calls[0][1].body).generationConfig;
    expect(config.responseSchema.properties.questions.minItems).toBe(10);
    expect(config.responseSchema.properties.questions.maxItems).toBe(10);
    expect(config.maxOutputTokens).toBe(16384);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it.each([1, 9, 11])('rejects %i main questions for a ten-question request without retrying', async returnedCount => {
    const questions = Array.from({length: returnedCount}, (_, index) => ({...question, text: `주질문 ${index + 1}`}));
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(envelope({passage: '', questions})))); vi.stubGlobal('fetch', fetchMock);
    await expect(generateQuestions(key, {...input, count: 10})).rejects.toThrow('요청한 주질문 10개');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('uses the fixed Google endpoint, a key header, and the exact preview body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(envelope()))); vi.stubGlobal('fetch', fetchMock);
    expect(await generateQuestions(key, input)).toEqual({passage: '', questions: [question]});
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(`https://generativelanguage.googleapis.com/v1beta/models/${AI_MODEL}:generateContent`);
    expect(url).toBe(AI_ENDPOINT); expect(url).not.toContain(key);
    expect(options.headers['x-goog-api-key']).toBe(key);
    expect(JSON.parse(options.body)).toEqual(createGeminiRequestBody(input));
    expect(options.body).not.toContain(key); expect(options.redirect).toBe('error');
    expect(options.credentials).toBe('omit'); expect(options.referrerPolicy).toBe('strict-origin-when-cross-origin');
    expect(options.cache).toBe('no-store');
  });
  it('blocks invalid inputs and keys before fetch', async () => {
    const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock);
    await expect(generateQuestions('', input)).rejects.toThrow('키');
    await expect(generateQuestions('bad key', input)).rejects.toThrow('키만');
    await expect(generateQuestions(key, {...input, excerpt: '성명: 실제학생'})).rejects.toThrow('전송 내용');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('sends selected source text and page provenance and validates the returned source ID', async () => {
    const reference = {id: 'pdf-page-12', university: '가상대학교', department: '인문사회', year: '2027', kind: '분석 요약', source: '가상 자료.pdf · PDF 12쪽', text: '대립하는 관점 비교와 근거 평가를 연습한다.'};
    const generated = {...question, sourceIds: [reference.id]};
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(envelope({passage: '', questions: [generated]})))); vi.stubGlobal('fetch', fetchMock);
    expect((await generateQuestions(key, {...input, references: [reference]})).questions[0].sourceIds).toEqual([reference.id]);
    const actualRequest = JSON.parse(JSON.parse(fetchMock.mock.calls[0][1].body).contents[0].parts[0].text);
    expect(actualRequest.references).toEqual([reference]);
    expect(actualRequest.references[0].source).toContain('PDF 12쪽');
  });
  it.each([400, 401, 403, 404, 429, 503])('handles HTTP %i without retries, fallback, or provider error leaks', async status => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(`private error ${key}`, {status})); vi.stubGlobal('fetch', fetchMock);
    let message = '';
    try {await generateQuestions(key, input);} catch (error) {message = (error as Error).message;}
    expect(message).not.toContain(key); expect(message).not.toContain('private error'); expect(message.length).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('rejects invented sources and truncated model output', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(envelope({passage: '', questions: [{...question, sourceIds: ['fake']}]})))));
    await expect(generateQuestions(key, input)).rejects.toThrow('응답 형식');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(envelope(undefined, 'MAX_TOKENS')))));
    await expect(generateQuestions(key, input)).rejects.toThrow('응답 형식');
  });
  it('rejects retired passage API before any network call',async()=>{const fetchMock=vi.fn();vi.stubGlobal('fetch',fetchMock);await expect(generateQuestions(key,{...input,type:'제시문'})).rejects.toThrow();expect(fetchMock).not.toHaveBeenCalled();});
  it('does not send a request when already cancelled', async () => {
    const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock);
    const controller = new AbortController(); controller.abort();
    await expect(generateQuestions(key, input, controller.signal)).rejects.toThrow('취소');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('cancels an in-flight request and limits one concurrent request per tab', async () => {
    vi.stubGlobal('fetch', vi.fn((_url, options: RequestInit) => new Promise((_resolve, reject) => options.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError'))))));
    const controller = new AbortController();
    const first = generateQuestions(key, input, controller.signal);
    await expect(generateQuestions(key, input)).rejects.toThrow('진행 중');
    const check = expect(first).rejects.toThrow('취소'); controller.abort(); await check;
  });
  it('times out without retrying', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((_url, options: RequestInit) => new Promise((_resolve, reject) => options.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))));
    vi.stubGlobal('fetch', fetchMock);
    const check = expect(generateQuestions(key, input)).rejects.toThrow('시간이 초과');
    await vi.advanceTimersByTimeAsync(60_001); await check;
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('caps response body size and reports browser network failures safely', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('a'.repeat(120_001))));
    await expect(generateQuestions(key, input)).rejects.toThrow('너무 큽니다');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('secret transport details')));
    await expect(generateQuestions(key, input)).rejects.toThrow('Google API에 연결하지 못했습니다');
  });
});

 it('normalizes pasted whitespace and invisible characters without logging or persisting keys',async()=>{const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify(envelope()),{status:200}));vi.stubGlobal('fetch',fetchMock);await generateQuestions(' "'+key.slice(0,10)+'\n\u200B'+key.slice(10)+'" ',input);expect(fetchMock.mock.calls[0][1].headers['x-goog-api-key']).toBe(key);});
