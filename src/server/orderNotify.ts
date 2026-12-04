import { PRODUCT_MAP } from '../data/catalog.ts';
import type { CartItem, OrderRecord, PaymentMethod } from '../types.ts';

/**
 * Shop-owner alerts for a placed order.
 *
 * Email uses Resend's HTTPS API (port 443). SMTP is a poor fit on Netlify
 * Functions because outbound mail ports are often blocked.
 * WhatsApp uses CallMeBot: one API key, no Meta business verification, enough
 * for a small shop's order volume. Twilio and the Meta Cloud API need paid
 * accounts and business approval.
 *
 * Missing keys or a failed send are reported and never thrown.
 */

export const DEFAULT_NOTIFY_EMAIL = 'haleathercraft@gmail.com';
export const DEFAULT_RESEND_FROM = 'HA Leather Craft <onboarding@resend.dev>';
export const DEFAULT_CALLMEBOT_PHONE = '+923042024555';

const RESEND_URL = 'https://api.resend.com/emails';
const CALLMEBOT_URL = 'https://api.callmebot.com/whatsapp.php';
const SEND_TIMEOUT_MS = 12_000;
const WHATSAPP_MAX_CHARS = 1400;

export interface NotifyConfig {
  resendApiKey: string;
  orderNotifyEmail: string;
  resendFrom: string;
  callmebotApiKey: string;
  callmebotPhone: string;
}

export interface ChannelResult {
  channel: 'email' | 'whatsapp';
  ok: boolean;
  skipped?: boolean;
  detail?: string;
}

export interface NotifyReport {
  email: ChannelResult;
  whatsapp: ChannelResult;
}

/** Prefer Netlify.env.get, then process.env. Safe when the Netlify global is absent. */
export function readRuntimeEnv(name: string): string | undefined {
  const netlify = (globalThis as { Netlify?: { env?: { get?: (key: string) => string | undefined } } }).Netlify;
  try {
    const fromNetlify = netlify?.env?.get?.(name);
    if (typeof fromNetlify === 'string' && fromNetlify.trim()) return fromNetlify.trim();
  } catch {
    // Local Node, unit tests, and the Express dev server have no Netlify global.
  }
  const fromProcess = process.env[name];
  if (typeof fromProcess === 'string' && fromProcess.trim()) return fromProcess.trim();
  return undefined;
}

export function normalizeWhatsappPhone(raw: string): string {
  const compact = raw.replace(/[\s()-]/g, '');
  if (compact.startsWith('+')) return `+${compact.slice(1).replace(/\D/g, '')}`;
  if (compact.startsWith('00')) return `+${compact.slice(2).replace(/\D/g, '')}`;
  const digits = compact.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 11) return `+92${digits.slice(1)}`;
  return `+${digits}`;
}

export function notifyConfigFromEnv(get: (name: string) => string | undefined): NotifyConfig {
  const read = (name: string) => get(name)?.trim() ?? '';
  return {
    resendApiKey: read('RESEND_API_KEY'),
    orderNotifyEmail: read('ORDER_NOTIFY_EMAIL') || DEFAULT_NOTIFY_EMAIL,
    resendFrom: read('RESEND_FROM') || DEFAULT_RESEND_FROM,
    callmebotApiKey: read('CALLMEBOT_API_KEY'),
    callmebotPhone: normalizeWhatsappPhone(read('CALLMEBOT_PHONE') || DEFAULT_CALLMEBOT_PHONE),
  };
}

export function formatOrderTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const formatted = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h12',
  }).format(date);
  return `${formatted} PKT`;
}

function money(pkr: number, usd: number): string {
  return `PKR ${Math.round(pkr).toLocaleString('en-US')} (USD ${usd.toLocaleString('en-US')})`;
}

function paymentMethodLabel(method: PaymentMethod): string {
  if (method === 'card') return 'Card';
  if (method === 'express') return 'Express Pay';
  return 'Cash on Delivery';
}

function paymentStatusLabel(status: OrderRecord['payment']['status']): string {
  return status === 'authorized' ? 'Authorized' : 'Pay on delivery';
}

function itemDetail(item: CartItem): string {
  const label = PRODUCT_MAP[item.productId]?.optionLabel || 'Option';
  const parts = [`${label}: ${item.option}`];
  if (item.finish) parts.push(`Finish: ${item.finish}`);
  if (item.stitchTone) parts.push(`Stitch: ${item.stitchTone}`);
  if (item.packaging) parts.push(`Packaging: ${item.packaging}`);
  if (item.monogram) parts.push(`Monogram: ${item.monogram}`);
  if (item.bundleGroupTitle) parts.push(`Look: ${item.bundleGroupTitle}`);
  if (item.discountPercent) parts.push(`${item.discountPercent}% ensemble saving`);
  return parts.join(' · ');
}

export function formatOrderPlainText(order: OrderRecord): string {
  const lines: string[] = [
    `New HA Leather Craft order ${order.orderNumber}`,
    `Order time: ${formatOrderTime(order.createdAt)}`,
    '',
    'Customer',
    order.shipping.fullName,
    `Phone: ${order.shipping.phone}`,
    `Email: ${order.shipping.email}`,
    '',
    'Address',
    order.shipping.address,
    [order.shipping.city, order.shipping.postalCode].filter(Boolean).join(' '),
    order.shipping.country,
  ];
  if (order.shipping.deliveryNotes) {
    lines.push(`Notes: ${order.shipping.deliveryNotes}`);
  }
  lines.push('', 'Items');
  order.items.forEach((item, index) => {
    lines.push(
      `${index + 1}. ${item.name} × ${item.quantity} — ${money(item.unitPkr * item.quantity, item.unitUsd * item.quantity)}`
    );
    lines.push(`   ${itemDetail(item)}`);
  });
  lines.push(
    '',
    `Subtotal: ${money(order.subtotalPkr, order.subtotalUsd)}`,
    `Discount: ${money(order.discountPkr, order.discountUsd)}`,
    `Shipping: ${order.shippingPkr === 0 ? 'Free' : money(order.shippingPkr, order.shippingUsd)} (${order.courier})`,
    `Total: ${money(order.totalPkr, order.totalUsd)}`,
    `Checkout currency: ${order.currency}`,
    '',
    'Payment',
    `Method: ${paymentMethodLabel(order.payment.method)}`
  );
  if (order.payment.brand) lines.push(`Brand: ${order.payment.brand}`);
  if (order.payment.last4) lines.push(`Card ending: ${order.payment.last4}`);
  lines.push(
    `Status: ${paymentStatusLabel(order.payment.status)}`,
    `Reference: ${order.payment.reference}`,
    `Waybill: ${order.trackingCode}`
  );
  if (order.payment.method !== 'cod') {
    lines.push(
      'Note: the website validated this payment method and recorded the order. It does not capture card funds through a payment processor.'
    );
  }
  return lines.join('\n');
}

export function formatOrderSubject(order: OrderRecord): string {
  return `New order ${order.orderNumber} — ${order.shipping.fullName} — PKR ${Math.round(order.totalPkr).toLocaleString('en-US')}`;
}

function redact(text: string, secrets: string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) out = out.split(secret).join('[redacted]');
  }
  return out.slice(0, 400);
}

async function readBody(res: Response, secrets: string[]): Promise<string> {
  try {
    return redact(await res.text(), secrets);
  } catch {
    return '';
  }
}

async function sendEmail(
  order: OrderRecord,
  config: NotifyConfig,
  fetchImpl: typeof fetch
): Promise<ChannelResult> {
  if (!config.resendApiKey) {
    return { channel: 'email', ok: false, skipped: true, detail: 'RESEND_API_KEY is not set' };
  }
  if (!config.orderNotifyEmail.includes('@')) {
    return { channel: 'email', ok: false, skipped: true, detail: 'ORDER_NOTIFY_EMAIL is invalid' };
  }
  try {
    const res = await fetchImpl(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `ha-order-${order.orderNumber}`,
      },
      body: JSON.stringify({
        from: config.resendFrom,
        to: [config.orderNotifyEmail],
        subject: formatOrderSubject(order),
        text: formatOrderPlainText(order),
        reply_to: order.shipping.email,
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    const body = await readBody(res, [config.resendApiKey]);
    if (!res.ok) {
      return { channel: 'email', ok: false, detail: `Resend ${res.status}: ${body}` };
    }
    return { channel: 'email', ok: true, detail: body };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Email send failed';
    return { channel: 'email', ok: false, detail: redact(message, [config.resendApiKey]) };
  }
}

async function sendWhatsapp(
  order: OrderRecord,
  config: NotifyConfig,
  fetchImpl: typeof fetch
): Promise<ChannelResult> {
  if (!config.callmebotApiKey) {
    return {
      channel: 'whatsapp',
      ok: false,
      skipped: true,
      detail: 'CALLMEBOT_API_KEY is not set',
    };
  }
  const digits = config.callmebotPhone.replace(/\D/g, '');
  if (digits.length < 10) {
    return { channel: 'whatsapp', ok: false, skipped: true, detail: 'CALLMEBOT_PHONE is invalid' };
  }
  let text = formatOrderPlainText(order);
  if (text.length > WHATSAPP_MAX_CHARS) {
    text = `${text.slice(0, WHATSAPP_MAX_CHARS - 80).trimEnd()}\n… Full order details were emailed to the studio.`;
  }
  try {
    const url = new URL(CALLMEBOT_URL);
    url.searchParams.set('phone', config.callmebotPhone);
    url.searchParams.set('text', text);
    url.searchParams.set('apikey', config.callmebotApiKey);
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(SEND_TIMEOUT_MS) });
    const body = await readBody(res, [config.callmebotApiKey]);
    const queued = /queued/i.test(body);
    if (!res.ok || !queued) {
      return { channel: 'whatsapp', ok: false, detail: `CallMeBot ${res.status}: ${body}` };
    }
    return { channel: 'whatsapp', ok: true, detail: 'Message queued' };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'WhatsApp send failed';
    return {
      channel: 'whatsapp',
      ok: false,
      detail: redact(message, [config.callmebotApiKey]),
    };
  }
}

export async function sendOrderNotifications(
  order: OrderRecord,
  config: NotifyConfig,
  fetchImpl: typeof fetch = fetch
): Promise<NotifyReport> {
  const [email, whatsapp] = await Promise.all([
    sendEmail(order, config, fetchImpl),
    sendWhatsapp(order, config, fetchImpl),
  ]);
  return { email, whatsapp };
}

export function logNotifyReport(orderNumber: string, report: NotifyReport): void {
  for (const result of [report.email, report.whatsapp]) {
    if (result.ok) {
      console.log(`[order-notify] ${orderNumber} ${result.channel} sent`);
      continue;
    }
    const line = `[order-notify] ${orderNumber} ${result.channel} ${result.skipped ? 'skipped' : 'failed'}: ${result.detail ?? ''}`;
    if (result.skipped) console.warn(line);
    else console.error(line);
  }
}
