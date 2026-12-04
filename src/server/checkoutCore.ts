import crypto from 'node:crypto';
import { PKR_PER_USD, PRODUCT_MAP } from '../data/catalog.ts';
import type {
  CartItem,
  Currency,
  OrderRecord,
  OrderTrackingEvent,
  PaymentMethod,
  ShippingDetails,
} from '../types.ts';

/** Simulated checkout only. Override with ORDER_TOKEN_SECRET in production. */
export const DEV_CHECKOUT_TOKEN_SECRET = 'ha-simulated-checkout-v1';

const TOKEN_TTL_MS = 30 * 60 * 1000;
const SAMPLE_CREATED_AT = '2026-12-02T16:00:00.000Z';

export const SAMPLE_ORDER_NUMBER = 'HAL-2026-1042';

interface PaymentTokenPayload {
  v: 1;
  method: PaymentMethod;
  brand?: string;
  last4?: string;
  reference: string;
  status: 'authorized' | 'cod_pending';
  exp: number;
}

export interface SignedPayment {
  token: string;
  method: PaymentMethod;
  brand?: string;
  last4?: string;
  reference: string;
  status: 'authorized' | 'cod_pending';
}

export type PaymentAuthorizationResult =
  | { ok: true; payment: SignedPayment }
  | { ok: false; status: number; error: string };

export type BuiltOrderResult =
  | { ok: true; order: OrderRecord }
  | { ok: false; status: number; error: string };

export function checkoutTokenSecret(get: (name: string) => string | undefined): string {
  const value = get('ORDER_TOKEN_SECRET')?.trim();
  return value || DEV_CHECKOUT_TOKEN_SECRET;
}

export function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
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

function signPaymentToken(payload: PaymentTokenPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function readPaymentToken(
  token: string,
  secret: string,
  now = Date.now()
): PaymentTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const actualBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (actualBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(actualBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as PaymentTokenPayload;
    if (payload?.v !== 1) return null;
    if (payload.method !== 'card' && payload.method !== 'express' && payload.method !== 'cod') {
      return null;
    }
    if (payload.status !== 'authorized' && payload.status !== 'cod_pending') return null;
    if (typeof payload.reference !== 'string' || payload.reference.length < 4) return null;
    if (typeof payload.exp !== 'number' || payload.exp < now) return null;
    return payload;
  } catch {
    return null;
  }
}

export function createPaymentAuthorization(
  input: unknown,
  secret: string,
  now = Date.now()
): PaymentAuthorizationResult {
  const body = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const method = body.method;
  if (method !== 'card' && method !== 'express' && method !== 'cod') {
    return { ok: false, status: 400, error: 'Unsupported payment method.' };
  }

  if (method === 'card') {
    const rawCard = sanitizeText(body.cardNumber, 25).replace(/\D/g, '');
    const expiry = sanitizeText(body.expiry, 7);
    const cvc = sanitizeText(body.cvc, 4).replace(/\D/g, '');
    const holderName = sanitizeText(body.cardHolder, 80);

    if (rawCard.length < 13 || rawCard.length > 19 || !luhnCheck(rawCard)) {
      return { ok: false, status: 400, error: 'Please enter a valid card number.' };
    }
    const expMatch = expiry.match(/^(\d{2})\/(\d{2})$/);
    if (!expMatch) {
      return { ok: false, status: 400, error: 'Enter card expiry as MM/YY.' };
    }
    const expMonth = Number(expMatch[1]);
    if (expMonth < 1 || expMonth > 12) {
      return { ok: false, status: 400, error: 'Card expiry month is invalid.' };
    }
    if (cvc.length < 3 || cvc.length > 4) {
      return { ok: false, status: 400, error: 'Enter a valid 3 or 4 digit security code.' };
    }
    if (holderName.length < 2) {
      return { ok: false, status: 400, error: 'Enter the cardholder name.' };
    }

    const reference = `AUTH-HA-${crypto.randomInt(100000, 999999)}`;
    const payload: PaymentTokenPayload = {
      v: 1,
      method: 'card',
      brand: detectCardBrand(rawCard),
      last4: rawCard.slice(-4),
      reference,
      status: 'authorized',
      exp: now + TOKEN_TTL_MS,
    };
    return {
      ok: true,
      payment: {
        token: signPaymentToken(payload, secret),
        method: payload.method,
        brand: payload.brand,
        last4: payload.last4,
        reference: payload.reference,
        status: payload.status,
      },
    };
  }

  const reference =
    method === 'express'
      ? `AUTH-HA-${crypto.randomInt(100000, 999999)}`
      : `COD-HA-${crypto.randomInt(100000, 999999)}`;
  const payload: PaymentTokenPayload = {
    v: 1,
    method,
    brand: method === 'express' ? 'Express Wallet' : 'Cash on Delivery',
    reference,
    status: method === 'express' ? 'authorized' : 'cod_pending',
    exp: now + TOKEN_TTL_MS,
  };
  return {
    ok: true,
    payment: {
      token: signPaymentToken(payload, secret),
      method: payload.method,
      brand: payload.brand,
      reference: payload.reference,
      status: payload.status,
    },
  };
}

export function buildTrackingEvents(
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

function orderYear(when: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
  }).format(when);
}

export function nextOrderNumber(when = new Date()): string {
  const n = crypto.randomInt(1100, 9999);
  return `HAL-${orderYear(when)}-${n}`;
}

export function buildOrderFromRequest(
  input: unknown,
  secret: string,
  now = new Date()
): BuiltOrderResult {
  const body = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const rawItems = Array.isArray(body.items) ? body.items : [];
  const currency: Currency = body.currency === 'PKR' ? 'PKR' : 'USD';
  const paymentToken = sanitizeText(body.paymentToken, 800);
  const shippingRaw = (body.shipping && typeof body.shipping === 'object' ? body.shipping : {}) as Record<
    string,
    unknown
  >;

  if (rawItems.length === 0 || rawItems.length > 30) {
    return { ok: false, status: 400, error: 'Your shopping bag is empty.' };
  }

  const intent = readPaymentToken(paymentToken, secret, now.getTime());
  if (!intent) {
    return {
      ok: false,
      status: 400,
      error: 'Payment authorization expired or missing. Please verify payment again.',
    };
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
    return { ok: false, status: 400, error: 'Please complete all required delivery details.' };
  }

  const verifiedItems: CartItem[] = [];
  let subtotalPkr = 0;
  let discountPkr = 0;

  for (const entry of rawItems) {
    const item = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    const productId = sanitizeText(item.productId, 60);
    const product = PRODUCT_MAP[productId];
    if (!product || product.soldOut) {
      return {
        ok: false,
        status: 400,
        error: product?.soldOut
          ? `${product.name} is currently sold out and cannot be ordered.`
          : 'One or more items in your bag are unavailable.',
      };
    }
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      return { ok: false, status: 400, error: 'Invalid item quantity.' };
    }
    const disc = item.discountPercent === 10 ? 10 : 0;
    const linePkr = product.pkr * qty;
    subtotalPkr += linePkr;
    if (disc > 0) {
      discountPkr += Math.round(linePkr * (disc / 100));
    }

    verifiedItems.push({
      cartKey: sanitizeText(item.cartKey, 80) || `${product.id}-${crypto.randomBytes(3).toString('hex')}`,
      productId: product.id,
      name: product.name,
      category: product.category,
      image: product.image,
      option: sanitizeText(item.option, 40) || product.options[0],
      finish: sanitizeText(item.finish, 40) || undefined,
      stitchTone: sanitizeText(item.stitchTone, 40) || undefined,
      packaging: sanitizeText(item.packaging, 60) || undefined,
      monogram: sanitizeText(item.monogram, 10).toUpperCase() || undefined,
      quantity: qty,
      unitPkr: product.pkr,
      unitUsd: product.usd,
      bundleGroupId: sanitizeText(item.bundleGroupId, 60) || undefined,
      bundleGroupTitle: sanitizeText(item.bundleGroupTitle, 80) || undefined,
      discountPercent: disc || undefined,
    });
  }

  const netPkr = Math.max(0, subtotalPkr - discountPkr);
  const isPakistan = shipping.country.toLowerCase() === 'pakistan';
  const shippingUsd = isPakistan ? 0 : 30;
  const shippingPkr = shippingUsd * PKR_PER_USD;
  const totalPkr = netPkr + shippingPkr;
  const subtotalUsd = Math.max(1, Math.round(subtotalPkr / PKR_PER_USD));
  const discountUsd = Math.round(discountPkr / PKR_PER_USD);
  const totalUsd = Math.max(1, subtotalUsd - discountUsd + shippingUsd);
  const createdAt = now.toISOString();
  const orderNumber = nextOrderNumber(now);
  const trackingCode = isPakistan
    ? `TCS-KHI-${crypto.randomInt(10000000, 99999999)}`
    : `DHL-PK-${crypto.randomInt(10000000, 99999999)}`;
  const courier = isPakistan ? 'Free Domestic Express' : 'DHL Express Worldwide';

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

  return { ok: true, order };
}

const STATUS_FLOW: OrderRecord['status'][] = [
  'confirmed',
  'crafting',
  'quality_check',
  'dispatched',
  'delivered',
];

export function advanceOrderStatus(order: OrderRecord): OrderRecord {
  const idx = STATUS_FLOW.indexOf(order.status);
  const nextStatus = STATUS_FLOW[Math.min(STATUS_FLOW.length - 1, idx + 1)];
  return {
    ...order,
    status: nextStatus,
    events: buildTrackingEvents(nextStatus, order.shipping.city, order.shipping.country, order.createdAt),
  };
}

export function sampleOrder(): OrderRecord {
  const sampleCreated = SAMPLE_CREATED_AT;
  return {
    orderNumber: SAMPLE_ORDER_NUMBER,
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
}
