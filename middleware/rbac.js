/**
 * Role-based access control (RBAC)
 * -------------------------------
 * Simple roles for 2-user office:
 * - OWNER: full access
 * - ADMIN: full access (wife can be ADMIN)
 * - VIEWER: read-only (optional later)
 */

// middleware/rbac.js

function requireRole(roles) {
  return (req, res, next) => {
    if (!req.session.user) {
      return res.redirect("/login");
    }
    
    const userRole = req.session.user.role;
    if (roles.includes(userRole) || userRole === "OWNER") {
      return next();
    }
    
    res.status(403).send("Forbidden: Insufficient permissions");
  };
}

module.exports = { requireRole };
