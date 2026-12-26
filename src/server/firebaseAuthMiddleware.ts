import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify, errors as joseErrors } from 'jose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Official Google public JWK endpoint for Firebase Auth ID tokens.
// jose automatically caches keys, enforces kid lookup, handles rotation,
// and applies cooldown throttling against unknown-kid amplification.
const FIREBASE_JWKS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
);

const FIREBASE_UID_PATTERN = /^[a-zA-Z0-9:_\-]{1,128}$/;

export interface VerifiedFirebaseAuth {
  uid: string;
  emailVerified: boolean;
  signInProvider: string;
}

export interface AuthenticatedRequest extends Request {
  auth?: VerifiedFirebaseAuth;
}

function loadFirebaseProjectId(): string {
  const fromEnv = process.env.FIREBASE_PROJECT_ID?.trim();
  if (fromEnv && /^[a-z0-9\-]{4,64}$/.test(fromEnv)) {
    return fromEnv;
  }

  // Fallback to the public Firebase projectId in firebase-applet-config.json.
  // Never reads or exposes private keys or credentials.
  const configPath = path.resolve(__dirname, '../../firebase-applet-config.json');
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: unknown };
    if (
      typeof parsed.projectId === 'string' &&
      /^[a-z0-9\-]{4,64}$/.test(parsed.projectId)
    ) {
      return parsed.projectId;
    }
  } catch {
    // Handled below by fail-closed empty string check.
  }

  return '';
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

// Cached remote JWKS fetcher with safe rotation cooldown.
const firebaseJwks = createRemoteJWKSet(FIREBASE_JWKS_URL, {
  cacheMaxAge: 60 * 60 * 1000, // 1 hour
  cooldownDuration: 30 * 1000, // 30s cooldown on unknown kid
  timeoutDuration: 5 * 1000,
});

export function isFirebaseAuthVerifierConfigured(): boolean {
  return Boolean(FIREBASE_PROJECT_ID);
}

/**
 * Cryptographically verifies a Firebase ID token against Google's official
 * rotating public JWKs and validates all required Firebase Auth claims:
 *   - Strict algorithm allowlist: RS256 only
 *   - Signature verified against Google's public JWK set
 *   - exp: not expired (with 5s clock tolerance)
 *   - iss: strictly https://securetoken.google.com/<projectId>
 *   - aud: strictly <projectId>
 *   - iat & auth_time: numeric timestamps not in the future
 *   - sub: valid non-empty Firebase UID
 *
 * NOTE: Stateless verification cannot check server-side token revocation
 * (which requires firebase-admin service-account credentials).
 * Revoked tokens expire naturally within Firebase's 1-hour ID-token TTL.
 */
export async function verifyFirebaseIdToken(
  token: string,
  options?: { projectId?: string; jwks?: ReturnType<typeof createRemoteJWKSet> }
): Promise<VerifiedFirebaseAuth> {
  const projectId = options?.projectId || FIREBASE_PROJECT_ID;
  if (!projectId) {
    throw new Error('FIREBASE_PROJECT_ID_MISSING');
  }

  const trimmed = token.trim();
  if (!trimmed || trimmed.length > 8192) {
    throw new Error('TOKEN_MALFORMED');
  }

  // Reject tokens that are not 3-segment compact JWS strings before crypto work
  if (trimmed.split('.').length !== 3) {
    throw new Error('TOKEN_MALFORMED');
  }

  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  const keySet = options?.jwks || firebaseJwks;

  const { payload } = await jwtVerify(trimmed, keySet, {
    algorithms: ['RS256'],
    issuer: expectedIssuer,
    audience: projectId,
    clockTolerance: 5,
    requiredClaims: ['exp', 'iat', 'sub', 'aud', 'iss'],
  });

  const nowSec = Math.floor(Date.now() / 1000);

  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 5) {
    throw new Error('TOKEN_INVALID_IAT');
  }

  const authTime = payload.auth_time;
  if (typeof authTime !== 'number' || authTime > nowSec + 5) {
    throw new Error('TOKEN_INVALID_AUTH_TIME');
  }

  if (
    typeof payload.sub !== 'string' ||
    !FIREBASE_UID_PATTERN.test(payload.sub)
  ) {
    throw new Error('TOKEN_INVALID_SUB');
  }

  const emailVerified = payload.email_verified === true;
  const firebaseClaim = payload.firebase as
    | { sign_in_provider?: unknown }
    | undefined;
  const signInProvider =
    typeof firebaseClaim?.sign_in_provider === 'string'
      ? firebaseClaim.sign_in_provider.slice(0, 64)
      : 'unknown';

  // Intentionally omit raw email and token from the verified auth context
  // to minimize PII retention in request memory and accidental logging.
  return {
    uid: payload.sub,
    emailVerified,
    signInProvider,
  };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;
  const match = /^Bearer\s+([^\s]+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

export function createFirebaseAuthMiddleware(options?: {
  requireVerifiedEmail?: boolean;
}) {
  const requireVerifiedEmail = options?.requireVerifiedEmail === true;

  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) => {
    if (!FIREBASE_PROJECT_ID) {
      return res.status(503).json({
        code: 'AUTH_NOT_CONFIGURED',
        error: 'Authentication verification is temporarily unavailable.',
      });
    }

    const token = extractBearerToken(req);
    if (!token) {
      res.setHeader('WWW-Authenticate', 'Bearer realm="unsaid-api"');
      return res.status(401).json({
        code: 'AUTH_REQUIRED',
        error: 'Please sign in to access this service.',
      });
    }

    try {
      const verified = await verifyFirebaseIdToken(token);

      if (requireVerifiedEmail && !verified.emailVerified) {
        return res.status(403).json({
          code: 'EMAIL_NOT_VERIFIED',
          error: 'Please verify your account email before using AI features.',
        });
      }

      req.auth = verified;
      return next();
    } catch (err) {
      if (err instanceof joseErrors.JWTExpired) {
        res.setHeader(
          'WWW-Authenticate',
          'Bearer realm="unsaid-api", error="invalid_token"'
        );
        return res.status(401).json({
          code: 'TOKEN_EXPIRED',
          error: 'Your session expired. Please refresh and try again.',
        });
      }

      if (
        err instanceof joseErrors.JWSSignatureVerificationFailed ||
        err instanceof joseErrors.JWTClaimValidationFailed ||
        err instanceof joseErrors.JWSInvalid ||
        err instanceof joseErrors.JWTInvalid ||
        err instanceof joseErrors.JWKSNoMatchingKey ||
        err instanceof joseErrors.JOSEAlgNotAllowed
      ) {
        res.setHeader(
          'WWW-Authenticate',
          'Bearer realm="unsaid-api", error="invalid_token"'
        );
        return res.status(401).json({
          code: 'INVALID_TOKEN',
          error: 'Invalid authentication credentials.',
        });
      }

      if (
        err instanceof Error &&
        (err.message === 'TOKEN_MALFORMED' ||
          err.message === 'TOKEN_INVALID_IAT' ||
          err.message === 'TOKEN_INVALID_AUTH_TIME' ||
          err.message === 'TOKEN_INVALID_SUB')
      ) {
        res.setHeader(
          'WWW-Authenticate',
          'Bearer realm="unsaid-api", error="invalid_token"'
        );
        return res.status(401).json({
          code: 'INVALID_TOKEN',
          error: 'Invalid authentication credentials.',
        });
      }

      // Upstream JWKS fetch failure or unexpected error: fail closed without leaking details.
      return res.status(503).json({
        code: 'AUTH_VERIFY_UNAVAILABLE',
        error:
          'Unable to verify your session right now. Please try again shortly.',
      });
    }
  };
}

export const requireFirebaseAuth = createFirebaseAuthMiddleware({
  requireVerifiedEmail: false,
});

export const requireVerifiedFirebaseAuth = createFirebaseAuthMiddleware({
  requireVerifiedEmail: true,
});
