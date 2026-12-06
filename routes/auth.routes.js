// routes/auth.routes.js

const express = require("express");
const bcrypt = require("bcryptjs");
const { User, AuditLog } = require("../models");
const { createBackup } = require("../services/backupService");
const { sequelize } = require("../models");

const router = express.Router();

function isLocalRequest(req) {
  const ip = req.socket.remoteAddress || '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

router.get("/login", (req, res) => {
  res.render("auth/login", { error: null });
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ where: { email } });
    if (user && await bcrypt.compare(password, user.passwordHash)) {
      req.session.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      };

      await AuditLog.create({
        userId: user.id,
        action: "LOGIN",
        entity: "USER",
        entityId: user.id,
        details: `User logged in: ${user.email}`
      });

      return res.redirect("/dashboard");
    }
    res.render("auth/login", { error: "Invalid email or password" });
  } catch (err) {
    console.error("Login error:", err);
    res.render("auth/login", { error: "An error occurred" });
  }
});

router.post("/logout", async (req, res) => {
  if (req.session.user) {
    await AuditLog.create({
      userId: req.session.user.id,
      action: "LOGOUT",
      entity: "USER",
      entityId: req.session.user.id,
      details: `User logged out: ${req.session.user.email}`
    });
  }
  try {
    if (req.body.backupBeforeLogout === "on") {
      await createBackup(sequelize.options.storage, { dailyOnly: true });
    }
  } catch (err) {
    console.error("Backup on logout failed:", err);
  }
  req.session.destroy(() => {
    res.redirect("/login");
  });
});

// View shutdown page (for refresh/back)
router.get("/shutdown", (req, res) => {
  const stoppedAt = new Date().toLocaleString();
  res.render("auth/shutdown", { stoppedAt, mode: "stopped" });
});

// Stop the server (local machine only)
router.post("/shutdown", (req, res) => {
  if (!req.session.user || !isLocalRequest(req)) {
    return res.status(403).send("Forbidden");
  }
  const stoppedAt = new Date().toLocaleString();
  res.render("auth/shutdown", { stoppedAt, mode: "stopping" });
  setTimeout(() => process.exit(0), 4000);
});

module.exports = router;
