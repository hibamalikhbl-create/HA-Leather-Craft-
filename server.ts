import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';
import { PRODUCT_MAP } from './src/data/catalog.ts';
import {
  attachVoiceAgentWebSocket,
  runAtelierChat,
  synthesizeHumanSpeech,
  transcribeUserAudio,
} from './src/server/atelierAgent.ts';
import { checkoutTokenSecret, createPaymentAuthorization, sampleOrder } from './src/server/checkoutCore.ts';
import { advanceStoredOrder, commitNewOrder, getStoredOrder, type OrderStore } from './src/server/orderHttp.ts';
import { notifyConfigFromEnv } from './src/server/orderNotify.ts';
import type { CustomLookSelection, OrderRecord } from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = path.resolve(process.cwd());
const DATA_DIR = path.resolve(ROOT_DIR, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path configuration.');
}

interface InquiryRecord {
  id: string;
  name: string;
  email: string;
  interest: string;
  message: string;
  createdAt: string;
}

interface StoreData {
  orders: Record<string, OrderRecord>;
  customLooks: CustomLookSelection[];
  inquiries: InquiryRecord[];
}

function createSeedStore(): StoreData {
  const sample = sampleOrder();
  return {
    orders: {
      [sample.orderNumber]: sample,
    },
    customLooks: [],
    inquiries: [],
  };
}

function readStore(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const seed = createSeedStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2), 'utf8');
      return seed;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoreData;
    if (!parsed || typeof parsed !== 'object' || !parsed.orders) {
      return createSeedStore();
    }
    // Ensure seed order matches valid catalog
    const sample = parsed.orders['HAL-2026-1042'];
    if (sample && sample.items.some((i) => !PRODUCT_MAP[i.productId])) {
      const seed = createSeedStore();
      parsed.orders['HAL-2026-1042'] = seed.orders['HAL-2026-1042'];
    }
    return {
      orders: parsed.orders,
      customLooks: Array.isArray(parsed.customLooks) ? parsed.customLooks : [],
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
    };
  } catch {
    return createSeedStore();
  }
}

function writeStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tempPath = path.resolve(DATA_DIR, `store.${crypto.randomBytes(6).toString('hex')}.tmp`);
  if (!tempPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp store path');
  }
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function fileOrderStore(): OrderStore {
  return {
    async get(orderNumber) {
      return readStore().orders[orderNumber] ?? null;
    },
    async save(order) {
      const store = readStore();
      store.orders[order.orderNumber] = order;
      writeStore(store);
    },
  };
}

function runtimeOrderDeps() {
  const env = (name: string) => process.env[name];
  return {
    tokenSecret: checkoutTokenSecret(env),
    store: fileOrderStore(),
    notify: notifyConfigFromEnv(env),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  const agentDeps = {
    getOrder: (orderNumber: string) => {
      const store = readStore();
      return store.orders[orderNumber.toUpperCase()] || null;
    },
    saveInquiry: (data: { name: string; email: string; interest: string; message: string }) => {
      const inquiry: InquiryRecord = {
        id: `inq-${crypto.randomBytes(4).toString('hex')}`,
        name: sanitizeText(data.name, 80),
        email: sanitizeText(data.email, 120),
        interest: sanitizeText(data.interest, 120),
        message: sanitizeText(data.message, 800),
        createdAt: new Date().toISOString(),
      };
      const store = readStore();
      store.inquiries.unshift(inquiry);
      store.inquiries = store.inquiries.slice(0, 50);
      writeStore(store);
      return { id: inquiry.id, name: inquiry.name };
    },
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'ha-leather-craft-atelier' });
  });

  app.get('/api/voice/config', (_req, res) => {
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    const elevenApiKey = Boolean(process.env.ELEVENLABS_API_KEY?.trim());
    const elevenAgentId = Boolean(process.env.ELEVENLABS_AGENT_ID?.trim());
    res.json({
      geminiConfigured,
      elevenLabsConfigured: elevenApiKey,
      elevenLabsAgentConfigured: elevenApiKey && elevenAgentId,
    });
  });

  app.get('/api/elevenlabs/session', async (_req, res) => {
    const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
    const agentId = process.env.ELEVENLABS_AGENT_ID?.trim();
    if (!apiKey || !agentId) {
      res.status(400).json({
        configured: false,
        error: 'ElevenLabs agent credentials not set on server; using built-in human voice stylist.',
      });
      return;
    }

    try {
      const url = `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`;
      const upstream = await fetch(url, {
        headers: {
          'xi-api-key': apiKey,
        },
      });
      if (!upstream.ok) {
        const msg = await upstream.text();
        res.status(502).json({ error: msg || 'Failed to get ElevenLabs session URL.' });
        return;
      }
      const data = (await upstream.json()) as { signed_url?: string };
      if (!data.signed_url) {
        res.status(502).json({ error: 'ElevenLabs did not return a signed session URL.' });
        return;
      }
      res.json({ signedUrl: data.signed_url });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach ElevenLabs session API.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/elevenlabs/tts', async (req, res) => {
    const text = sanitizeText(req.body?.text, 500);
    if (!text) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
    const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || '21m00Tcm4TlvDq8ikWAM';

    if (apiKey) {
      try {
        const upstream = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream`,
          {
            method: 'POST',
            headers: {
              'xi-api-key': apiKey,
              'Content-Type': 'application/json',
              Accept: 'audio/mpeg',
            },
            body: JSON.stringify({
              text,
              model_id: 'eleven_flash_v2_5',
              voice_settings: {
                stability: 0.45,
                similarity_boost: 0.78,
                style: 0.35,
                use_speaker_boost: true,
              },
            }),
          }
        );

        if (upstream.ok) {
          const arrayBuf = await upstream.arrayBuffer();
          res.setHeader('Content-Type', 'audio/mpeg');
          res.setHeader('Cache-Control', 'no-store');
          res.send(Buffer.from(arrayBuf));
          return;
        }
      } catch {
        // fall through to Gemini Aoede natural voice synthesis
      }
    }

    try {
      const wavBuffer = await synthesizeHumanSpeech(text);
      if (!wavBuffer) {
        res.status(503).json({ error: 'Speech synthesis is not configured on the server.' });
        return;
      }
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'no-store');
      res.send(wavBuffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to synthesize speech.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/assistant/chat', async (req, res) => {
    try {
      const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
      if (messages.length === 0) {
        res.status(400).json({ error: 'Please enter a message.' });
        return;
      }
      const result = await runAtelierChat(
        {
          messages,
          currentRoute: sanitizeText(req.body?.currentRoute, 40) || '/',
          currency: req.body?.currency === 'PKR' ? 'PKR' : 'USD',
          bagSummary: sanitizeText(req.body?.bagSummary, 500),
        },
        agentDeps
      );
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Atelier AI Concierge.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/assistant/transcribe', express.json({ limit: '4mb' }), async (req, res) => {
    try {
      const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
      const mimeType = sanitizeText(req.body?.mimeType, 40) || 'audio/webm';
      if (!audioBase64) {
        res.status(400).json({ error: 'Audio data is required.' });
        return;
      }
      const transcript = await transcribeUserAudio(audioBase64, mimeType);
      res.json({ transcript });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to transcribe audio.';
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/custom-looks', (_req, res) => {
    const store = readStore();
    const valid = store.customLooks.filter(
      (lk) => PRODUCT_MAP[lk.bagId] && PRODUCT_MAP[lk.walletId] && PRODUCT_MAP[lk.accessoryId]
    );
    res.json({ customLooks: valid.slice(0, 20) });
  });

  app.post('/api/custom-looks', (req, res) => {
    const body = req.body as Partial<CustomLookSelection>;
    const bagId = sanitizeText(body.bagId, 60);
    const walletId = sanitizeText(body.walletId, 60);
    const accessoryId = sanitizeText(body.accessoryId, 60);

    if (!PRODUCT_MAP[bagId] || !PRODUCT_MAP[walletId] || !PRODUCT_MAP[accessoryId]) {
      res.status(400).json({ error: 'Selected pieces must exist in our available catalog.' });
      return;
    }

    const look: CustomLookSelection = {
      id: `look-${crypto.randomBytes(4).toString('hex')}`,
      title: sanitizeText(body.title, 80) || 'Custom Atelier Look',
      baseLookId: sanitizeText(body.baseLookId, 60) || 'look-classic-noir',
      bagId,
      walletId,
      accessoryId,
      leatherFinish: sanitizeText(body.leatherFinish, 40) || 'Signature Hide',
      stitchTone: sanitizeText(body.stitchTone, 40) || 'Tonal Match',
      hardwareFinish: sanitizeText(body.hardwareFinish, 40) || 'Antique Brass',
      packaging: sanitizeText(body.packaging, 60) || 'Complimentary Hand-Wrapped',
      monogram: sanitizeText(body.monogram, 10).toUpperCase(),
      customNotes: sanitizeText(body.customNotes, 220),
      createdAt: new Date().toISOString(),
    };

    const store = readStore();
    store.customLooks.unshift(look);
    store.customLooks = store.customLooks.slice(0, 24);
    writeStore(store);

    res.status(201).json({ customLook: look });
  });

  app.post('/api/inquiries', (req, res) => {
    const name = sanitizeText(req.body?.name, 80);
    const email = sanitizeText(req.body?.email, 120);
    const interest = sanitizeText(req.body?.interest, 120);
    const message = sanitizeText(req.body?.message, 800);

    if (name.length < 2 || !email.includes('@') || message.length < 4) {
      res.status(400).json({ error: 'Please provide your name, email, and message.' });
      return;
    }

    const inquiry: InquiryRecord = {
      id: `inq-${crypto.randomBytes(4).toString('hex')}`,
      name,
      email,
      interest,
      message,
      createdAt: new Date().toISOString(),
    };

    const store = readStore();
    store.inquiries.unshift(inquiry);
    store.inquiries = store.inquiries.slice(0, 50);
    writeStore(store);

    res.status(201).json({ inquiry });
  });

  app.post('/api/payments/create-intent', (req, res) => {
    const issued = createPaymentAuthorization(
      req.body,
      checkoutTokenSecret((name) => process.env[name])
    );
    if (!issued.ok) {
      res.status(issued.status).json({ error: issued.error });
      return;
    }
    res.json({
      paymentToken: issued.payment.token,
      brand: issued.payment.brand,
      last4: issued.payment.last4,
      reference: issued.payment.reference,
      status: issued.payment.status,
    });
  });

  app.post('/api/orders', async (req, res) => {
    try {
      const result = await commitNewOrder({ body: req.body, ...runtimeOrderDeps() });
      if (result.notify) {
        try {
          await result.notify;
        } catch (err) {
          console.error('[order-notify] unexpected failure', err instanceof Error ? err.message : err);
        }
      }
      res.status(result.status).json(result.body);
    } catch (err) {
      console.error('[orders] could not place order', err instanceof Error ? err.message : err);
      res.status(500).json({ error: 'Could not place order.' });
    }
  });

  app.get('/api/orders/:orderNumber', async (req, res) => {
    try {
      const result = await getStoredOrder(req.params.orderNumber, fileOrderStore());
      res.status(result.status).json(result.body);
    } catch (err) {
      console.error('[orders] lookup failed', err instanceof Error ? err.message : err);
      res.status(500).json({ error: 'Unable to reach order tracking service.' });
    }
  });

  app.post('/api/orders/:orderNumber/advance', async (req, res) => {
    try {
      const result = await advanceStoredOrder(req.params.orderNumber, fileOrderStore());
      res.status(result.status).json(result.body);
    } catch (err) {
      console.error('[orders] advance failed', err instanceof Error ? err.message : err);
      res.status(500).json({ error: 'Could not update order.' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    process.env.VITE_ATELIER_API = '1';
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      try {
        const url = req.originalUrl;
        const templatePath = path.resolve(ROOT_DIR, 'index.html');
        let template = fs.readFileSync(templatePath, 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  const httpServer = http.createServer(app);
  attachVoiceAgentWebSocket(httpServer, agentDeps);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`HA Leather Craft Atelier running at http://localhost:${PORT}`);
  });
}

startServer();
