import { describe, expect, it } from 'vitest';
import { emptyData } from '../types';
import { decryptBackup, encryptBackup } from './backup';

const password = '가상자료-백업비밀번호-12345';
function fixture() {
  const data = emptyData();
  data.students.push({ id: 'synthetic-student', name: '가상학생테스트', number: '1', note: '외부로 보내지 않는 가상 메모',record:{text:'가상 학생부 내용: 교실 전력 사용량 비교',updatedAt:'2026-12-08T10:00:00.000Z'} });
  return data;
}

describe('encrypted workspace backups', () => {
  it('round-trips Korean records without exposing record text or names in the envelope', async () => {
    const encrypted = await encryptBackup(fixture(), password);
    expect(encrypted).not.toContain('가상학생테스트');
    expect(encrypted).not.toContain('외부로 보내지 않는');
    expect(encrypted).not.toContain(password);
    expect(encrypted).not.toContain('교실 전력');
    expect(await decryptBackup(encrypted, password)).toEqual(fixture());
    expect(Object.keys(JSON.parse(encrypted)).sort()).toEqual(['ciphertext', 'format', 'iv', 'salt', 'version']);
  });

  it('uses fresh salt and IV for repeated backups of identical data', async () => {
    const first = JSON.parse(await encryptBackup(fixture(), password));
    const second = JSON.parse(await encryptBackup(fixture(), password));
    expect(first.salt).not.toBe(second.salt);
    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
  });

  it('rejects short passwords and data containing API-key or original-file fields', async () => {
    await expect(encryptBackup(fixture(), 'short')).rejects.toThrow('10자');
    await expect(encryptBackup(Object.assign(fixture(), { apiKey: 'synthetic-secret' }), password)).rejects.toThrow();
    const data = fixture(); Object.assign(data.students[0], { originalPdf: 'synthetic-file' });
    await expect(encryptBackup(data, password)).rejects.toThrow();
  });

  it('rejects wrong passwords without returning partially decrypted records', async () => {
    const encrypted = await encryptBackup(fixture(), password);
    await expect(decryptBackup(encrypted, '다른-비밀번호-12345')).rejects.toThrow('비밀번호가 다르거나');
  });

  it('detects ciphertext tampering through authenticated encryption', async () => {
    const envelope = JSON.parse(await encryptBackup(fixture(), password));
    const ciphertext = atob(envelope.ciphertext);
    envelope.ciphertext = btoa(String.fromCharCode(ciphertext.charCodeAt(0) ^ 1) + ciphertext.slice(1));
    await expect(decryptBackup(JSON.stringify(envelope), password)).rejects.toThrow('유효하지 않은 백업');
  });

  it('rejects malformed, truncated, unsupported, and oversized backup files', async () => {
    await expect(decryptBackup('{broken', password)).rejects.toThrow();
    const envelope = JSON.parse(await encryptBackup(fixture(), password));
    await expect(decryptBackup(JSON.stringify({ ...envelope, version: 999 }), password)).rejects.toThrow();
    await expect(decryptBackup(JSON.stringify({ ...envelope, iv: btoa('short') }), password)).rejects.toThrow();
    await expect(decryptBackup(JSON.stringify({ ...envelope, ciphertext: envelope.ciphertext.slice(0, 20) }), password)).rejects.toThrow();
    await expect(decryptBackup('x'.repeat(30_000_001), password)).rejects.toThrow('너무 큽니다');
  });
});
