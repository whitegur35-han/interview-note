import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './index';
import { AI_MODEL, parseGeneratedContent, parseGenerationRequest, safeEndpoint, suspectedPersonalData } from '../src/lib/ai';

const origin = 'https://example.github.io';
const key = 'test_key_for_mock_requests_only_12345';
const input = {type: '학생부', department: '환경공학과', excerpt: '가상 활동으로 교실 에너지 사용량을 비교하고 절전 방안을 토론했다.', references: [], count: 2, confirmedNonPersonal: true};
const question = {text: '측정 조건을 어떻게 통제했나요?', followUp: '다른 변수는 무엇이 있나요?', intent: '탐구 타당성', evidence: '입력된 가상 활동', sourceIds: [], sampleAnswer: '사용 시간을 함께 기록합니다.', rubric: '변수 통제의 구체성'};
const request = (body: unknown = input, extraHeaders: Record<string, string> = {}) => new Request('https://relay.workers.dev/generate', {method: 'POST', headers: {Origin: origin, 'Content-Type': 'application/json', 'X-API-Key': key, ...extraHeaders}, body: JSON.stringify(body)});
afterEach(() => vi.unstubAllGlobals());

describe('generation input boundary', () => {
  it('keeps only reviewed fields and drops local student names and unknown fields', () => {
    const parsed = parseGenerationRequest({...input, studentName: '홍길동', apiKey: 'should-not-be-retained', originalPdf: 'bytes'});
    expect(parsed).toEqual(input);
    expect(JSON.stringify(parsed)).not.toContain('홍길동');
  });
  it('blocks obvious personal identifiers and missing confirmation', () => {
    expect(suspectedPersonalData('연락처 010-1234-5678')).toBe(true);
    expect(suspectedPersonalData('성명: 가상학생')).toBe(true);
    expect(() => parseGenerationRequest({...input, excerpt: '연락처 010-1234-5678'})).toThrow();
    expect(() => parseGenerationRequest({...input, confirmedNonPersonal: false})).toThrow();
  });
  it('requires reference passages and enforces count and size bounds', () => {
    expect(() => parseGenerationRequest({...input, type: '제시문'})).toThrow('REFERENCE_REQUIRED');
    expect(() => parseGenerationRequest({...input, count: 9})).toThrow();
    expect(() => parseGenerationRequest({...input, excerpt: 'a'.repeat(8001)})).toThrow();
  });
  it('rejects invented reference IDs and malformed output', () => {
    expect(() => parseGeneratedContent({passage: '', questions: [{...question, sourceIds: ['invented']}]}, [])).toThrow();
    expect(() => parseGeneratedContent({passage: '', questions: []}, [])).toThrow();
    expect(parseGeneratedContent({passage: '', questions: [question]}, []).questions).toHaveLength(1);
  });
  it('only permits HTTPS relay addresses except explicit localhost development', () => {
    expect(safeEndpoint('https://relay.workers.dev')).toBe('https://relay.workers.dev/generate');
    expect(safeEndpoint('http://127.0.0.1:8787/generate')).toBe('http://127.0.0.1:8787/generate');
    expect(() => safeEndpoint('http://remote.example')).toThrow();
    expect(() => safeEndpoint('https://user:pass@relay.example')).toThrow();
    expect(() => safeEndpoint('https://relay.example?key=bad')).toThrow();
  });
});

describe('free BYOK relay', () => {
  it('rejects an unapproved origin before making an upstream request', async () => {
    const upstream = vi.fn(); vi.stubGlobal('fetch', upstream);
    const result = await worker.fetch(request(input, {Origin: 'https://other.example'}), {ALLOWED_ORIGIN: origin});
    expect(result.status).toBe(403); expect(upstream).not.toHaveBeenCalled();
    expect(result.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(result.headers.get('Cache-Control')).toBe('no-store');
  });
  it('supports preflight only for the approved origin', async () => {
    const result = await worker.fetch(new Request('https://relay.workers.dev/generate', {method: 'OPTIONS', headers: {Origin: origin}}), {ALLOWED_ORIGIN: origin});
    expect(result.status).toBe(204); expect(result.headers.get('Access-Control-Allow-Origin')).toBe(origin);
  });
  it('rejects oversized body and absent key without contacting Gemini', async () => {
    const upstream = vi.fn(); vi.stubGlobal('fetch', upstream);
    expect((await worker.fetch(request({...input, extra: 'a'.repeat(41_000)}), {ALLOWED_ORIGIN: origin})).status).toBe(413);
    expect((await worker.fetch(request(input, {'X-API-Key': ''}), {ALLOWED_ORIGIN: origin})).status).toBe(401);
    expect(upstream).not.toHaveBeenCalled();
  });
  it('uses one fixed provider and model, puts the key only in a header, and validates output', async () => {
    const upstream = vi.fn().mockResolvedValue(new Response(JSON.stringify({candidates: [{finishReason: 'STOP', content: {parts: [{text: JSON.stringify({passage: '', questions: [question]})}]}}]}), {status: 200}));
    vi.stubGlobal('fetch', upstream);
    const result = await worker.fetch(request(), {ALLOWED_ORIGIN: origin});
    expect(result.status).toBe(200); expect(await result.json()).toEqual({passage: '', questions: [question]});
    expect(upstream).toHaveBeenCalledTimes(1);
    const [url, options] = upstream.mock.calls[0];
    expect(url).toBe(`https://generativelanguage.googleapis.com/v1beta/models/${AI_MODEL}:generateContent`);
    expect(url).not.toContain(key); expect(options.headers['x-goog-api-key']).toBe(key);
    expect(options.body).not.toContain(key); expect(options.redirect).toBe('error');
  });
  it('does not retry or leak provider error bodies when quota is exhausted', async () => {
    const upstream = vi.fn().mockResolvedValue(new Response(`private error ${key}`, {status: 429})); vi.stubGlobal('fetch', upstream);
    const result = await worker.fetch(request(), {ALLOWED_ORIGIN: origin});
    expect(result.status).toBe(429); expect(await result.text()).not.toContain(key); expect(upstream).toHaveBeenCalledTimes(1);
  });
  it('rejects invented sources or truncated model outputs', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({candidates: [{finishReason: 'STOP', content: {parts: [{text: JSON.stringify({passage: '', questions: [{...question, sourceIds: ['fake']} ]})}]}}]}))));
    expect((await worker.fetch(request(), {ALLOWED_ORIGIN: origin})).status).toBe(502);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({candidates: [{finishReason: 'MAX_TOKENS'}]}))));
    expect((await worker.fetch(request(), {ALLOWED_ORIGIN: origin})).status).toBe(502);
  });
});
