const crypto = require('crypto');
const { hashPassword } = require('../store/db');

const JWT_TTL_SECONDS = 3600;

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input) {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

/**
 * AuthService (Utility Service - SOA Endpoint #1).
 * Owns user credentials, salted password verification, and JWT issuance/verification.
 */
class AuthService {
  constructor(store, jwtSecret = 'wms-outbound-soa-secret-2026') {
    this.store = store;
    this.jwtSecret = jwtSecret;
  }

  signJwt(payload) {
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const now = Math.floor(Date.now() / 1000);
    const fullPayload = { ...payload, iat: now, exp: now + JWT_TTL_SECONDS };
    const body = base64UrlEncode(JSON.stringify(fullPayload));
    const sig = crypto
      .createHmac('sha256', this.jwtSecret)
      .update(`${header}.${body}`)
      .digest('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
    return `${header}.${body}.${sig}`;
  }

  verifyJwt(token) {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', this.jwtSecret)
      .update(`${header}.${body}`)
      .digest('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    try {
      const payload = JSON.parse(base64UrlDecode(body));
      if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) {
        return null;
      }
      return payload;
    } catch {
      return null;
    }
  }

  /**
   * POST /api/v1/auth/login
   * Status codes: 200, 400, 401
   */
  login({ username, password }) {
    if (!username || !password || String(username).trim() === '' || String(password).trim() === '') {
      return {
        status: 400,
        body: { error: 'Username and password are required.' },
      };
    }

    const { users } = this.store.getAuthSchema();
    const user = users.find((u) => u.username === String(username).trim());
    if (!user) {
      return {
        status: 401,
        body: { error: 'Invalid username or password.' },
      };
    }

    const candidateHash = hashPassword(String(password), user.salt);
    if (candidateHash !== user.passwordHash) {
      return {
        status: 401,
        body: { error: 'Invalid username or password.' },
      };
    }

    const token = this.signJwt({
      sub: user.userId,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
    });

    return {
      status: 200,
      body: {
        token,
        expiresIn: JWT_TTL_SECONDS,
        user: {
          userId: user.userId,
          username: user.username,
          fullName: user.fullName,
          role: user.role,
        },
      },
    };
  }
}

module.exports = { AuthService };
