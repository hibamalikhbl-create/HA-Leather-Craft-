import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { answerWithoutAi, ATELIER_WHATSAPP_URL } from './atelierFallback.ts';
import { handleAssistantChat, handleAssistantTranscribe, handleVoiceConfig } from './atelierHttp.ts';

const WHATSAPP = /https:\/\/wa\.me\/923042024555/;

describe('catalog fallback', () => {
  it('matches a pink clutch to the rose clutch with both prices', () => {
    const { reply, actions } = answerWithoutAi('Do you have a pink clutch?', 'USD');
    assert.equal(actions.length, 0);
    assert.match(reply, /Rang-e-Gulaab Clutch/);
    assert.match(reply, /PKR 3,500/);
    assert.match(reply, /USD 13/);
    assert.match(reply, /Rose Calfskin/);
    assert.match(reply, WHATSAPP);
    assert.equal(reply.includes(ATELIER_WHATSAPP_URL), true);
    assert.doesNotMatch(reply, /GEMINI|API key|not configured|error/i);
  });

  it('explains how to order, shipping, and WhatsApp', () => {
    const { reply } = answerWithoutAi('How do I order?');
    assert.match(reply, /add it to your bag/i);
    assert.match(reply, /check out/i);
    assert.match(reply, /Pakistan/);
    assert.match(reply, /\$30/);
    assert.match(reply, /2-4 business days/);
    assert.match(reply, WHATSAPP);
    assert.doesNotMatch(reply, /Rang-e-Gulaab|GEMINI|error/i);
  });

  it('answers a shipping question without an internal error', () => {
    const { reply } = answerWithoutAi('How much is shipping to the US?');
    assert.match(reply, /free anywhere in Pakistan/i);
    assert.match(reply, /\$30/);
    assert.match(reply, /5-9 business days/);
    assert.match(reply, WHATSAPP);
    assert.doesNotMatch(reply, /GEMINI|API key|error/i);
  });

  it('still offers WhatsApp when nothing in the catalog matches', () => {
    const { reply } = answerWithoutAi('Do you sell quantum hoverboards?');
    assert.match(reply, WHATSAPP);
    assert.doesNotMatch(reply, /GEMINI|API key|error/i);
  });
});

describe('netlify assistant handlers without GEMINI_API_KEY', () => {
  const previous = process.env.GEMINI_API_KEY;

  before(() => {
    delete process.env.GEMINI_API_KEY;
  });

  after(() => {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  });

  it('POST /api/assistant/chat returns the catalog answer', async () => {
    const res = await handleAssistantChat(
      new Request('https://haleathercraft.com/api/assistant/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', text: 'Do you have a pink clutch?' }],
          currency: 'PKR',
          currentRoute: '/',
        }),
      })
    );
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /application\/json/);
    const body = (await res.json()) as { reply: string; actions: unknown[] };
    assert.match(body.reply, /Rang-e-Gulaab Clutch/);
    assert.match(body.reply, /PKR 3,500/);
    assert.match(body.reply, /USD 13/);
    assert.match(body.reply, WHATSAPP);
    assert.deepEqual(body.actions, []);
  });

  it('POST /api/assistant/chat answers how to order', async () => {
    const res = await handleAssistantChat(
      new Request('https://haleathercraft.com/api/assistant/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          messages: [
            { role: 'model', text: 'Welcome' },
            { role: 'user', text: 'How do I order?' },
          ],
        }),
      })
    );
    assert.equal(res.status, 200);
    const body = (await res.json()) as { reply: string };
    assert.match(body.reply, /add it to your bag/i);
    assert.match(body.reply, WHATSAPP);
    assert.doesNotMatch(body.reply, /GEMINI|error/i);
  });

  it('POST /api/assistant/transcribe returns an empty transcript without a key', async () => {
    const res = await handleAssistantTranscribe(
      new Request('https://haleathercraft.com/api/assistant/transcribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ audioBase64: 'AAAA', mimeType: 'audio/webm' }),
      })
    );
    assert.equal(res.status, 200);
    const body = (await res.json()) as { transcript: string };
    assert.equal(body.transcript, '');
  });

  it('GET /api/voice/config disables live voice', async () => {
    const res = handleVoiceConfig(new Request('https://haleathercraft.com/api/voice/config'));
    assert.equal(res.status, 200);
    const body = (await res.json()) as { liveVoice: boolean; geminiConfigured: boolean };
    assert.equal(body.liveVoice, false);
    assert.equal(body.geminiConfigured, false);
  });
});
