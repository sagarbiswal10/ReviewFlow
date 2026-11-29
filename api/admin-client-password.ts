import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  PayloadTooLargeError,
  authenticateBearerHeader,
  checkRateLimit,
  isOriginAllowed,
  processAdminSetClientPassword,
  readSafeJsonBody,
  resolveTrustedRequestHost,
  sanitizeLogError,
  type AdminClientPasswordBody,
} from './_lib/apiCore.js';

type NodeReq = IncomingMessage & { body?: unknown; method?: string };

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: NodeReq, res: ServerResponse) {
  try {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    const host = resolveTrustedRequestHost(req.headers);

    if (origin && !isOriginAllowed(origin, host)) {
      if (req.method === 'OPTIONS') {
        res.statusCode = 403;
        res.end();
        return;
      }
      sendJson(res, 403, { error: 'Origin not allowed by CORS policy.' });
      return;
    }

    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin.replace(/\/+$/, ''));
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed.' });
      return;
    }

    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const authResult = await authenticateBearerHeader(authHeader);
    if (!authResult.ok || !authResult.user) {
      sendJson(res, authResult.ok ? 401 : authResult.status, {
        error: authResult.ok ? 'Authenticated admin account required.' : authResult.error,
      });
      return;
    }

    const rateKey = `uid:${authResult.user.uid}:pwd`;
    if (!checkRateLimit(rateKey, 20, 5 * 60 * 1000)) {
      sendJson(res, 429, {
        error: 'Rate limit exceeded. Please wait a minute before resetting another password.',
      });
      return;
    }

    let body: Partial<AdminClientPasswordBody>;
    try {
      body = (await readSafeJsonBody(req)) as Partial<AdminClientPasswordBody>;
    } catch (err) {
      if (err instanceof PayloadTooLargeError) {
        sendJson(res, 413, { error: err.message });
        return;
      }
      sendJson(res, 400, { error: 'Invalid JSON request payload.' });
      return;
    }

    const result = await processAdminSetClientPassword(
      body,
      authResult.user,
      authResult.rawToken,
    );
    sendJson(res, result.status, result.data);
  } catch (err) {
    console.error('admin-client-password error:', sanitizeLogError(err));
    if (!res.headersSent) {
      sendJson(res, 500, { error: 'Internal server error while updating client password.' });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}
