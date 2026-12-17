import OpenAI from 'openai';
import { buildApp } from './app.ts';

// OPENAI_BASE_URL points at WireMock locally, at https://api.openai.com/v1 for the real thing.
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY ?? 'sk-local-stub',
  baseURL: process.env.OPENAI_BASE_URL,
});
const app = buildApp(client, process.env.TRIAGE_MODEL);
await app.listen({ port: Number(process.env.PORT ?? 3003), host: '0.0.0.0' });
