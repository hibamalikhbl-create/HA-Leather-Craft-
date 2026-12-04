import type { Config, Context } from '@netlify/functions';
import { checkoutTokenSecret } from '../../src/server/checkoutCore.ts';
import { handleCreatePaymentIntent } from '../../src/server/orderHttp.ts';
import { readRuntimeEnv } from '../../src/server/orderNotify.ts';

export default async (req: Request, _context: Context) => {
  return handleCreatePaymentIntent(req, checkoutTokenSecret(readRuntimeEnv));
};

export const config: Config = {
  path: '/api/payments/create-intent',
  method: 'POST',
};
