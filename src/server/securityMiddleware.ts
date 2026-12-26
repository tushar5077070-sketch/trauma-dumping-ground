import cors from 'cors';
import helmet from 'helmet';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedRequest } from './firebaseAuthMiddleware.ts';

const IS_PROD = process.env.NODE_ENV === 'production';

function normalizeOrigin(raw: string | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'MY_APP_URL') return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

function buildStaticAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();

  const appOrigin = normalizeOrigin(process.env.APP_URL);
  if (appOrigin) allowed.add(appOrigin);

  const extraOrigins = process.env.ALLOWED_ORIGINS;
  if (extraOrigins) {
    for (const part of extraOrigins.split(',')) {
      const normalized = normalizeOrigin(part);
      if (normalized) allowed.add(normalized);
    }
  }

  if (!IS_PROD) {
    allowed.add('http://localhost:3000');
    allowed.add('http://127.0.0.1:3000');
  }

  return allowed;
}

function getRequestOwnOrigin(req: Request): string | null {
  const rawHost =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0]
      : undefined) || req.headers.host;

  if (!rawHost || typeof rawHost !== 'string') return null;
  const cleanHost = rawHost.trim().toLowerCase();
  if (!/^[a-z0-9.\-:]+$/.test(cleanHost)) return null;

  const rawProto =
    typeof req.headers['x-forwarded-proto'] === 'string'
      ? req.headers['x-forwarded-proto'].split(',')[0].trim().toLowerCase()
      : req.protocol;
  const proto = rawProto === 'https' ? 'https' : 'http';
  return normalizeOrigin(`${proto}://${cleanHost}`);
}

export function buildCorsMiddleware() {
  const staticAllowed = buildStaticAllowedOrigins();

  return (req: Request, res: Response, next: NextFunction) => {
    const ownOrigin = getRequestOwnOrigin(req);

    const delegate = cors({
      origin: (origin, callback) => {
        // Non-browser or same-origin requests without an Origin header pass through
        // (protected API routes still strictly require a verified Firebase Bearer token).
        if (!origin) {
          return callback(null, false);
        }

        const normalized = normalizeOrigin(origin);
        if (!normalized) {
          return callback(new Error('CORS_ORIGIN_DENIED'));
        }

        if (staticAllowed.has(normalized) || (ownOrigin && normalized === ownOrigin)) {
          return callback(null, true);
        }

        return callback(new Error('CORS_ORIGIN_DENIED'));
      },
      // Bearer tokens are sent via Authorization header, never cookies.
      credentials: false,
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
      optionsSuccessStatus: 204,
    });

    delegate(req, res, (err: unknown) => {
      if (err) {
        return res.status(403).json({
          code: 'CORS_ORIGIN_DENIED',
          error: 'Cross-origin request denied.',
        });
      }
      return next();
    });
  };
}

export function buildHelmetMiddleware() {
  return helmet({
    // Keep preview/iframe rendering functional while blocking object/base hijacks.
    frameguard: false,
    // Firebase Auth signInWithPopup requires popups to stay accessible across origins.
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    hsts: IS_PROD
      ? {
          maxAge: 15552000, // 180 days
          includeSubDomains: true,
        }
      : false,
    contentSecurityPolicy: IS_PROD
      ? {
          directives: {
            defaultSrc: ["'self'"],
            baseUri: ["'self'"],
            objectSrc: ["'none'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
            imgSrc: ["'self'", 'data:', 'blob:', 'https://*.googleusercontent.com'],
            connectSrc: [
              "'self'",
              'https://*.googleapis.com',
              'https://*.firebaseio.com',
              'https://identitytoolkit.googleapis.com',
              'https://securetoken.googleapis.com',
              'https://firestore.googleapis.com',
            ],
            frameSrc: ["'self'", 'https://*.firebaseapp.com', 'https://accounts.google.com'],
            mediaSrc: ["'self'", 'blob:', 'data:'],
          },
        }
      : false,
  });
}

function safeIpKey(req: Request): string {
  return ipKeyGenerator(req.ip || req.socket.remoteAddress || '0.0.0.0');
}

function userOrIpKey(req: AuthenticatedRequest): string {
  if (req.auth?.uid) {
    return `uid:${req.auth.uid}`;
  }
  return `ip:${safeIpKey(req)}`;
}

// 1. Global per-IP limiter across all /api/* routes (protects auth + status)
export const globalApiIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `global:${safeIpKey(req)}`,
  message: {
    code: 'RATE_LIMITED_IP',
    error: 'Too many requests from this network. Please wait a few minutes and try again.',
  },
});

// 2. Per-IP limiter specifically counting failed auth attempts (401/403)
export const authFailureIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.statusCode < 400,
  keyGenerator: (req) => `authfail:${safeIpKey(req)}`,
  message: {
    code: 'TOO_MANY_AUTH_FAILURES',
    error: 'Too many unsuccessful authentication attempts. Please try again later.',
  },
});

// 3. Per-user limiter for standard AI / safety routes
export const userStandardAiLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  limit: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `std:${userOrIpKey(req as AuthenticatedRequest)}`,
  message: {
    code: 'RATE_LIMITED_USER',
    error: 'You have reached the temporary request limit. Please pause briefly and try again.',
  },
});

// 4. Per-user limiter for heavier Gemini AI routes (listener chat, reflections, themes)
export const userHeavyAiLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `heavy:${userOrIpKey(req as AuthenticatedRequest)}`,
  message: {
    code: 'RATE_LIMITED_AI',
    error: 'You are sending AI requests quickly. Please take a brief pause and try again.',
  },
});

// 5. Strict per-user limiter for audio transcription
export const userTranscribeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `transcribe:${userOrIpKey(req as AuthenticatedRequest)}`,
  message: {
    code: 'RATE_LIMITED_TRANSCRIBE',
    error: 'Voice transcription limit reached for now. Please wait a few minutes before recording again.',
  },
});

// 6. Per-user limiter for public content moderation calls
export const userModerationLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `mod:${userOrIpKey(req as AuthenticatedRequest)}`,
  message: {
    code: 'RATE_LIMITED_MODERATION',
    error: 'Please wait a moment before submitting more content for safety review.',
  },
});

// 7. In-memory 24-hour per-user Gemini request budget circuit breaker.
// Helps guard Gemini API quota against sustained single-account abuse.
// Note: resets on server restart and is per-instance in multi-instance deployments.
const DEFAULT_DAILY_AI_QUOTA = 200;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_TRACKED_USERS = 10000;

interface QuotaBucket {
  count: number;
  resetAt: number;
}

const dailyQuotaMap = new Map<string, QuotaBucket>();
let lastPruneAt = Date.now();

function getDailyQuotaLimit(): number {
  const parsed = Number(process.env.DAILY_AI_QUOTA_PER_USER);
  if (Number.isInteger(parsed) && parsed >= 10 && parsed <= 5000) {
    return parsed;
  }
  return DEFAULT_DAILY_AI_QUOTA;
}

function pruneExpiredBuckets(now: number) {
  if (now - lastPruneAt < 5 * 60 * 1000 && dailyQuotaMap.size < MAX_TRACKED_USERS) {
    return;
  }
  lastPruneAt = now;
  for (const [key, bucket] of dailyQuotaMap) {
    if (bucket.resetAt <= now) {
      dailyQuotaMap.delete(key);
    }
  }
  // If still oversized under heavy churn, evict oldest entries.
  if (dailyQuotaMap.size > MAX_TRACKED_USERS) {
    const excess = dailyQuotaMap.size - MAX_TRACKED_USERS;
    const keys = dailyQuotaMap.keys();
    for (let i = 0; i < excess; i++) {
      const k = keys.next().value;
      if (k !== undefined) dailyQuotaMap.delete(k);
    }
  }
}

export function dailyGeminiQuotaGuard(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const key = userOrIpKey(req);
  const now = Date.now();
  const limit = getDailyQuotaLimit();
  pruneExpiredBuckets(now);

  const existing = dailyQuotaMap.get(key);
  if (!existing || existing.resetAt <= now) {
    dailyQuotaMap.set(key, { count: 1, resetAt: now + DAY_MS });
    return next();
  }

  if (existing.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    return res.status(429).json({
      code: 'DAILY_AI_QUOTA_EXCEEDED',
      error:
        'You have reached your daily AI usage limit. Please try again tomorrow.',
    });
  }

  existing.count += 1;
  return next();
}

export function apiErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
) {
  if (res.headersSent) {
    return next(err);
  }

  const errObj = err as { type?: string; status?: number; name?: string } | undefined;

  if (errObj?.type === 'entity.too.large' || errObj?.status === 413) {
    return res.status(413).json({
      code: 'PAYLOAD_TOO_LARGE',
      error: 'The request payload is too large for this endpoint.',
    });
  }

  if (err instanceof SyntaxError && errObj?.status === 400) {
    return res.status(400).json({
      code: 'INVALID_JSON',
      error: 'Malformed JSON request body.',
    });
  }

  if (err instanceof Error && err.message === 'CORS_ORIGIN_DENIED') {
    return res.status(403).json({
      code: 'CORS_ORIGIN_DENIED',
      error: 'Cross-origin request denied.',
    });
  }

  // Log only a redacted error name/status, never bodies, tokens, or emails.
  console.error('Unhandled API error:', errObj?.name || 'Error');
  return res.status(500).json({
    code: 'INTERNAL_SERVER_ERROR',
    error: 'Something went wrong while processing your request.',
  });
}
