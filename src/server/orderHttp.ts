import {
  advanceOrderStatus,
  buildOrderFromRequest,
  createPaymentAuthorization,
  nextOrderNumber,
  SAMPLE_ORDER_NUMBER,
  sampleOrder,
  sanitizeText,
} from './checkoutCore.ts';
import {
  logNotifyReport,
  sendOrderNotifications,
  type NotifyConfig,
} from './orderNotify.ts';
import type { OrderRecord } from '../types.ts';

export interface OrderStore {
  get(orderNumber: string): Promise<OrderRecord | null>;
  save(order: OrderRecord): Promise<void>;
}

export interface HttpResult {
  status: number;
  body: { order?: OrderRecord; error?: string };
  notify?: Promise<void>;
}

const ORDER_CODE = /^HAL-\d{4}-\d{4}$/;

export function normalizeOrderCode(value: unknown): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return sanitizeText(raw, 24).toUpperCase();
}

export async function commitNewOrder(args: {
  body: unknown;
  tokenSecret: string;
  store: OrderStore;
  notify: NotifyConfig;
  now?: Date;
  fetchImpl?: typeof fetch;
}): Promise<HttpResult> {
  const built = buildOrderFromRequest(args.body, args.tokenSecret, args.now);
  if (!built.ok) {
    return { status: built.status, body: { error: built.error } };
  }

  let order = built.order;
  let saved = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const existing = await args.store.get(order.orderNumber);
      if (existing) {
        order = { ...order, orderNumber: nextOrderNumber(args.now ?? new Date()) };
        continue;
      }
      await args.store.save(order);
      saved = true;
      break;
    } catch (err) {
      console.error(
        '[orders] could not store order',
        order.orderNumber,
        err instanceof Error ? err.message : err
      );
      break;
    }
  }
  if (!saved) {
    console.error('[orders] confirming without a stored copy', order.orderNumber);
  }

  const notify = sendOrderNotifications(order, args.notify, args.fetchImpl)
    .then((report) => {
      logNotifyReport(order.orderNumber, report);
    })
    .catch((err) => {
      console.error(
        '[order-notify] unexpected failure',
        order.orderNumber,
        err instanceof Error ? err.message : err
      );
    });

  return { status: 201, body: { order }, notify };
}

export async function getStoredOrder(codeValue: unknown, store: OrderStore): Promise<HttpResult> {
  const code = normalizeOrderCode(codeValue);
  if (!ORDER_CODE.test(code)) {
    return { status: 400, body: { error: 'Order number must follow format HAL-2026-XXXX.' } };
  }
  try {
    const order = await store.get(code);
    if (order) return { status: 200, body: { order } };
  } catch (err) {
    console.error('[orders] read failed', code, err instanceof Error ? err.message : err);
    if (code !== SAMPLE_ORDER_NUMBER) {
      return { status: 503, body: { error: 'Unable to reach order tracking service.' } };
    }
  }
  if (code === SAMPLE_ORDER_NUMBER) {
    return { status: 200, body: { order: sampleOrder() } };
  }
  return { status: 404, body: { error: `No order found matching ${code}.` } };
}

export async function advanceStoredOrder(codeValue: unknown, store: OrderStore): Promise<HttpResult> {
  const code = normalizeOrderCode(codeValue);
  if (!ORDER_CODE.test(code)) {
    return { status: 400, body: { error: 'Invalid order code.' } };
  }
  let order: OrderRecord | null = null;
  try {
    order = await store.get(code);
  } catch (err) {
    console.error('[orders] read failed', code, err instanceof Error ? err.message : err);
  }
  if (!order && code === SAMPLE_ORDER_NUMBER) order = sampleOrder();
  if (!order) {
    return { status: 404, body: { error: 'Order not found.' } };
  }
  const next = advanceOrderStatus(order);
  try {
    await store.save(next);
  } catch (err) {
    console.error('[orders] could not store advanced order', code, err instanceof Error ? err.message : err);
    return { status: 500, body: { error: 'Could not update order.' } };
  }
  return { status: 200, body: { order: next } };
}

async function readJson(req: Request): Promise<{ ok: true; value: unknown } | { ok: false }> {
  try {
    return { ok: true, value: await req.json() };
  } catch {
    return { ok: false };
  }
}

export async function handleCreatePaymentIntent(req: Request, tokenSecret: string): Promise<Response> {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed.' }, { status: 405 });
  }
  const parsed = await readJson(req);
  if (!parsed.ok) return Response.json({ error: 'Invalid JSON.' }, { status: 400 });
  const issued = createPaymentAuthorization(parsed.value, tokenSecret);
  if (!issued.ok) return Response.json({ error: issued.error }, { status: issued.status });
  return Response.json({
    paymentToken: issued.payment.token,
    brand: issued.payment.brand,
    last4: issued.payment.last4,
    reference: issued.payment.reference,
    status: issued.payment.status,
  });
}

async function settleNotifications(result: HttpResult, waitUntil?: (promise: Promise<unknown>) => void) {
  if (!result.notify) return;
  if (waitUntil) {
    try {
      waitUntil(result.notify);
      return;
    } catch (err) {
      console.error(
        '[order-notify] could not defer notification',
        err instanceof Error ? err.message : err
      );
    }
  }
  await result.notify;
}

export async function handleOrdersRequest(
  req: Request,
  deps: {
    tokenSecret: string;
    store: OrderStore;
    notify: NotifyConfig;
    fetchImpl?: typeof fetch;
    waitUntil?: (promise: Promise<unknown>) => void;
  }
): Promise<Response> {
  const url = new URL(req.url);
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts[0] !== 'api' || parts[1] !== 'orders') {
    return Response.json({ error: 'Not found.' }, { status: 404 });
  }
  const orderNumber = parts[2] ? decodeURIComponent(parts[2]) : '';
  const action = parts[3] ?? '';

  if (!orderNumber && !action && req.method === 'POST') {
    const parsed = await readJson(req);
    if (!parsed.ok) return Response.json({ error: 'Invalid JSON.' }, { status: 400 });
    const result = await commitNewOrder({
      body: parsed.value,
      tokenSecret: deps.tokenSecret,
      store: deps.store,
      notify: deps.notify,
      fetchImpl: deps.fetchImpl,
    });
    await settleNotifications(result, deps.waitUntil);
    return Response.json(result.body, { status: result.status });
  }

  if (orderNumber && !action && req.method === 'GET') {
    const result = await getStoredOrder(orderNumber, deps.store);
    return Response.json(result.body, { status: result.status });
  }

  if (orderNumber && action === 'advance' && !parts[4] && req.method === 'POST') {
    const result = await advanceStoredOrder(orderNumber, deps.store);
    return Response.json(result.body, { status: result.status });
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed.' }, { status: 405 });
  }
  return Response.json({ error: 'Not found.' }, { status: 404 });
}
