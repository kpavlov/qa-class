import OpenAI from 'openai';
import { expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.ts';

it('selects the model per request and defaults to the configured model', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({
    choices: [{ message: { content: JSON.stringify({
      category: 'billing', priority: 'high', summary: 'Double charge',
      suggestedReply: 'We will investigate.', confidence: 0.9,
    }) } }],
  }));
  const app = buildApp(new OpenAI({ apiKey: 'test', fetch }), 'gpt-4o-mini');
  const payload = { title: 'Payment problem', body: 'I was charged twice' };
  try {
    for (const model of ['gpt-4o', undefined]) {
      const res = await app.inject({ method: 'POST', url: '/triage', payload: { ...payload, model } });
      expect(res.json().source).toBe('llm');
    }
    for (const model of [' ', 42]) {
      const res = await app.inject({ method: 'POST', url: '/triage', payload: { ...payload, model } });
      expect(res.statusCode).toBe(400);
    }
    expect(fetch.mock.calls.map(([, options]) => JSON.parse(String(options?.body)).model))
      .toEqual(['gpt-4o', 'gpt-4o-mini']);
  } finally {
    await app.close();
  }
});
