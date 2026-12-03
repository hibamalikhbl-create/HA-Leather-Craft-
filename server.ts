import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';
import { PKR_PER_USD, PRODUCT_MAP } from './src/data/catalog.ts';
import {
  attachVoiceAgentWebSocket,
  runAtelierChat,
  synthesizeHumanSpeech,
  transcribeUserAudio,
} from './src/server/atelierAgent.ts';
import type {
  CartItem,
  Currency,
  CustomLookSelection,
  OrderRecord,
  OrderTrackingEvent,
  PaymentMethod,
  ShippingDetails,
} from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = path.resolve(process.cwd());
const DATA_DIR = path.resolve(ROOT_DIR, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path configuration.');
}

interface PaymentIntentRecord {
  token: string;
  method: PaymentMethod;
  brand?: string;
  last4?: string;
  reference: string;
  status: 'authorized' | 'cod_pending';
  createdAt: number;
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

const paymentIntents = new Map<string, PaymentIntentRecord>();

function buildTrackingEvents(
  status: OrderRecord['status'],
  city: string,
  country: string,
  createdIso: string
): OrderTrackingEvent[] {
  const stageIndex =
    status === 'confirmed'
      ? 0
      : status === 'crafting'
        ? 1
        : status === 'quality_check'
          ? 2
          : status === 'dispatched'
            ? 3
            : 4;

  const createdDate = new Date(createdIso);
  const fmt = (offsetHours: number) => {
    const d = new Date(createdDate.getTime() + offsetHours * 3600 * 1000);
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const stages = [
    {
      stage: 1,
      title: 'Order Confirmed & Full-Grain Hide Selected',
      location: 'Maison HA · Karachi Atelier',
      detail: 'Order verified and matched to inspected full-grain hide lot.',
      timestamp: fmt(0),
    },
    {
      stage: 2,
      title: 'Hand-Cut & Saddle-Stitched',
      location: 'Master Bench · Karachi, Pakistan',
      detail: 'Panels cut, skived, and saddle-stitched with waxed linen thread.',
      timestamp: stageIndex >= 1 ? fmt(14) : 'Scheduled',
    },
    {
      stage: 3,
      title: 'Edge Burnishing & Monogram Inspection',
      location: 'Finishing Studio · Karachi',
      detail: 'Hand-burnished edges, custom engraving check, and gift packaging.',
      timestamp: stageIndex >= 2 ? fmt(36) : 'Pending',
    },
    {
      stage: 4,
      title: `Dispatched to ${city}, ${country}`,
      location: country.toLowerCase() === 'pakistan' ? 'Free Domestic Courier' : 'DHL Express Worldwide',
      detail: 'Hand-wrapped parcel dispatched with tracked courier waybill.',
      timestamp: stageIndex >= 3 ? fmt(48) : 'Pending',
    },
    {
      stage: 5,
      title: 'Delivered',
      location: `${city}, ${country}`,
      detail: 'Signed delivery at destination address.',
      timestamp: stageIndex >= 4 ? fmt(96) : 'Estimated',
    },
  ];

  return stages.map((s, idx) => ({
    ...s,
    completed: idx <= stageIndex,
    current: idx === stageIndex,
  }));
}

function createSeedStore(): StoreData {
  const sampleCreated = new Date(Date.now() - 40 * 3600 * 1000).toISOString();
  const sampleOrder: OrderRecord = {
    orderNumber: 'HAL-2026-1042',
    trackingCode: 'DHL-PK-88419204',
    courier: 'DHL Express Worldwide',
    status: 'quality_check',
    createdAt: sampleCreated,
    estimatedDelivery: '5–9 business days',
    currency: 'USD',
    items: [
      {
        cartKey: 'sample-8581',
        productId: '8581',
        name: 'Croco Tote Bag — Classic Black',
        category: 'Hand Bags',
        image: '/assets/ha/8581.webp',
        option: 'Classic Black',
        finish: 'Obsidian Black',
        stitchTone: 'Tonal Match',
        monogram: 'H.A',
        quantity: 1,
        unitPkr: 12000,
        unitUsd: 43,
        bundleGroupId: 'look-classic-noir',
        bundleGroupTitle: 'The Classic Noir Look',
        discountPercent: 10,
      },
      {
        cartKey: 'sample-blk-red-gift',
        productId: 'blk-red-gift',
        name: 'Signature Black Leather Bifold Wallet — Crimson Stripe',
        category: 'Men Wallets',
        image: '/assets/ha/wallet-black-red-giftbox.webp',
        option: 'Slim Bifold',
        finish: 'Obsidian Black',
        stitchTone: 'Crimson Contrast',
        monogram: 'H.A',
        quantity: 1,
        unitPkr: 2000,
        unitUsd: 7,
        bundleGroupId: 'look-classic-noir',
        bundleGroupTitle: 'The Classic Noir Look',
        discountPercent: 10,
      },
    ],
    subtotalPkr: 14000,
    discountPkr: 1400,
    shippingPkr: 0,
    totalPkr: 12600,
    subtotalUsd: 50,
    discountUsd: 5,
    shippingUsd: 0,
    totalUsd: 45,
    shipping: {
      fullName: 'Zainab Mansoor',
      email: 'zainab@example.com',
      phone: '+92 304 202 4555',
      address: '42 Clifton Block 5',
      city: 'Karachi',
      country: 'Pakistan',
      postalCode: '75600',
    },
    payment: {
      method: 'card',
      brand: 'Visa',
      last4: '4242',
      reference: 'AUTH-HA-918204',
      status: 'authorized',
    },
    events: buildTrackingEvents('quality_check', 'Karachi', 'Pakistan', sampleCreated),
  };

  return {
    orders: {
      [sampleOrder.orderNumber]: sampleOrder,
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

function luhnCheck(digits: string): boolean {
  let sum = 0;
  let doubleDigit = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (doubleDigit) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    doubleDigit = !doubleDigit;
  }
  return sum % 10 === 0;
}

function detectCardBrand(digits: string): string {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^(6011|65)/.test(digits)) return 'Discover';
  return 'Card';
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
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
    const method = req.body?.method as PaymentMethod;
    if (method !== 'card' && method !== 'express' && method !== 'cod') {
      res.status(400).json({ error: 'Unsupported payment method.' });
      return;
    }

    const token = `pay_tok_${crypto.randomBytes(12).toString('hex')}`;
    const reference = `AUTH-HA-${crypto.randomInt(100000, 999999)}`;

    if (method === 'card') {
      const rawCard = sanitizeText(req.body?.cardNumber, 25).replace(/\D/g, '');
      const expiry = sanitizeText(req.body?.expiry, 7);
      const cvc = sanitizeText(req.body?.cvc, 4).replace(/\D/g, '');
      const holderName = sanitizeText(req.body?.cardHolder, 80);

      if (rawCard.length < 13 || rawCard.length > 19 || !luhnCheck(rawCard)) {
        res.status(400).json({ error: 'Please enter a valid card number.' });
        return;
      }
      const expMatch = expiry.match(/^(\d{2})\/(\d{2})$/);
      if (!expMatch) {
        res.status(400).json({ error: 'Enter card expiry as MM/YY.' });
        return;
      }
      const expMonth = Number(expMatch[1]);
      if (expMonth < 1 || expMonth > 12) {
        res.status(400).json({ error: 'Card expiry month is invalid.' });
        return;
      }
      if (cvc.length < 3 || cvc.length > 4) {
        res.status(400).json({ error: 'Enter a valid 3 or 4 digit security code.' });
        return;
      }
      if (holderName.length < 2) {
        res.status(400).json({ error: 'Enter the cardholder name.' });
        return;
      }

      const record: PaymentIntentRecord = {
        token,
        method: 'card',
        brand: detectCardBrand(rawCard),
        last4: rawCard.slice(-4),
        reference,
        status: 'authorized',
        createdAt: Date.now(),
      };
      paymentIntents.set(token, record);
      res.json({
        paymentToken: token,
        brand: record.brand,
        last4: record.last4,
        reference: record.reference,
        status: record.status,
      });
      return;
    }

    const record: PaymentIntentRecord = {
      token,
      method,
      brand: method === 'express' ? 'Express Wallet' : 'Cash on Delivery',
      reference: method === 'express' ? reference : `COD-HA-${crypto.randomInt(100000, 999999)}`,
      status: method === 'express' ? 'authorized' : 'cod_pending',
      createdAt: Date.now(),
    };
    paymentIntents.set(token, record);
    res.json({
      paymentToken: token,
      brand: record.brand,
      reference: record.reference,
      status: record.status,
    });
  });

  app.post('/api/orders', (req, res) => {
    const rawItems = Array.isArray(req.body?.items) ? (req.body.items as Partial<CartItem>[]) : [];
    const currency: Currency = req.body?.currency === 'PKR' ? 'PKR' : 'USD';
    const paymentToken = sanitizeText(req.body?.paymentToken, 80);
    const shippingRaw = (req.body?.shipping || {}) as Partial<ShippingDetails>;

    if (rawItems.length === 0 || rawItems.length > 30) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
    }

    const intent = paymentIntents.get(paymentToken);
    if (!intent) {
      res.status(400).json({ error: 'Payment authorization expired or missing. Please verify payment again.' });
      return;
    }

    const shipping: ShippingDetails = {
      fullName: sanitizeText(shippingRaw.fullName, 80),
      email: sanitizeText(shippingRaw.email, 120),
      phone: sanitizeText(shippingRaw.phone, 40),
      address: sanitizeText(shippingRaw.address, 180),
      city: sanitizeText(shippingRaw.city, 60),
      country: sanitizeText(shippingRaw.country, 60),
      postalCode: sanitizeText(shippingRaw.postalCode, 20),
      deliveryNotes: sanitizeText(shippingRaw.deliveryNotes, 240),
    };

    if (
      shipping.fullName.length < 2 ||
      !shipping.email.includes('@') ||
      shipping.phone.length < 6 ||
      shipping.address.length < 4 ||
      shipping.city.length < 2 ||
      shipping.country.length < 2
    ) {
      res.status(400).json({ error: 'Please complete all required delivery details.' });
      return;
    }

    const verifiedItems: CartItem[] = [];
    let subtotalPkr = 0;
    let discountPkr = 0;

    for (const entry of rawItems) {
      const productId = sanitizeText(entry.productId, 60);
      const product = PRODUCT_MAP[productId];
      if (!product || product.soldOut) {
        res.status(400).json({
          error: product?.soldOut
            ? `${product.name} is currently sold out and cannot be ordered.`
            : 'One or more items in your bag are unavailable.',
        });
        return;
      }
      const qty = Number(entry.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
        res.status(400).json({ error: 'Invalid item quantity.' });
        return;
      }
      const disc = entry.discountPercent === 10 ? 10 : 0;
      const linePkr = product.pkr * qty;
      subtotalPkr += linePkr;
      if (disc > 0) {
        discountPkr += Math.round(linePkr * (disc / 100));
      }

      verifiedItems.push({
        cartKey: sanitizeText(entry.cartKey, 80) || `${product.id}-${crypto.randomBytes(3).toString('hex')}`,
        productId: product.id,
        name: product.name,
        category: product.category,
        image: product.image,
        option: sanitizeText(entry.option, 40) || product.options[0],
        finish: sanitizeText(entry.finish, 40) || undefined,
        stitchTone: sanitizeText(entry.stitchTone, 40) || undefined,
        packaging: sanitizeText(entry.packaging, 60) || undefined,
        monogram: sanitizeText(entry.monogram, 10).toUpperCase() || undefined,
        quantity: qty,
        unitPkr: product.pkr,
        unitUsd: product.usd,
        bundleGroupId: sanitizeText(entry.bundleGroupId, 60) || undefined,
        bundleGroupTitle: sanitizeText(entry.bundleGroupTitle, 80) || undefined,
        discountPercent: disc || undefined,
      });
    }

    const netPkr = Math.max(0, subtotalPkr - discountPkr);
    const isPakistan = shipping.country.toLowerCase() === 'pakistan';
    // Free Shipping in Pakistan, flat $30 Worldwide
    const shippingUsd = isPakistan ? 0 : 30;
    const shippingPkr = shippingUsd * PKR_PER_USD;
    const totalPkr = netPkr + shippingPkr;

    const subtotalUsd = Math.max(1, Math.round(subtotalPkr / PKR_PER_USD));
    const discountUsd = Math.round(discountPkr / PKR_PER_USD);
    const totalUsd = Math.max(1, subtotalUsd - discountUsd + shippingUsd);

    const orderNumber = `HAL-2026-${crypto.randomInt(1100, 9999)}`;
    const trackingCode = isPakistan
      ? `TCS-KHI-${crypto.randomInt(10000000, 99999999)}`
      : `DHL-PK-${crypto.randomInt(10000000, 99999999)}`;
    const courier = isPakistan ? 'Free Domestic Express' : 'DHL Express Worldwide';
    const createdAt = new Date().toISOString();

    const order: OrderRecord = {
      orderNumber,
      trackingCode,
      courier,
      status: 'confirmed',
      createdAt,
      estimatedDelivery: isPakistan ? '2–4 business days' : '5–9 business days',
      currency,
      items: verifiedItems,
      subtotalPkr,
      discountPkr,
      shippingPkr,
      totalPkr,
      subtotalUsd,
      discountUsd,
      shippingUsd,
      totalUsd,
      shipping,
      payment: {
        method: intent.method,
        brand: intent.brand,
        last4: intent.last4,
        reference: intent.reference,
        status: intent.status,
      },
      events: buildTrackingEvents('confirmed', shipping.city, shipping.country, createdAt),
    };

    const store = readStore();
    store.orders[orderNumber] = order;
    writeStore(store);
    paymentIntents.delete(paymentToken);

    res.status(201).json({ order });
  });

  app.get('/api/orders/:orderNumber', (req, res) => {
    const code = sanitizeText(req.params.orderNumber, 24).toUpperCase();
    if (!/^HAL-\d{4}-\d{4}$/.test(code)) {
      res.status(400).json({ error: 'Order number must follow format HAL-2026-XXXX.' });
      return;
    }

    const store = readStore();
    const order = store.orders[code];
    if (!order) {
      res.status(404).json({ error: `No order found matching ${code}.` });
      return;
    }

    res.json({ order });
  });

  app.post('/api/orders/:orderNumber/advance', (req, res) => {
    const code = sanitizeText(req.params.orderNumber, 24).toUpperCase();
    if (!/^HAL-\d{4}-\d{4}$/.test(code)) {
      res.status(400).json({ error: 'Invalid order code.' });
      return;
    }
    const store = readStore();
    const order = store.orders[code];
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const flow: OrderRecord['status'][] = [
      'confirmed',
      'crafting',
      'quality_check',
      'dispatched',
      'delivered',
    ];
    const idx = flow.indexOf(order.status);
    const nextStatus = flow[Math.min(flow.length - 1, idx + 1)];
    order.status = nextStatus;
    order.events = buildTrackingEvents(
      nextStatus,
      order.shipping.city,
      order.shipping.country,
      order.createdAt
    );
    store.orders[code] = order;
    writeStore(store);
    res.json({ order });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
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
