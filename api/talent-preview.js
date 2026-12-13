// Vercel edge function: vercel.json sends link-preview bots asking for /talent/* here.
import { handle } from './_talent-preview.js';
export const config = { runtime: 'edge' };
export default function handler(request) {
  return handle(request, process.env);
}
