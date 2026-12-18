import OpenAI from 'openai';
import { z } from 'zod';
import { bad, buildServer } from '@helpdesk/common';
import { buildMessages } from './prompt.ts';
import { parseTriage } from './parse.ts';

const Input = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(4000),
  model: z.string().trim().min(1).optional(),
});

export const FALLBACK = {
  category: 'other',
  priority: 'medium',
  summary: 'Automatic triage unavailable',
  suggestedReply: '',
  confidence: 0,
  needsHuman: true,
  source: 'fallback',
} as const;

export function buildApp(client: OpenAI, model = 'gpt-4o-mini') {
  const app = buildServer();

  // Return triage results or a fallback for invalid output and provider failures (REQ-AI-01) (REQ-AI-02) (REQ-AI-03)
  app.post('/triage', async (req, reply) => {
    const p = Input.safeParse(req.body);
    if (!p.success) return bad(reply, p.error.issues);
    try {
      const res = await client.chat.completions.create(
        { model: p.data.model ?? model, messages: buildMessages(p.data), response_format: { type: 'json_object' }, temperature: 0 },
        { timeout: 5000, maxRetries: 0 },
      );
      const r = parseTriage(res.choices[0]?.message?.content);
      // Flag results below the confidence threshold (REQ-AI-04)
      if (r) return { ...r, needsHuman: r.confidence < 0.5, source: 'llm' };
      req.log.warn('LLM output rejected, using fallback');
    } catch (e) {
      req.log.warn({ err: String(e) }, 'LLM call failed, using fallback');
    }
    return FALLBACK; // never fail the caller because the model misbehaved
  });

  return app;
}
