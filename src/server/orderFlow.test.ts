import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildOrderFromRequest,
  createPaymentAuthorization,
  DEV_CHECKOUT_TOKEN_SECRET,
  readPaymentToken,
  sampleOrder,
} from './checkoutCore.ts';
import {
  advanceStoredOrder,
  commitNewOrder,
  getStoredOrder,
  handleCreatePaymentIntent,
  handleOrdersRequest,
  type OrderStore,
} from './orderHttp.ts';
import {
  DEFAULT_CALLMEBOT_PHONE,
  DEFAULT_NOTIFY_EMAIL,
  formatOrderPlainText,
  normalizeWhatsappPhone,
  notifyConfigFromEnv,
  sendOrderNotifications,
  type NotifyConfig,
} from './orderNotify.ts';
import type { OrderRecord } from '../types.ts';

const SECRET = 'test-secret';
const PAN = '4242424242424242';
const WHEN = new Date('2026-12-04T08:30:00.000Z');

function shipping(overrides: Record<string, string> = {}) {
  return {
    fullName: 'Amina Tariq',
    email: 'amina@example.com',
    phone: '+92 300 1112233',
    address: 'House 12, Street 4',
    city: 'Karachi',
    country: 'Pakistan',
    postalCode: '75500',
    deliveryNotes: 'Gate code 12',
    ...overrides,
  };
}

function item(overrides: Record<string, unknown> = {}) {
  return {
    productId: '8581',
    quantity: 1,
    option: 'Classic Black',
    finish: 'Obsidian Black',
    stitchTone: 'Tonal Match',
    monogram: 'ha',
    unitPkr: 1,
    unitUsd: 1,
    ...overrides,
  };
}

function memoryStore(): OrderStore & { saved: OrderRecord[] } {
  const map = new Map<string, OrderRecord>();
  const saved: OrderRecord[] = [];
  return {
    saved,
    async get(orderNumber) {
      return map.get(orderNumber) ?? null;
    },
    async save(order) {
      map.set(order.orderNumber, order);
      saved.push(order);
    },
  };
}

function notifyConfig(overrides: Partial<NotifyConfig> = {}): NotifyConfig {
  return {
    resendApiKey: 're_test_key',
    orderNotifyEmail: DEFAULT_NOTIFY_EMAIL,
    resendFrom: 'HA Leather Craft <onboarding@resend.dev>',
    callmebotApiKey: 'cm_test_key',
    callmebotPhone: DEFAULT_CALLMEBOT_PHONE,
    ...overrides,
  };
}

describe('checkout authorization', () => {
  it('accepts a valid card and keeps the full number out of the token', () => {
    const issued = createPaymentAuthorization(
      {
        method: 'card',
        cardHolder: 'Amina Tariq',
        cardNumber: PAN,
        expiry: '12/30',
        cvc: '123',
      },
      SECRET,
      WHEN.getTime()
    );
    assert.equal(issued.ok, true);
    if (!issued.ok) return;
    assert.equal(issued.payment.last4, '4242');
    assert.equal(issued.payment.brand, 'Visa');
    assert.equal(issued.payment.token.includes(PAN), false);
    const decoded = JSON.parse(
      Buffer.from(issued.payment.token.split('.')[0], 'base64url').toString('utf8')
    ) as { last4?: string; cardNumber?: string };
    assert.equal(decoded.last4, '4242');
    assert.equal(decoded.cardNumber, undefined);
    assert.ok(readPaymentToken(issued.payment.token, SECRET, WHEN.getTime()));
    assert.equal(readPaymentToken(issued.payment.token, SECRET, WHEN.getTime() + 31 * 60 * 1000), null);
    assert.equal(readPaymentToken(`${issued.payment.token}x`, SECRET, WHEN.getTime()), null);
  });

  it('rejects a card that fails the checksum', () => {
    const issued = createPaymentAuthorization(
      { method: 'card', cardHolder: 'Amina Tariq', cardNumber: '4242424242424241', expiry: '12/30', cvc: '123' },
      SECRET
    );
    assert.equal(issued.ok, false);
    if (issued.ok) return;
    assert.match(issued.error, /valid card number/);
    assert.equal(issued.error.includes('4242'), false);
  });
});

describe('order pricing', () => {
  it('uses catalog prices and free Pakistan shipping', () => {
    const issued = createPaymentAuthorization({ method: 'cod' }, SECRET, WHEN.getTime());
    assert.equal(issued.ok, true);
    if (!issued.ok) return;
    const built = buildOrderFromRequest(
      {
        currency: 'PKR',
        paymentToken: issued.payment.token,
        shipping: shipping(),
        items: [item({ quantity: 2, discountPercent: 10 })],
      },
      SECRET,
      WHEN
    );
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.equal(built.order.items[0].unitPkr, 12000);
    assert.equal(built.order.subtotalPkr, 24000);
    assert.equal(built.order.discountPkr, 2400);
    assert.equal(built.order.shippingPkr, 0);
    assert.equal(built.order.totalPkr, 21600);
    assert.equal(built.order.items[0].monogram, 'HA');
    assert.equal(built.order.payment.method, 'cod');
    assert.match(built.order.orderNumber, /^HAL-2026-\d{4}$/);
    assert.match(built.order.trackingCode, /^TCS-KHI-/);
  });

  it('adds worldwide shipping and rejects sold-out pieces', () => {
    const issued = createPaymentAuthorization({ method: 'express' }, SECRET, WHEN.getTime());
    assert.equal(issued.ok, true);
    if (!issued.ok) return;
    const built = buildOrderFromRequest(
      {
        currency: 'USD',
        paymentToken: issued.payment.token,
        shipping: shipping({ country: 'United States', city: 'Austin' }),
        items: [item()],
      },
      SECRET,
      WHEN
    );
    assert.equal(built.ok, true);
    if (!built.ok) return;
    assert.equal(built.order.shippingUsd, 30);
    assert.equal(built.order.shippingPkr, 8400);
    assert.equal(built.order.courier, 'DHL Express Worldwide');

    const sold = buildOrderFromRequest(
      {
        paymentToken: issued.payment.token,
        shipping: shipping(),
        items: [item({ productId: '8436' })],
      },
      SECRET,
      WHEN
    );
    assert.equal(sold.ok, false);
    if (sold.ok) return;
    assert.match(sold.error, /sold out/);
  });
});

describe('owner notification text', () => {
  it('lists the order details and never the full card number', () => {
    const issued = createPaymentAuthorization(
      { method: 'card', cardHolder: 'Amina Tariq', cardNumber: PAN, expiry: '08/29', cvc: '123' },
      SECRET,
      WHEN.getTime()
    );
    assert.equal(issued.ok, true);
    if (!issued.ok) return;
    const built = buildOrderFromRequest(
      {
        paymentToken: issued.payment.token,
        shipping: shipping(),
        items: [item({ quantity: 1 })],
      },
      SECRET,
      WHEN
    );
    assert.equal(built.ok, true);
    if (!built.ok) return;
    const text = formatOrderPlainText(built.order);
    assert.match(text, /Amina Tariq/);
    assert.match(text, /\+92 300 1112233/);
    assert.match(text, /amina@example.com/);
    assert.match(text, /House 12, Street 4/);
    assert.match(text, /Karachi 75500/);
    assert.match(text, /Pakistan/);
    assert.match(text, /Gate code 12/);
    assert.match(text, /Croco Tote Bag — Classic Black × 1/);
    assert.match(text, /Edition: Classic Black/);
    assert.match(text, /Finish: Obsidian Black/);
    assert.match(text, /Stitch: Tonal Match/);
    assert.match(text, /Monogram: HA/);
    assert.match(text, /Total: PKR 12,000/);
    assert.match(text, /Method: Card/);
    assert.match(text, /Card ending: 4242/);
    assert.match(text, /4 Dec 2026/);
    assert.match(text, /PKT/);
    assert.equal(text.includes(PAN), false);
    assert.equal(JSON.stringify(built.order).includes(PAN), false);
  });
});

describe('notification delivery', () => {
  it('skips both channels when keys are missing and does not call the network', async () => {
    let calls = 0;
    const fetchImpl: typeof fetch = async () => {
      calls += 1;
      return new Response('unexpected', { status: 500 });
    };
    const report = await sendOrderNotifications(
      sampleOrder(),
      notifyConfig({ resendApiKey: '', callmebotApiKey: '' }),
      fetchImpl
    );
    assert.equal(calls, 0);
    assert.equal(report.email.skipped, true);
    assert.equal(report.whatsapp.skipped, true);
    assert.match(report.email.detail ?? '', /RESEND_API_KEY/);
    assert.match(report.whatsapp.detail ?? '', /CALLMEBOT_API_KEY/);
  });

  it('sends both channels and still resolves when one provider fails', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      calls.push({ url, init });
      if (url.includes('callmebot')) {
        throw new Error(`network down apikey=cm_test_key url=${url}`);
      }
      return new Response(JSON.stringify({ id: 'email_1' }), { status: 200 });
    };
    const report = await sendOrderNotifications(sampleOrder(), notifyConfig(), fetchImpl);
    assert.equal(report.email.ok, true);
    assert.equal(report.whatsapp.ok, false);
    assert.equal(report.whatsapp.detail?.includes('cm_test_key'), false);
    assert.equal(calls.length, 2);
    const email = calls.find((call) => call.url.includes('api.resend.com/emails'));
    assert.ok(email);
    const headers = email?.init?.headers as Record<string, string>;
    assert.equal(headers.Authorization, 'Bearer re_test_key');
    const body = JSON.parse(String(email?.init?.body)) as { to: string[]; text: string; subject: string };
    assert.deepEqual(body.to, ['haleathercraft@gmail.com']);
    assert.match(body.subject, /HAL-2026-1042/);
    assert.match(body.text, /Zainab Mansoor/);
    const whatsapp = calls.find((call) => call.url.includes('api.callmebot.com'));
    assert.ok(whatsapp);
    const parsed = new URL(whatsapp?.url ?? '');
    assert.equal(parsed.searchParams.get('phone'), '+923042024555');
    assert.equal(parsed.searchParams.get('apikey'), 'cm_test_key');
    assert.match(parsed.searchParams.get('text') ?? '', /Zainab Mansoor/);
  });

  it('normalizes the shop WhatsApp number and defaults the destinations', () => {
    assert.equal(normalizeWhatsappPhone('03042024555'), '+923042024555');
    assert.equal(normalizeWhatsappPhone('+92 304 2024555'), '+923042024555');
    const config = notifyConfigFromEnv(() => undefined);
    assert.equal(config.orderNotifyEmail, DEFAULT_NOTIFY_EMAIL);
    assert.equal(config.callmebotPhone, DEFAULT_CALLMEBOT_PHONE);
    assert.equal(config.resendApiKey, '');
  });
});

describe('order API', () => {
  it('confirms the order when storage and both notifications fail', async () => {
    const store: OrderStore = {
      async get() {
        throw new Error('store down');
      },
      async save() {
        throw new Error('store down');
      },
    };
    const fetchImpl: typeof fetch = async () => {
      throw new Error('provider down');
    };
    const issued = createPaymentAuthorization({ method: 'cod' }, SECRET, WHEN.getTime());
    assert.equal(issued.ok, true);
    if (!issued.ok) return;
    const result = await commitNewOrder({
      body: {
        paymentToken: issued.payment.token,
        shipping: shipping(),
        items: [item()],
      },
      tokenSecret: SECRET,
      store,
      notify: notifyConfig(),
      now: WHEN,
      fetchImpl,
    });
    assert.equal(result.status, 201);
    assert.equal(result.body.order?.shipping.fullName, 'Amina Tariq');
    assert.equal(JSON.stringify(result.body).includes(PAN), false);
  });

  it('places, stores, and tracks an order through the HTTP handler', async () => {
    const store = memoryStore();
    const seen: string[] = [];
    const fetchImpl: typeof fetch = async (input) => {
      seen.push(String(input));
      const url = String(input);
      if (url.includes('callmebot')) {
        return new Response('<b>Message queued.</b>', { status: 200 });
      }
      return new Response(JSON.stringify({ id: 'email_2' }), { status: 200 });
    };
    const intentReq = new Request('https://haleathercraft.com/api/payments/create-intent', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ method: 'cod' }),
      });
      const intentRes = await handleCreatePaymentIntent(intentReq, SECRET);
      assert.equal(intentRes.status, 200);
      const intent = (await intentRes.json()) as { paymentToken: string; status: string };
      assert.equal(intent.status, 'cod_pending');

      const orderReq = new Request('https://haleathercraft.com/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          paymentToken: intent.paymentToken,
          currency: 'PKR',
          shipping: shipping(),
          items: [item()],
        }),
      });
      const orderRes = await handleOrdersRequest(orderReq, {
        tokenSecret: SECRET,
        store,
        notify: notifyConfig(),
        fetchImpl,
      });
      assert.equal(orderRes.status, 201);
      const placed = (await orderRes.json()) as { order: OrderRecord };
      assert.equal(store.saved.length, 1);
      assert.equal(seen.length, 2);

      const lookup = await getStoredOrder(placed.order.orderNumber, store);
      assert.equal(lookup.status, 200);
      assert.equal(lookup.body.order?.orderNumber, placed.order.orderNumber);

      const advanced = await advanceStoredOrder(placed.order.orderNumber, store);
      assert.equal(advanced.status, 200);
      assert.equal(advanced.body.order?.status, 'crafting');

      const sample = await getStoredOrder('HAL-2026-1042', memoryStore());
      assert.equal(sample.status, 200);
      assert.equal(sample.body.order?.shipping.fullName, 'Zainab Mansoor');
  });

  it('uses the dev token secret when ORDER_TOKEN_SECRET is unset', () => {
    const issued = createPaymentAuthorization({ method: 'cod' }, DEV_CHECKOUT_TOKEN_SECRET);
    assert.equal(issued.ok, true);
    if (!issued.ok) return;
    assert.ok(readPaymentToken(issued.payment.token, DEV_CHECKOUT_TOKEN_SECRET));
  });
});
