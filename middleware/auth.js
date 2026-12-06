// middleware/auth.js

// Temporary: bypass authentication completely for local testing.
// Every request is treated as the Owner user.

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  next();
}

module.exports = { requireAuth };
