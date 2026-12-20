// backend/src/middleware/auth.js
// Production JWT Authentication, Role-Based Access Control, and Tenant Isolation

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'Secure_Jwt_Token_Secret_Keys';
const JWT_ISSUER = process.env.JWT_ISSUER || 'evegah.com';
const JWT_AUDIENCE = process.env.JWT_AUDIENCE || 'evegah-api';

/**
 * Sign a standardized JWT for an authenticated user session
 */
function signToken(user) {
  const payload = {
    sub: String(user.id),
    userId: user.id,
    email: user.email,
    role: user.role,
    evegahRole: user.evegahRole || 'employee',
    franchiseId: user.franchise_id || user.franchiseId || null,
    zone: user.zone || null,
    mobile: user.mobile || null,
  };

  return jwt.sign(payload, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

/**
 * Express Middleware: Authenticate Request via Bearer JWT
 * Rejects missing, expired, forged, or improperly signed tokens.
 * Strictly derives req.user, req.userId, req.userRole, req.franchiseId from verified claims.
 * Allows internal system API key when designated for trusted server-to-server microservices.
 */
function authenticate(req, res, next) {
  const authHeader = req.headers['authorization'];
  const internalApiKey = req.headers['x-api-key'];

  // Server-to-server internal service key authorization (only when explicitly configured via env)
  const trustedInternalKey = process.env.INTERNAL_API_KEY;
  if (trustedInternalKey && internalApiKey && internalApiKey === trustedInternalKey) {
    req.user = {
      userId: 'system',
      role: 'Super Admin',
      evegahRole: 'super_admin',
      isInternalService: true,
    };
    req.userId = 'system';
    req.userRole = 'Super Admin';
    req.franchiseId = null;
    return next();
  }

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      status: 'error',
      code: 'UNAUTHORIZED',
      message: 'Authentication required. Missing or malformed Bearer token.',
    });
  }

  const token = authHeader.slice(7).trim();

  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    // Populate authoritative context on the request
    req.user = decoded;
    req.userId = decoded.userId || decoded.sub;
    req.userRole = decoded.role || decoded.evegahRole;
    req.franchiseId = decoded.franchiseId || null;
    req.userZone = decoded.zone || null;

    next();
  } catch (err) {
    const isExpired = err.name === 'TokenExpiredError';
    return res.status(401).json({
      status: 'error',
      code: isExpired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
      message: isExpired ? 'Session expired. Please log in again.' : 'Invalid authentication token.',
    });
  }
}

/**
 * Express Middleware: Require Specific Role(s)
 * Must be preceded by authenticate middleware.
 */
function requireRoles(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map((r) => r.toLowerCase().replace(/[\s_-]+/g, ''));

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        status: 'error',
        code: 'UNAUTHORIZED',
        message: 'Authentication required.',
      });
    }

    // Super Admin / Platform Admin have universal access
    const userRoleStr = (req.userRole || req.user.role || req.user.evegahRole || '').toLowerCase().replace(/[\s_-]+/g, '');
    if (userRoleStr.includes('superadmin') || userRoleStr.includes('platformadmin') || req.user.isInternalService) {
      return next();
    }

    const hasRole = normalizedAllowed.some((role) => userRoleStr.includes(role));
    if (!hasRole) {
      return res.status(403).json({
        status: 'error',
        code: 'FORBIDDEN',
        message: 'Forbidden: Insufficient privileges for this action.',
      });
    }

    next();
  };
}

/**
 * Express Middleware: Enforce Franchise/Tenant Scope Isolation
 * Ensures users assigned to Franchise A cannot access or mutate Franchise B resources.
 * Super Admins bypass tenant restriction.
 */
function enforceTenantScope(paramName = 'franchise_id') {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ status: 'error', message: 'Authentication required.' });
    }

    const userRoleStr = (req.userRole || '').toLowerCase().replace(/[\s_-]+/g, '');
    if (userRoleStr.includes('superadmin') || userRoleStr.includes('platformadmin') || req.user.isInternalService) {
      return next();
    }

    // If the authenticated user has an assigned franchise, enforce match
    const userFranchise = req.franchiseId || req.user.franchiseId;
    if (!userFranchise) {
      // User has no franchise constraint, proceed
      return next();
    }

    const requestedFranchise =
      req.params[paramName] ||
      req.body[paramName] ||
      req.query[paramName] ||
      req.params.id ||
      null;

    if (requestedFranchise && String(requestedFranchise) !== String(userFranchise)) {
      return res.status(403).json({
        status: 'error',
        code: 'TENANT_MISMATCH',
        message: 'Forbidden: Cross-tenant access denied. You can only access your assigned franchise.',
      });
    }

    // Override or inject the authoritative franchiseId into the request
    req.scopedFranchiseId = userFranchise;
    next();
  };
}

module.exports = {
  signToken,
  authenticate,
  requireRoles,
  enforceTenantScope,
  JWT_SECRET,
  JWT_ISSUER,
  JWT_AUDIENCE,
};
