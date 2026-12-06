/**
 * BlueRyno Books (Local Office)
 * ------------------------------------------------------------
 * This file boots the Express app, configures security + sessions,
 * wires routes, and initializes the database/models.
 *
 * Design goals:
 * - Runs on ONE office machine
 * - Wife/Owner access via browser on the same Wi-Fi (LAN)
 * - Keep it FREE, SIMPLE, and LOCAL
 */

require("dotenv").config();

const path = require("path");
const fs = require("fs");
const { exec } = require("child_process");
const os = require("os");
const express = require("express");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const session = require("express-session");
const SQLiteStore = require("connect-sqlite3")(session);
const expressLayouts = require("express-ejs-layouts");

// Our models + seed helper
const { sequelize, seedIfRequested } = require("./models");

// LAN-only middleware
const localOnly = require("./middleware/localOnly");
const { requireAuth } = require("./middleware/auth");

// Route modules
const authRoutes = require("./routes/auth.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const expensesRoutes = require("./routes/expenses.routes");
const invoicesRoutes = require("./routes/invoices.routes");
const reportsRoutes = require("./routes/reports.routes");
const payrollRoutes = require("./routes/payroll.routes");
const ownerDrawRoutes = require("./routes/ownerdraw.routes");
const receiptsRoutes = require("./routes/receipts.routes");

const app = express();

const APP_NAME = process.env.APP_NAME || "BlueRyno Books";
const PORT = Number(process.env.PORT || 5000);
const HOST = process.env.HOST || "127.0.0.1";
const AUTO_OPEN = process.env.AUTO_OPEN === "true";
let didAutoOpen = false;
const SESSION_SECRET = process.env.SESSION_SECRET;
const IDLE_SHUTDOWN_MINUTES = Number(process.env.IDLE_SHUTDOWN_MINUTES || 0);
let lastRequestAt = Date.now();

if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
  console.error("❌ Set SESSION_SECRET to at least 32 characters in .env");
  process.exit(1);
}

// Ensure data directory exists (for session SQLite DB, etc.)
const dataDir = path.join(__dirname, "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir);
}

// --- Security headers (safe defaults). Disable HSTS for HTTP-only local network.
app.use(helmet({ hsts: false }));

// --- Parse HTML form bodies + JSON
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// --- Cookies (needed for sessions)
app.use(cookieParser());

// --- LAN-only gate
app.use(localOnly);

// --- Sessions (SQLite-backed, fully local)
app.use(
  session({
    store: new SQLiteStore({
      db: "sessions.sqlite",
      dir: dataDir
    }),
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax"
      // secure: true, // enable if you later set up HTTPS
    }
  })
);

// --- View engine (EJS + layouts)
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(expressLayouts);
app.set("layout", "layout"); // uses views/layout.ejs

// --- Static files
app.use("/public", express.static(path.join(__dirname, "public")));
app.use("/uploads", requireAuth, express.static(path.join(__dirname, "uploads"))); // receipts, etc.

app.use((req, res, next) => {
  res.locals.APP_NAME = APP_NAME;
  res.locals.user = req.session.user || null;
  res.locals.now = new Date().toLocaleString();
  res.locals.todayIso = new Date().toISOString().slice(0, 10);
  // Best-effort LAN URL for phone access
  try {
    const nets = os.networkInterfaces();
    let lanIp = null;
    for (const name of Object.keys(nets)) {
      for (const net of nets[name] || []) {
        if (net.family === "IPv4" && !net.internal) {
          lanIp = net.address;
          break;
        }
      }
      if (lanIp) break;
    }
    res.locals.lanUrl = lanIp ? `http://${lanIp}:${PORT}/login` : null;
  } catch (_) {
    res.locals.lanUrl = null;
  }
  next();
});

app.use((req, _res, next) => {
  lastRequestAt = Date.now();
  next();
});

// --- Routes
app.use("/", authRoutes);
app.use("/", dashboardRoutes);
app.use("/expenses", expensesRoutes);
app.use("/invoices", invoicesRoutes);
app.use("/reports", reportsRoutes);
app.use("/payroll", payrollRoutes);
app.use("/owner-draw", ownerDrawRoutes);
app.use("/receipts", receiptsRoutes);

// --- Basic health page
app.get("/health", (req, res) => {
  res.json({ ok: true, app: APP_NAME });
});

// --- Idle shutdown (no requests)
if (IDLE_SHUTDOWN_MINUTES > 0) {
  setInterval(() => {
    const idleMs = Date.now() - lastRequestAt;
    const limitMs = IDLE_SHUTDOWN_MINUTES * 60 * 1000;
    if (idleMs >= limitMs) {
      console.log(`⏱️  Idle for ${IDLE_SHUTDOWN_MINUTES} minutes. Shutting down.`);
      process.exit(0);
    }
  }, 60 * 1000);
}

// --- Fallback 404 (optional, simple)
app.use((req, res) => {
  res.status(404).send("Not found");
});

// --- Startup (DB connect, sync, seed, then listen)
(async () => {
  try {
    // Connect to DB
    await sequelize.authenticate();
    await sequelize.sync();

    // Seed users + chart of accounts if requested
    // (we pass process.argv so `--seed` works when running `npm run seed`)
    await seedIfRequested(process.argv);

    app.listen(PORT, HOST, () => {
      console.log(`✅ ${APP_NAME} running on http://${HOST}:${PORT}`);
      console.log(`   LAN users will access via your server IP, e.g. http://192.168.1.50:${PORT}`);
      if (AUTO_OPEN && process.env.NODE_ENV !== "production" && !didAutoOpen) {
        const url = `http://localhost:${PORT}/login`;
        const cmd =
          process.platform === "darwin"
            ? `open "${url}"`
            : process.platform === "win32"
            ? `start "" "${url}"`
            : `xdg-open "${url}"`;
        exec(cmd);
        didAutoOpen = true;
      }
    });
  } catch (err) {
    console.error("❌ Failed to start server:", err);
    process.exit(1);
  }
})();
