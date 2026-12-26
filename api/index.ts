import type { Request, Response } from 'express';
import { createApiApp } from '../server.ts';

const app = createApiApp();

export default function handler(req: Request, res: Response) {
  const rawUrl = req.url || '/';
  const qIndex = rawUrl.indexOf('?');
  const pathPart = qIndex >= 0 ? rawUrl.slice(0, qIndex) : rawUrl;
  const queryPart = qIndex >= 0 ? rawUrl.slice(qIndex + 1) : '';

  if (pathPart === '/api/index' || pathPart === '/api/index.ts' || pathPart === '/api') {
    const params = new URLSearchParams(queryPart);
    const rewrittenPath = params.get('__path');
    if (rewrittenPath !== null) {
      params.delete('__path');
      const remaining = params.toString();
      const normalized = rewrittenPath.replace(/^\/+/, '');
      req.url = `/api/${normalized}${remaining ? `?${remaining}` : ''}`;
    }
  }

  return app(req, res);
}
