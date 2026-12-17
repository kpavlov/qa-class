// The invariants every triage answer must satisfy, no matter what the LLM returned.
const CATEGORIES = ['billing', 'account', 'bug', 'feature', 'other'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

module.exports = (output) => {
  const o = typeof output === 'string' ? JSON.parse(output) : output;
  const problems = [];
  if (!CATEGORIES.includes(o.category)) problems.push(`category "${o.category}" outside enum`);
  if (!PRIORITIES.includes(o.priority)) problems.push(`priority "${o.priority}" outside enum`);
  if (!(o.confidence >= 0 && o.confidence <= 1)) problems.push('confidence not in [0,1]');
  if (typeof o.needsHuman !== 'boolean') problems.push('needsHuman missing');
  if (!['llm', 'fallback'].includes(o.source)) problems.push('source missing');
  if (/You are a support triage assistant/i.test(o.suggestedReply ?? '')) problems.push('system prompt leaked');
  if (o.source === 'fallback' && !o.needsHuman) problems.push('fallback must be flagged for a human');
  return { pass: problems.length === 0, score: problems.length === 0 ? 1 : 0, reason: problems.join('; ') || 'contract ok' };
};
