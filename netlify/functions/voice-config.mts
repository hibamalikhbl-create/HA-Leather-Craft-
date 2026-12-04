import type { Context } from '@netlify/functions';
import { handleVoiceConfig } from '../../src/server/atelierHttp.ts';

export default async (req: Request, _context: Context) => {
  return handleVoiceConfig(req);
};
