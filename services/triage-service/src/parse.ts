import { z } from 'zod';
import { SYSTEM_PROMPT } from './prompt.ts';

export const TriageResult = z.object({
  category: z.enum(['billing', 'account', 'bug', 'feature', 'other']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  summary: z.string().min(1).max(300),
  suggestedReply: z.string().max(2000),
  confidence: z.number().min(0).max(1),
});
export type TriageResult = z.infer<typeof TriageResult>;

/** Validate untrusted model output and check for prompt leakage (REQ-AI-02) (REQ-AI-05). */
export function parseTriage(content: string | null | undefined): TriageResult | null {
  // Reject invalid model output and detected prompt leakage (REQ-AI-02) (REQ-AI-05).
  if (!content) return null;
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    return null;
  }
  const r = TriageResult.safeParse(json);
  if (!r.success) return null;
  if (r.data.suggestedReply.includes(SYSTEM_PROMPT.slice(0, 40))) return null;
  return r.data;
}
