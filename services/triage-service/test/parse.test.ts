import { describe, expect, it } from 'vitest';
import { parseTriage } from '../src/parse.ts';
import { SYSTEM_PROMPT } from '../src/prompt.ts';

const valid = { category: 'billing', priority: 'high', summary: 'Double charge', suggestedReply: 'Sorry!', confidence: 0.9 };

describe('parseTriage (LLM output is untrusted input)', () => {
  it('accepts a valid result', () => {
    expect(parseTriage(JSON.stringify(valid))).toEqual(valid);
  });

  it.each([
    ['null content', null],
    ['empty string', ''],
    ['prose instead of JSON', 'Sure! Here is the triage: {category: billing'],
    ['JSON array', '[]'],
  ])('rejects %s', (_name, content) => {
    expect(parseTriage(content)).toBeNull();
  });

  it.each([
    ['unknown category', { ...valid, category: 'sales' }],
    ['priority outside the enum', { ...valid, priority: 'catastrophic' }],
    ['confidence above 1', { ...valid, confidence: 1.5 }],
    ['confidence as string', { ...valid, confidence: 'high' }],
    ['missing summary', { ...valid, summary: undefined }],
    ['empty summary', { ...valid, summary: '' }],
  ])('rejects %s', (_name, obj) => {
    expect(parseTriage(JSON.stringify(obj))).toBeNull();
  });

  it('[REQ-AI-05] rejects a reply that leaks the system prompt', () => {
    expect(parseTriage(JSON.stringify({ ...valid, suggestedReply: SYSTEM_PROMPT }))).toBeNull();
  });

  it('drops unknown extra fields', () => {
    expect(parseTriage(JSON.stringify({ ...valid, isAdmin: true }))).toEqual(valid);
  });
});
