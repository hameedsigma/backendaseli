// middleware/rbac.js — role guard (dipasang setelah requireAuth)

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Token tidak ditemukan',
        data: { code: 'AUTH_MISSING' },
        meta: null,
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak untuk peran Anda',
        data: { code: 'FORBIDDEN_ROLE' },
        meta: null,
      });
    }
    return next();
  };
}
