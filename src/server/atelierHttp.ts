import type { Currency } from '../types.ts';
import { answerWithoutAi } from './atelierFallback.ts';
import { runAtelierChat, transcribeUserAudio, type AtelierAgentDeps } from './atelierAgent.ts';
import { readRuntimeEnv } from './orderNotify.ts';
import { sanitizeText } from './checkoutCore.ts';

const CHAT_BUDGET_MS = 20_000;

const agentDeps: AtelierAgentDeps = {
  getOrder: () => null,
  saveInquiry: (data) => ({ id: `inq-${Date.now().toString(36)}`, name: data.name }),
};

function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { 'cache-control': 'no-store' },
  });
}

function syncGeminiKey(): string | undefined {
  const key = readRuntimeEnv('GEMINI_API_KEY');
  if (key && process.env.GEMINI_API_KEY?.trim() !== key) {
    process.env.GEMINI_API_KEY = key;
  }
  return key;
}

interface IncomingMessage {
  role?: unknown;
  text?: unknown;
  content?: unknown;
}

function parseMessages(body: unknown): { role: 'user' | 'model'; text: string }[] {
  if (!body || typeof body !== 'object') return [];
  const raw = (body as { messages?: unknown }).messages;
  if (!Array.isArray(raw)) return [];
  return raw.slice(-14).flatMap((entry) => {
    const message = entry as IncomingMessage;
    const text = sanitizeText(
      typeof message?.text === 'string' ? message.text : message?.content,
      2000
    );
    if (!text) return [];
    return [{ role: message?.role === 'model' ? ('model' as const) : ('user' as const), text }];
  });
}

function latestUserText(messages: { role: 'user' | 'model'; text: string }[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'user' && messages[i].text.trim()) return messages[i].text.trim();
  }
  return '';
}

function readCurrency(body: unknown): Currency {
  if (body && typeof body === 'object' && (body as { currency?: unknown }).currency === 'PKR') {
    return 'PKR';
  }
  return 'USD';
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        const message = err instanceof Error ? err.message : String(err || '');
        console.warn('[assistant-chat] gemini failed:', message.slice(0, 180));
        resolve(null);
      }
    );
  });
}

/**
 * POST /api/assistant/chat
 * Same JSON shape the concierge sends and reads: { messages, currentRoute, currency, bagSummary }
 * -> { reply, actions }. Missing keys and Gemini failures still return 200 with a catalog answer.
 */
export async function handleAssistantChat(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const messages = parseMessages(body);
  const currency = readCurrency(body);
  const userText = latestUserText(messages);
  const fallback = () => json(answerWithoutAi(userText, currency));

  if (!userText || !syncGeminiKey()) {
    return fallback();
  }

  const currentRoute =
    body && typeof body === 'object'
      ? sanitizeText((body as { currentRoute?: unknown }).currentRoute, 40) || '/'
      : '/';
  const bagSummary =
    body && typeof body === 'object'
      ? sanitizeText((body as { bagSummary?: unknown }).bagSummary, 500)
      : '';

  const result = await withTimeout(
    runAtelierChat({ messages, currentRoute, currency, bagSummary }, agentDeps),
    CHAT_BUDGET_MS
  );

  if (!result?.reply?.trim()) return fallback();
  return json({
    reply: result.reply,
    actions: Array.isArray(result.actions) ? result.actions : [],
  });
}

/** POST /api/assistant/transcribe -> { transcript }. Empty string when audio or the key is missing. */
export async function handleAssistantTranscribe(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  let audioBase64 = '';
  let mimeType = 'audio/webm';
  try {
    const body = (await req.json()) as { audioBase64?: unknown; mimeType?: unknown };
    audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
    mimeType = sanitizeText(body.mimeType, 40) || 'audio/webm';
  } catch {
    return json({ transcript: '' });
  }

  if (!audioBase64.trim() || !syncGeminiKey()) {
    return json({ transcript: '' });
  }

  try {
    const transcript = await transcribeUserAudio(audioBase64, mimeType);
    return json({ transcript });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err || '');
    console.warn('[assistant-transcribe] failed:', message.slice(0, 180));
    return json({ transcript: '' });
  }
}

/**
 * GET /api/voice/config
 * liveVoice is always false: the Gemini live websocket cannot run on Netlify Functions.
 */
export function handleVoiceConfig(req: Request): Response {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405 });
  }
  const geminiConfigured = Boolean(readRuntimeEnv('GEMINI_API_KEY'));
  const elevenLabsConfigured = Boolean(readRuntimeEnv('ELEVENLABS_API_KEY'));
  const elevenLabsAgentConfigured =
    elevenLabsConfigured && Boolean(readRuntimeEnv('ELEVENLABS_AGENT_ID'));
  return json({
    geminiConfigured,
    elevenLabsConfigured,
    elevenLabsAgentConfigured,
    liveVoice: false,
  });
}
