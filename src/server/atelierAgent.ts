import crypto from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';
import {
  HARDWARE_FINISHES,
  LEATHER_FINISHES,
  LOOKBOOK_PROJECTS,
  PACKAGING_OPTIONS,
  PRODUCT_MAP,
  PRODUCTS,
  RUNWAY_LOOKS,
  STITCH_TONES,
} from '../data/catalog.ts';
import type { ClientAgentAction, OrderRecord, PageRoute } from '../types.ts';

export interface AtelierAgentDeps {
  getOrder: (orderNumber: string) => OrderRecord | null;
  saveInquiry: (data: { name: string; email: string; interest: string; message: string }) => {
    id: string;
    name: string;
  };
}

let cachedAi: GoogleGenAI | null | undefined;
let cachedBetaAi: GoogleGenAI | null | undefined;

function getGenAI(apiVersion?: 'v1' | 'v1beta'): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (apiVersion === 'v1beta') {
    if (!cachedBetaAi) {
      cachedBetaAi = new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          timeout: 22000,
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    }
    return cachedBetaAi;
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      ...(apiVersion ? { apiVersion } : {}),
      httpOptions: {
        timeout: 22000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

function extractReadableApiError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (!raw) return fallback;

  // Check if SDK wrapped a JSON error payload
  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } };
    if (parsed?.error?.message) {
      if (parsed.error.code === 403 || parsed.error.status === 'PERMISSION_DENIED') {
        return 'Atelier AI key lacks permission or is invalid. Please check GEMINI_API_KEY in Settings > Secrets.';
      }
      if (parsed.error.code === 429 || parsed.error.status === 'RESOURCE_EXHAUSTED') {
        return 'Atelier AI is receiving high traffic right now. Please wait a few seconds and try again.';
      }
      if (parsed.error.code === 503 || parsed.error.status === 'UNAVAILABLE') {
        return 'Atelier AI service is momentarily busy. Please try again in a moment.';
      }
      return parsed.error.message;
    }
  } catch {
    // non-JSON string
  }

  if (/PERMISSION_DENIED|API_KEY_INVALID|403/.test(raw)) {
    return 'Please check your GEMINI_API_KEY in Settings > Secrets.';
  }
  if (/503|UNAVAILABLE|high demand/i.test(raw)) {
    return 'Atelier AI is temporarily busy due to high demand. Please try again in a moment.';
  }
  return raw.length > 220 ? `${raw.slice(0, 220)}...` : raw;
}

function isRetryableModelError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /503|UNAVAILABLE|429|RESOURCE_EXHAUSTED|500|INTERNAL|high demand|timeout|abort|ECONNRESET/i.test(msg);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const CATEGORY_SUMMARY = Object.entries(
  PRODUCTS.reduce<Record<string, { inStock: number; soldOut: number; sampleIds: string[] }>>((acc, p) => {
    const entry = acc[p.category] || { inStock: 0, soldOut: 0, sampleIds: [] };
    if (p.soldOut) {
      entry.soldOut++;
    } else {
      entry.inStock++;
      if (entry.sampleIds.length < 3) {
        entry.sampleIds.push(`${p.id} (PKR ${p.pkr}/$${p.usd})`);
      }
    }
    acc[p.category] = entry;
    return acc;
  }, {})
)
  .map(([cat, info]) => `${cat}: ${info.inStock} in stock (${info.soldOut} sold out) · examples: ${info.sampleIds.join(', ')}`)
  .join('\n');

const RUNWAY_BRIEF = RUNWAY_LOOKS.map(
  (l) => `${l.id} (#${l.numberLabel} "${l.name}"): ${l.subtitle}`
).join('\n');

const LOOKBOOK_BRIEF = LOOKBOOK_PROJECTS.map(
  (lp) => `${lp.id} (${lp.projectCode} "${lp.title}"): items=[${lp.featuredProductIds.join(', ')}]`
).join('\n');

function buildSystemInstruction(contextNote?: string): string {
  return `You are Maison HA Atelier Concierge — the full-service styling advisor and live voice agent for HA Leather Craft (Karachi, Pakistan, est. 2010 by founder Humaira Asif).

BRAND FACTS:
- Materials: 100% full-grain leather, saddle-stitched with waxed linen thread, hand-burnished edges.
- Certifications: ISO 14001, ISO 9001, C-TPAT, ISO 45001. Upcoming exhibition: MERA Brand Pakistan 2027.
- Shipping: Free shipping anywhere inside Pakistan (2-4 business days); flat $30 worldwide express (5-9 business days).
- Gifting & Bundles: Complimentary hand-wrapped gift packaging on every order. Ordering any 3-piece Runway or Custom Look grants 10% bundle savings.
- Direct Contacts: haleathercraft@gmail.com | PK +92 304 202 4555 | US +1 (346) 874 0583 | Instagram: @haleathercraft.

CATALOG OVERVIEW (${PRODUCTS.length} ITEMS — ALWAYS CALL searchCatalog FOR EXACT SKUS, PRICES & STOCK; NEVER INVENT SKUS OR ADD SOLD OUT ITEMS):
${CATEGORY_SUMMARY}

RUNWAY LOOKS:
${RUNWAY_BRIEF}

CLIENT LOOKBOOK COMMISSIONS:
${LOOKBOOK_BRIEF}

YOUR CAPABILITIES (YOU CAN DO EVERYTHING FOR THE CUSTOMER):
- Use tools actively whenever the shopper asks to find pieces (searchCatalog), switch pages (/ for Home, /runway for 3D Runway & Custom Look Studio, /lookbook for Past Client Commissions Lookbook, /shop for Shop, /about for Heritage/Reviews, /track-order for Live Order Tracking, /contact for Studio Contact), inspect or swap a Runway look, build a Custom Leather Look, add IN-STOCK items or ensembles to their shopping bag, open checkout, track an order (e.g., HAL-2026-1042), or submit a bespoke/corporate inquiry.
- Keep spoken and chat replies warm, refined, concise, and practical (2-4 sentences unless listing curated recommendations). Always write clean plain prose without markdown bold asterisks (**) or hashtags.
${contextNote ? `\nCURRENT SESSION CONTEXT:\n${contextNote}` : ''}`;
}

export const ATELIER_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'searchCatalog',
    description:
      `Search the ${PRODUCTS.length} HA Leather Craft products by keyword, category, customSlot, or max PKR budget.`,
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description:
            'Search keywords like jacket, racer, shearling, suede, briefcase, pilot, backpack, rucksack, sling, handbag, tote, croco, clutch, wallet, card, coin pouch, apron, cognac, black, cerulean, belt.',
        },
        category: {
          type: Type.STRING,
          description:
            'Optional exact category: Pouches, Clutches, Jackets & Coats, Backpacks, Laptop Bags, Sling Bags, Travel Bags, Hand Bags, Finery Bags, Men Wallets, Card Cases, Belts, Accessories, Aprons, Eid Special, Gift Sets.',
        },
        maxPkr: {
          type: Type.NUMBER,
          description: 'Optional maximum budget in PKR.',
        },
      },
    },
  },
  {
    name: 'navigateToPage',
    description: 'Navigate the customer browser directly to a specific page on HA Leather Craft.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        route: {
          type: Type.STRING,
          description:
            `Target route path: "/" (Home), "/runway" (3D Runway & Custom Look Studio), "/lookbook" (Client Lookbook), "/shop" (All ${PRODUCTS.length} Pieces), "/about" (Heritage & Certifications), "/track-order" (Order Tracking), "/contact" (Contact Studio).`,
        },
      },
      required: ['route'],
    },
  },
  {
    name: 'addProductToBag',
    description: 'Add a specific IN-STOCK product to the customer shopping bag.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        productId: {
          type: Type.STRING,
          description: `Exact IN-STOCK product ID from the ${PRODUCTS.length}-item catalog (e.g. 8747, 8581, cerulean-crescent-bag, noir-goldclasp-handbag, jkt-cognac-racer, duo-card).`,
        },
        option: {
          type: Type.STRING,
          description: 'Optional edition/format variant from that product.',
        },
        finish: {
          type: Type.STRING,
          description: 'Optional leather finish tone.',
        },
        monogram: {
          type: Type.STRING,
          description: 'Optional monogram initials (up to 6 characters).',
        },
        quantity: {
          type: Type.INTEGER,
          description: 'Quantity to add (1-10, defaults to 1).',
        },
      },
      required: ['productId'],
    },
  },
  {
    name: 'createCustomLook',
    description:
      'Build a 3-piece Custom Leather Look ensemble (1 in-stock bag, 1 in-stock wallet/clutch, 1 in-stock card case/gift) with hide tone, stitch tone, hardware, packaging, and monogram. Loads into the Studio on /runway and optionally adds straight to bag with 10% off.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        bagId: {
          type: Type.STRING,
          description:
            'In-stock Product ID with slot=bag or Clutches (e.g. 8747, 8581, 8590, 8586, 8262, cerulean-crescent-bag, noir-goldclasp-handbag, espresso-pebble-crossbody, cognac-ha-satchel).',
        },
        walletId: {
          type: Type.STRING,
          description:
            'In-stock Product ID with slot=wallet (e.g. blk-red-gift, blkwallet, brn-classic-bifold, 8847, maroonclassic, 8304, chestnut-ha-oval-wallet).',
        },
        accessoryId: {
          type: Type.STRING,
          description: 'In-stock Product ID with slot=accessory (e.g. duo-card, 8313, ziplet, 8287, maroonslot, ivory-silver-dress-belt).',
        },
        title: {
          type: Type.STRING,
          description: 'Custom look title.',
        },
        leatherFinish: {
          type: Type.STRING,
          description: `Hide tone: ${LEATHER_FINISHES.map((f) => f.name).join(', ')}.`,
        },
        stitchTone: {
          type: Type.STRING,
          description: `Thread tone: ${STITCH_TONES.join(', ')}.`,
        },
        hardwareFinish: {
          type: Type.STRING,
          description: `Hardware: ${HARDWARE_FINISHES.join(', ')}.`,
        },
        packaging: {
          type: Type.STRING,
          description: `Packaging: ${PACKAGING_OPTIONS.join(', ')}.`,
        },
        monogram: {
          type: Type.STRING,
          description: 'Monogram initials (up to 10 characters).',
        },
        addToBagNow: {
          type: Type.BOOLEAN,
          description: 'If true, immediately adds the 10% off 3-piece custom look to the shopping bag.',
        },
        openCheckoutNow: {
          type: Type.BOOLEAN,
          description: 'If true (with addToBagNow), also opens checkout immediately.',
        },
      },
      required: ['bagId', 'walletId', 'accessoryId'],
    },
  },
  {
    name: 'selectRunwayLook',
    description: 'Open /runway and focus one of the 6 curated 3D Runway looks.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        lookId: {
          type: Type.STRING,
          description:
            'Look ID: look-classic-noir, look-savile-maroon, look-karachi-heritage, look-pearl-evening, look-espresso-studio, or look-sand-atelier.',
        },
      },
      required: ['lookId'],
    },
  },
  {
    name: 'trackOrderStatus',
    description: 'Look up live workshop & courier tracking status for an order number (e.g., HAL-2026-1042) and open it on the Track Order page.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        orderNumber: {
          type: Type.STRING,
          description: 'Order reference code formatted like HAL-2026-1042.',
        },
      },
      required: ['orderNumber'],
    },
  },
  {
    name: 'openBagOrCheckout',
    description: 'Open the shopper bag drawer or launch secure checkout modal.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        target: {
          type: Type.STRING,
          description: 'Either "bag" or "checkout".',
        },
      },
      required: ['target'],
    },
  },
  {
    name: 'submitStudioInquiry',
    description: 'Submit a bespoke commission, corporate gifting, or customer support inquiry to the Karachi studio.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        email: { type: Type.STRING },
        interest: { type: Type.STRING },
        message: { type: Type.STRING },
      },
      required: ['name', 'email', 'message'],
    },
  },
];

const VALID_ROUTES = new Set<PageRoute>([
  '/',
  '/runway',
  '/lookbook',
  '/shop',
  '/about',
  '/track-order',
  '/contact',
]);

function executeAtelierTool(
  name: string,
  args: Record<string, unknown>,
  deps: AtelierAgentDeps
): { result: Record<string, unknown>; clientActions: ClientAgentAction[] } {
  const clientActions: ClientAgentAction[] = [];

  if (name === 'searchCatalog') {
    const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
    const category = typeof args.category === 'string' ? args.category.trim().toLowerCase() : '';
    const maxPkr = typeof args.maxPkr === 'number' ? args.maxPkr : Infinity;

    const matches = PRODUCTS.filter((p) => {
      const catOk = !category || p.category.toLowerCase() === category;
      const budgetOk = p.pkr <= maxPkr;
      const textOk =
        !query ||
        `${p.name} ${p.seoTitle || ''} ${p.seoCaption || ''} ${p.category} ${p.leatherGrade} ${p.description} ${p.finishes.join(' ')}`
          .toLowerCase()
          .includes(query);
      return catOk && budgetOk && textOk;
    }).slice(0, 8);

    return {
      result: {
        count: matches.length,
        products: matches.map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          soldOut: Boolean(p.soldOut),
          pkr: p.pkr,
          usd: p.usd,
          finishes: p.finishes,
          options: p.options,
          customSlot: p.customSlot,
        })),
      },
      clientActions,
    };
  }

  if (name === 'navigateToPage') {
    const rawRoute = typeof args.route === 'string' ? args.route.trim() : '/';
    const route = VALID_ROUTES.has(rawRoute as PageRoute) ? (rawRoute as PageRoute) : '/';
    clientActions.push({ type: 'navigate', route });
    return { result: { navigatedTo: route }, clientActions };
  }

  if (name === 'addProductToBag') {
    const productId = typeof args.productId === 'string' ? args.productId.trim() : '';
    const prod = PRODUCT_MAP[productId];
    if (!prod) {
      return {
        result: { error: `Product ${productId} not found in catalog.` },
        clientActions,
      };
    }
    if (prod.soldOut) {
      return {
        result: { error: `${prod.name} is currently sold out and unavailable to order.` },
        clientActions,
      };
    }
    const option =
      typeof args.option === 'string' && args.option.trim() ? args.option.trim() : prod.options[0];
    const finish =
      typeof args.finish === 'string' && args.finish.trim() ? args.finish.trim() : prod.finishes[0];
    const monogram =
      typeof args.monogram === 'string' && prod.supportsMonogram
        ? args.monogram.trim().toUpperCase().slice(0, 6)
        : '';
    const rawQty = Number(args.quantity);
    const quantity = Number.isInteger(rawQty) && rawQty >= 1 && rawQty <= 10 ? rawQty : 1;

    clientActions.push({
      type: 'addToBag',
      item: {
        cartKey: `${prod.id}::${option}::${finish}::${monogram}`,
        productId: prod.id,
        name: prod.name,
        category: prod.category,
        image: prod.image,
        option,
        finish,
        monogram: monogram || undefined,
        quantity,
        unitPkr: prod.pkr,
        unitUsd: prod.usd,
      },
      toastMessage: `${prod.name} added to bag`,
    });

    return {
      result: {
        added: true,
        product: prod.name,
        pkr: prod.pkr,
        usd: prod.usd,
        option,
        finish,
        monogram: monogram || null,
        quantity,
      },
      clientActions,
    };
  }

  if (name === 'createCustomLook') {
    const pickInStock = (candidateId: unknown, slot: 'bag' | 'wallet' | 'accessory') => {
      const exact = PRODUCT_MAP[String(candidateId || '')];
      if (exact && !exact.soldOut) return exact;
      return (
        PRODUCTS.find((p) => p.customSlot === slot && !p.soldOut) ||
        PRODUCTS.find((p) => p.customSlot === slot)!
      );
    };

    const bag = pickInStock(args.bagId, 'bag');
    const wallet = pickInStock(args.walletId, 'wallet');
    const accessory = pickInStock(args.accessoryId, 'accessory');

    const title =
      typeof args.title === 'string' && args.title.trim()
        ? args.title.trim().slice(0, 60)
        : 'Atelier Bespoke Ensemble';
    const leatherFinish =
      typeof args.leatherFinish === 'string' && args.leatherFinish.trim()
        ? args.leatherFinish.trim()
        : LEATHER_FINISHES[0].name;
    const stitchTone =
      typeof args.stitchTone === 'string' && args.stitchTone.trim()
        ? args.stitchTone.trim()
        : STITCH_TONES[0];
    const hardwareFinish =
      typeof args.hardwareFinish === 'string' && args.hardwareFinish.trim()
        ? args.hardwareFinish.trim()
        : HARDWARE_FINISHES[0];
    const packaging =
      typeof args.packaging === 'string' && args.packaging.trim()
        ? args.packaging.trim()
        : PACKAGING_OPTIONS[0];
    const monogram =
      typeof args.monogram === 'string' ? args.monogram.trim().toUpperCase().slice(0, 10) : '';

    clientActions.push({
      type: 'navigate',
      route: '/runway',
    });
    clientActions.push({
      type: 'loadCustomLook',
      bagId: bag.id,
      walletId: wallet.id,
      accessoryId: accessory.id,
      title,
      leatherFinish,
      stitchTone,
      hardwareFinish,
      packaging,
      monogram,
    });

    if (args.addToBagNow) {
      const groupId = `custom-${crypto.randomBytes(3).toString('hex')}`;
      const items = [bag, wallet, accessory]
        .filter((prod) => !prod.soldOut)
        .map((prod) => ({
          cartKey: `${prod.id}::${leatherFinish}::${stitchTone}::${monogram}::${groupId}`,
          productId: prod.id,
          name: prod.name,
          category: prod.category,
          image: prod.image,
          option: prod.options[0],
          finish: leatherFinish,
          stitchTone,
          packaging,
          monogram: prod.supportsMonogram && monogram ? monogram : undefined,
          quantity: 1,
          unitPkr: prod.pkr,
          unitUsd: prod.usd,
          bundleGroupId: groupId,
          bundleGroupTitle: title,
          discountPercent: 10,
        }));
      clientActions.push({
        type: 'addCustomLookToBag',
        items,
        lookTitle: title,
        openCheckout: Boolean(args.openCheckoutNow),
      });
    }

    const totalPkr = Math.round((bag.pkr + wallet.pkr + accessory.pkr) * 0.9);
    const totalUsd = Math.round((bag.usd + wallet.usd + accessory.usd) * 0.9);

    return {
      result: {
        configured: true,
        title,
        pieces: [bag.name, wallet.name, accessory.name],
        leatherFinish,
        stitchTone,
        hardwareFinish,
        packaging,
        monogram: monogram || null,
        bundlePricePkr: totalPkr,
        bundlePriceUsd: totalUsd,
        addedToBag: Boolean(args.addToBagNow),
      },
      clientActions,
    };
  }

  if (name === 'selectRunwayLook') {
    const lookId = typeof args.lookId === 'string' ? args.lookId.trim() : RUNWAY_LOOKS[0].id;
    const found = RUNWAY_LOOKS.find((l) => l.id === lookId) || RUNWAY_LOOKS[0];
    clientActions.push({ type: 'navigate', route: '/runway' });
    clientActions.push({ type: 'selectRunwayLook', lookId: found.id });
    return {
      result: { lookId: found.id, name: found.name, subtitle: found.subtitle },
      clientActions,
    };
  }

  if (name === 'trackOrderStatus') {
    const code = typeof args.orderNumber === 'string' ? args.orderNumber.trim().toUpperCase() : '';
    const order = deps.getOrder(code);
    if (!order) {
      return {
        result: { found: false, message: `No order found for ${code}. Sample order is HAL-2026-1042.` },
        clientActions,
      };
    }
    clientActions.push({ type: 'navigate', route: '/track-order' });
    clientActions.push({ type: 'trackOrder', orderNumber: order.orderNumber });
    return {
      result: {
        found: true,
        orderNumber: order.orderNumber,
        status: order.status,
        courier: order.courier,
        trackingCode: order.trackingCode,
        estimatedDelivery: order.estimatedDelivery,
        city: order.shipping.city,
        country: order.shipping.country,
        totalPkr: order.totalPkr,
        totalUsd: order.totalUsd,
      },
      clientActions,
    };
  }

  if (name === 'openBagOrCheckout') {
    const target = args.target === 'checkout' ? 'checkout' : 'bag';
    clientActions.push({ type: target === 'checkout' ? 'openCheckout' : 'openBag' });
    return { result: { opened: target }, clientActions };
  }

  if (name === 'submitStudioInquiry') {
    const inquiryName = typeof args.name === 'string' ? args.name.trim().slice(0, 80) : '';
    const email = typeof args.email === 'string' ? args.email.trim().slice(0, 120) : '';
    const interest = typeof args.interest === 'string' ? args.interest.trim().slice(0, 120) : 'General Inquiry';
    const message = typeof args.message === 'string' ? args.message.trim().slice(0, 800) : '';
    if (inquiryName.length < 2 || !email.includes('@') || message.length < 4) {
      return {
        result: { error: 'Please ask the user for their name, valid email, and inquiry message.' },
        clientActions,
      };
    }
    const saved = deps.saveInquiry({ name: inquiryName, email, interest, message });
    clientActions.push({ type: 'showToast', message: 'Studio inquiry submitted to Karachi team' });
    return { result: { submitted: true, inquiryId: saved.id }, clientActions };
  }

  return { result: { error: `Unknown tool: ${name}` }, clientActions };
}

async function generateWithResilientModel(
  ai: GoogleGenAI,
  contents: Content[],
  systemInstruction: string
) {
  const betaAi = getGenAI('v1beta') || ai;
  const attempts: { client: GoogleGenAI; model: string; delayMs: number }[] = [
    { client: ai, model: 'gemini-4-hydrogen', delayMs: 0 },
    { client: ai, model: 'gemini-3.1-flash-lite', delayMs: 750 },
    { client: betaAi, model: 'gemini-4-hydrogen', delayMs: 1400 },
  ];

  let lastError: unknown = null;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }
    try {
      return await attempt.client.models.generateContent({
        model: attempt.model,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          abortSignal: AbortSignal.timeout(18000),
          tools: [{ functionDeclarations: ATELIER_TOOL_DECLARATIONS }],
        },
      });
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err || '');
      console.warn(`[AtelierChat] ${attempt.model} failed:`, msg.slice(0, 180));
      if (!isRetryableModelError(err)) {
        throw err;
      }
    }
  }
  throw lastError;
}

export async function runAtelierChat(
  params: {
    messages: { role: 'user' | 'model'; text: string }[];
    currentRoute?: string;
    currency?: string;
    bagSummary?: string;
  },
  deps: AtelierAgentDeps
): Promise<{ reply: string; actions: ClientAgentAction[] }> {
  const ai = getGenAI();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured. Add it in Settings > Secrets.');
  }

  const contents: Content[] = params.messages.slice(-14).map((m) => {
    const rawText =
      typeof m.text === 'string'
        ? m.text
        : typeof (m as unknown as { content?: unknown }).content === 'string'
          ? String((m as unknown as { content?: unknown }).content)
          : '';
    return {
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: rawText.slice(0, 2000) }],
    };
  });

  const contextNote = `Route: ${params.currentRoute || '/'} | Currency: ${params.currency || 'USD'} | Bag: ${params.bagSummary || 'empty'}`;
  const systemInstruction = buildSystemInstruction(contextNote);
  const allActions: ClientAgentAction[] = [];

  try {
    for (let round = 0; round < 4; round++) {
      const response = await generateWithResilientModel(ai, contents, systemInstruction);

      const functionCalls = response.functionCalls;
      if (!functionCalls || functionCalls.length === 0) {
        const cleanReply = (response.text || 'How can I assist you with HA Leather Craft today?')
          .replace(/\*\*/g, '')
          .trim();
        return {
          reply: cleanReply,
          actions: allActions,
        };
      }

      const modelContent = response.candidates?.[0]?.content;
      if (modelContent) {
        contents.push(modelContent);
      }

      const responseParts = functionCalls.map((call) => {
        const exec = executeAtelierTool(
          call.name || '',
          (call.args as Record<string, unknown>) || {},
          deps
        );
        allActions.push(...exec.clientActions);
        return {
          functionResponse: {
            id: call.id,
            name: call.name || '',
            response: exec.result,
          },
        };
      });

      contents.push({
        role: 'user',
        parts: responseParts,
      });
    }
  } catch (err) {
    if (allActions.length > 0) {
      return {
        reply: 'I have updated your Maison HA selection on screen. Let me know if you would like to adjust anything else.',
        actions: allActions,
      };
    }
    throw new Error(extractReadableApiError(err, 'Unable to reach Atelier AI Concierge.'));
  }

  return {
    reply: 'I have updated your selection. Would you like me to open your bag or customize further?',
    actions: allActions,
  };
}

export async function transcribeUserAudio(
  audioBase64: string,
  mimeType = 'audio/webm'
): Promise<string> {
  const betaAi = getGenAI('v1beta');
  const defaultAi = getGenAI();
  if (!betaAi || !defaultAi) {
    throw new Error('GEMINI_API_KEY is not configured. Add it in Settings > Secrets.');
  }
  const cleanData = audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanData) return '';

  const contents = {
    parts: [
      {
        inlineData: {
          mimeType,
          data: cleanData,
        },
      },
      { text: 'Transcribe the spoken customer request accurately without commentary.' },
    ],
  };

  const candidates: { client: GoogleGenAI; model: string }[] = [
    { client: betaAi, model: 'gemini-3.5-transcribe' },
    { client: defaultAi, model: 'gemini-4-hydrogen' },
  ];

  let lastErr: unknown = null;
  for (const cand of candidates) {
    try {
      const response = await cand.client.models.generateContent({
        model: cand.model,
        contents,
        config: {
          abortSignal: AbortSignal.timeout(12000),
        },
      });
      return (response.text || '').trim();
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error(extractReadableApiError(lastErr, 'Could not transcribe voice audio.'));
}

export function attachVoiceAgentWebSocket(httpServer: HttpServer, deps: AtelierAgentDeps): void {
  const wss = new WebSocketServer({ server: httpServer, path: '/api/voice-agent' });

  wss.on('connection', async (clientWs, req) => {
    // Live API (gemini-3.8-live) requires v1beta on @google/genai >= 3.x
    const liveAi = getGenAI('v1beta');
    if (!liveAi) {
      clientWs.send(
        JSON.stringify({
          error: 'GEMINI_API_KEY is not configured. Please check your key in Settings > Secrets.',
        })
      );
      clientWs.close();
      return;
    }

    let currentRoute = '/';
    let currency = 'USD';
    try {
      const parsedUrl = new URL(req.url || '/api/voice-agent', 'http://localhost');
      currentRoute = parsedUrl.searchParams.get('route') || '/';
      currency = parsedUrl.searchParams.get('currency') === 'PKR' ? 'PKR' : 'USD';
    } catch {
      // keep defaults
    }

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let closed = false;

    const sendSafe = (payload: Record<string, unknown>) => {
      if (!closed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      session = await liveAi.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Zephyr' },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: ATELIER_TOOL_DECLARATIONS }],
          systemInstruction: buildSystemInstruction(
            `Active page: ${currentRoute} | Currency: ${currency}. You are currently on a live voice call with the customer. Speak naturally, warmly, and conversationally like a caring, knowledgeable boutique stylist in Karachi — use natural contractions ("I'd", "we've", "let's"), a calm relaxed rhythm, and concise spoken sentences without bullet points or robotic lists. You can navigate pages, look up products, customize Runway looks, add IN-STOCK items to the bag, check order status, and open checkout directly while speaking.`
          ),
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              sendSafe({ inputTranscript: content.inputTranscription.text });
            }
            if (content?.outputTranscription?.text) {
              sendSafe({ outputTranscript: content.outputTranscription.text });
            }
            if (content?.interrupted) {
              sendSafe({ interrupted: true });
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendSafe({ audio: part.inlineData.data });
              }
            }
            if (content?.turnComplete) {
              sendSafe({ turnComplete: true });
            }
            if (message.toolCall?.functionCalls && session) {
              const responses = message.toolCall.functionCalls.map((call) => {
                const exec = executeAtelierTool(
                  call.name || '',
                  (call.args as Record<string, unknown>) || {},
                  deps
                );
                for (const action of exec.clientActions) {
                  sendSafe({ action });
                }
                return {
                  id: call.id,
                  name: call.name || '',
                  response: exec.result,
                };
              });
              try {
                session.sendToolResponse({ functionResponses: responses });
              } catch {
                // ignore closed session tool response
              }
            }
          },
          onerror: (err) => {
            sendSafe({ error: extractReadableApiError(err, 'Live voice session interrupted.') });
          },
          onclose: () => {
            if (!closed) {
              sendSafe({ closed: true });
            }
          },
        },
      });

      if (closed) {
        try {
          session.close();
        } catch {
          // ignore
        }
        return;
      }

      sendSafe({ ready: true });
      try {
        session.sendClientContent({
          turns: [
            {
              role: 'user',
              parts: [
                {
                  text: 'Greet the shopper warmly in one brief, natural-sounding sentence as Maison HA Karachi stylist and ask what leather piece or custom look they would like to explore today.',
                },
              ],
            },
          ],
          turnComplete: true,
        });
      } catch {
        // ignore initial greeting errors
      }
    } catch (err) {
      sendSafe({ error: extractReadableApiError(err, 'Unable to connect to live voice stylist.') });
      clientWs.close();
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session || closed) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          audio?: string;
          text?: string;
        };
        if (msg.audio) {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.text) {
          session.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: msg.text }] }],
            turnComplete: true,
          });
        }
      } catch {
        // ignore malformed frames or closed session
      }
    });

    clientWs.on('close', () => {
      closed = true;
      try {
        session?.close();
      } catch {
        // ignore
      }
    });
  });
}

function pcm24kToWavBuffer(pcmBuffer: Buffer): Buffer {
  const numChannels = 1;
  const sampleRate = 24000;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);

  return Buffer.concat([header, pcmBuffer]);
}

export async function synthesizeHumanSpeech(text: string): Promise<Buffer | null> {
  // Generate Speech (gemini-3.8-flash-lite-tts) requires v1beta when using speechConfig/speechMetadata
  const ttsAi = getGenAI('v1beta');
  if (!ttsAi) return null;

  try {
    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: text.slice(0, 500),
              speechMetadata: {
                style: 'Warm, natural, gracious luxury boutique stylist speaking clearly and conversationally',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    const data = inlineData?.data;
    if (!data) return null;
    const buf = Buffer.from(data, 'base64');
    // Unary gemini-3.8-flash-lite-tts returns a complete RIFF WAV file; only wrap if raw PCM
    if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'RIFF') {
      return buf;
    }
    return pcm24kToWavBuffer(buf);
  } catch (err) {
    throw new Error(extractReadableApiError(err, 'Unable to synthesize speech.'));
  }
}
