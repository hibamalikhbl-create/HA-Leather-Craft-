import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sampleOrder } from './server/checkoutCore.ts';
import {
  ORDER_FORM_NAME,
  orderFormFields,
  submitNetlifyOrderForm,
  whatsAppOrderMessage,
  whatsAppOrderUrl,
} from './orderAlerts.ts';

const PAN = '4242424242424242';

describe('key-free order alerts', () => {
  it('builds a Netlify Form body with every order field', () => {
    const fields = orderFormFields(sampleOrder());
    assert.equal(fields['form-name'], ORDER_FORM_NAME);
    assert.equal(fields['bot-field'], '');
    assert.equal(fields['order-number'], 'HAL-2026-1042');
    assert.equal(fields['customer-name'], 'Zainab Mansoor');
    assert.match(fields.phone, /304/);
    assert.equal(fields.email, 'zainab@example.com');
    assert.match(fields.address, /42 Clifton Block 5/);
    assert.match(fields.address, /Karachi/);
    assert.match(fields.address, /Pakistan/);
    assert.match(fields.items, /Croco Tote Bag — Classic Black × 1/);
    assert.match(fields.items, /Edition: Classic Black/);
    assert.match(fields.items, /Signature Black Leather Bifold Wallet/);
    assert.match(fields.total, /PKR 12,600/);
    assert.match(fields['payment-method'], /Card/);
    assert.match(fields['payment-method'], /4242/);
    assert.match(fields['order-time'], /PKT/);
    assert.equal(JSON.stringify(fields).includes(PAN), false);
  });

  it('posts url-encoded form-name to / and ignores a failed submission', async () => {
    let seen: { url: string; init?: RequestInit } | undefined;
    const ok = await submitNetlifyOrderForm(sampleOrder(), async (input, init) => {
      seen = { url: String(input), init };
      return new Response('ok', { status: 200 });
    });
    assert.equal(ok, true);
    assert.equal(seen?.url, '/');
    assert.equal((seen?.init?.headers as Record<string, string>)['Content-Type'], 'application/x-www-form-urlencoded');
    const params = new URLSearchParams(String(seen?.init?.body));
    assert.equal(params.get('form-name'), 'order');
    assert.equal(params.get('order-number'), 'HAL-2026-1042');
    assert.equal(params.get('bot-field'), '');
    assert.match(params.get('items') ?? '', /× 1/);

    const failed = await submitNetlifyOrderForm(sampleOrder(), async () => {
      throw new Error('offline');
    });
    assert.equal(failed, false);
  });

  it('opens WhatsApp to the shop number with the order prefilled', () => {
    const order = sampleOrder();
    const url = new URL(whatsAppOrderUrl(order));
    assert.equal(url.origin + url.pathname, 'https://wa.me/923042024555');
    const text = url.searchParams.get('text') ?? '';
    assert.equal(text, whatsAppOrderMessage(order));
    assert.match(text, /HAL-2026-1042/);
    assert.match(text, /Croco Tote Bag/);
    assert.match(text, /Total: PKR 12,600/);
    assert.match(text, /Name: Zainab Mansoor/);
    assert.match(text, /Phone:/);
    assert.match(text, /42 Clifton Block 5/);
    assert.match(text, /Payment: Card/);
    assert.equal(text.includes(PAN), false);
  });
});
