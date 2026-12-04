import type { Context } from '@netlify/functions';
import { handleAssistantTranscribe } from '../../src/server/atelierHttp.ts';

export default async (req: Request, _context: Context) => {
  return handleAssistantTranscribe(req);
};
