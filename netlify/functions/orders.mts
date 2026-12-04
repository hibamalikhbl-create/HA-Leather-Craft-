import { getStore } from '@netlify/blobs';
import type { Config, Context } from '@netlify/functions';
import { checkoutTokenSecret } from '../../src/server/checkoutCore.ts';
import { handleOrdersRequest, type OrderStore } from '../../src/server/orderHttp.ts';
import { notifyConfigFromEnv, readRuntimeEnv } from '../../src/server/orderNotify.ts';
import type { OrderRecord } from '../../src/types.ts';

function blobOrderStore(storeName: string): OrderStore {
  try {
    const store = getStore({ name: storeName, consistency: 'strong' });
    return {
      async get(orderNumber) {
        const value = await store.get(orderNumber, { type: 'json', consistency: 'strong' });
        if (!value || typeof value !== 'object') return null;
        return value as OrderRecord;
      },
      async save(order) {
        await store.setJSON(order.orderNumber, order);
      },
    };
  } catch (err) {
    console.error('[orders] blob store unavailable', err instanceof Error ? err.message : err);
    return {
      async get() {
        return null;
      },
      async save() {
        throw new Error('Order store unavailable');
      },
    };
  }
}

export default async (req: Request, context: Context) => {
  const deployContext = context.deploy?.context || 'production';
  const storeName = deployContext === 'production' ? 'orders' : `orders-${deployContext}`;
  return handleOrdersRequest(req, {
    tokenSecret: checkoutTokenSecret(readRuntimeEnv),
    store: blobOrderStore(storeName),
    notify: notifyConfigFromEnv(readRuntimeEnv),
    waitUntil: (promise) => context.waitUntil(promise),
  });
};

export const config: Config = {
  path: ['/api/orders', '/api/orders/:orderNumber', '/api/orders/:orderNumber/advance'],
};
