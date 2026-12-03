import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  PayloadTooLargeError,
  authenticateBearerHeader,
  checkRateLimit,
  isOriginAllowed,
  readSafeJsonBody,
  resolveTrustedRequestHost,
  sanitizeLogError,
} from './_lib/apiCore.js';
import {
  processBusinessIntelligenceRequest,
  type BusinessIntelligenceRequest,
} from './_lib/businessUnderstandingEngine.js';

type NodeReq = IncomingMessage & { body?: unknown; method?: string };

const MAX_DOCUMENT_EXTRACTION_PAYLOAD_BYTES = 10 * 1024 * 1024; // 10 MB for base64 PDFs/menu images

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
    if (!authResult.ok) {
      sendJson(res, authResult.status, { error: authResult.error });
      return;
    }

    const forwarded = req.headers['x-forwarded-for'];
    const clientIp =
      (typeof forwarded === 'string' && forwarded.split(',')[0].trim()) ||
      req.socket?.remoteAddress ||
      'unknown';
    const rateKey = authResult.user ? `uid:${authResult.user.uid}` : `ip:${clientIp}`;
    if (!checkRateLimit(`bi:${rateKey}`, 25, 5 * 60 * 1000)) {
      sendJson(res, 429, {
        error: 'Rate limit exceeded for Business Intelligence extraction. Please wait a moment.',
      });
      return;
    }

    let body: Partial<BusinessIntelligenceRequest>;
    try {
      body = (await readSafeJsonBody(
        req,
        MAX_DOCUMENT_EXTRACTION_PAYLOAD_BYTES,
      )) as Partial<BusinessIntelligenceRequest>;
    } catch (err) {
      if (err instanceof PayloadTooLargeError) {
        sendJson(res, 413, {
          error: 'Uploaded document payload exceeds the 10 MB limit. Please upload smaller files.',
        });
        return;
      }
      sendJson(res, 400, { error: 'Invalid JSON request payload.' });
      return;
    }

    const result = await processBusinessIntelligenceRequest(body);
    sendJson(res, result.status, result.data);
  } catch (err) {
    console.error('business-intelligence error:', sanitizeLogError(err));
    if (!res.headersSent) {
      sendJson(res, 500, {
        error: 'Internal server error while analyzing business intelligence.',
      });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}
