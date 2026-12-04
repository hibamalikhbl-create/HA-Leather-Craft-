import type { Context } from '@netlify/functions';
import { handleAssistantChat } from '../../src/server/atelierHttp.ts';

export default async (req: Request, _context: Context) => {
  return handleAssistantChat(req);
};
