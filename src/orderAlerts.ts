import { PRODUCT_MAP } from './data/catalog.ts';
import type { CartItem, OrderRecord, PaymentMethod } from './types.ts';

/** Shop WhatsApp. wa.me expects country code plus number, with no plus sign. */
export const SHOP_WHATSAPP_WA_ME = '923042024555';

export const ORDER_FORM_NAME = 'order';
export const ORDER_FORM_PATH = '/';

const FORM_FIELDS = [
  'form-name',
  'bot-field',
  'subject',
  'order-number',
  'customer-name',
  'phone',
  'email',
  'address',
  'items',
  'total',
  'payment-method',
  'order-time',
] as const;

export function formatOrderTimePkt(iso: string): string {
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

function paymentLine(order: OrderRecord): string {
  const method = paymentMethodLabel(order.payment.method);
  const brand = order.payment.brand ? ` — ${order.payment.brand}` : '';
  const last4 = order.payment.last4 ? ` ending ${order.payment.last4}` : '';
  const status = order.payment.status === 'authorized' ? 'Authorized' : 'Pay on delivery';
  return `${method}${brand}${last4} (${status})`;
}

function itemLine(item: CartItem): string {
  const label = PRODUCT_MAP[item.productId]?.optionLabel || 'Option';
  const parts = [`${label}: ${item.option}`];
  if (item.finish) parts.push(`Finish: ${item.finish}`);
  if (item.stitchTone) parts.push(`Stitch: ${item.stitchTone}`);
  if (item.packaging) parts.push(`Packaging: ${item.packaging}`);
  if (item.monogram) parts.push(`Monogram: ${item.monogram}`);
  return `${item.name} × ${item.quantity} — ${parts.join(' · ')} — ${money(item.unitPkr * item.quantity, item.unitUsd * item.quantity)}`;
}

export function formatOrderItems(order: OrderRecord): string {
  return order.items.map(itemLine).join('\n');
}

export function formatOrderAddress(order: OrderRecord): string {
  const cityLine = [order.shipping.city, order.shipping.postalCode].filter(Boolean).join(' ');
  const lines = [order.shipping.address, cityLine, order.shipping.country];
  if (order.shipping.deliveryNotes) lines.push(`Notes: ${order.shipping.deliveryNotes}`);
  return lines.filter(Boolean).join('\n');
}

export function orderFormFields(order: OrderRecord): Record<(typeof FORM_FIELDS)[number], string> {
  return {
    'form-name': ORDER_FORM_NAME,
    'bot-field': '',
    subject: `New order ${order.orderNumber} — ${order.shipping.fullName} — ${money(order.totalPkr, order.totalUsd)}`,
    'order-number': order.orderNumber,
    'customer-name': order.shipping.fullName,
    phone: order.shipping.phone,
    email: order.shipping.email,
    address: formatOrderAddress(order),
    items: formatOrderItems(order),
    total: money(order.totalPkr, order.totalUsd),
    'payment-method': paymentLine(order),
    'order-time': formatOrderTimePkt(order.createdAt),
  };
}

/**
 * Posts the order to the static Netlify Form named "order".
 * Netlify's form parser accepts url-encoded POSTs to a static path.
 * Failures are swallowed so checkout still confirms.
 */
export async function submitNetlifyOrderForm(
  order: OrderRecord,
  fetchImpl: typeof fetch = fetch
): Promise<boolean> {
  try {
    const body = new URLSearchParams(orderFormFields(order));
    const res = await fetchImpl(ORDER_FORM_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function whatsAppOrderMessage(order: OrderRecord): string {
  const address = formatOrderAddress(order).replace(/\n/g, ', ');
  return [
    `HA Leather Craft order ${order.orderNumber}`,
    '',
    'Items:',
    formatOrderItems(order),
    '',
    `Total: ${money(order.totalPkr, order.totalUsd)}`,
    `Name: ${order.shipping.fullName}`,
    `Phone: ${order.shipping.phone}`,
    `Address: ${address}`,
    `Payment: ${paymentLine(order)}`,
    `Time: ${formatOrderTimePkt(order.createdAt)}`,
  ].join('\n');
}

export function whatsAppOrderUrl(order: OrderRecord): string {
  return `https://wa.me/${SHOP_WHATSAPP_WA_ME}?text=${encodeURIComponent(whatsAppOrderMessage(order))}`;
}
