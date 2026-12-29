/* STAGING ONLY (Vercel): the same test backend as staging/worker.mjs. */
import { answer } from '../staging/backend.mjs';

export default function handler(req, res) {
  const path = [].concat(req.query.path || []).join('/');
  const r = answer(path, req.method === 'POST' ? (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) : null);
  res.status(r.status).setHeader('content-type', 'application/json').setHeader('cache-control', 'no-store').send(r.body);
}
