// routes/reports.routes.js

const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { sequelize, AuditLog, User } = require("../models");

const { requireRole } = require("../middleware/rbac");

const router = express.Router();

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

function getPresetRange(preset) {
  const today = new Date();
  if (preset === "this-month") {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    return { from: isoDate(start), to: isoDate(today) };
  }
  if (preset === "last-month") {
    const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const end = new Date(today.getFullYear(), today.getMonth(), 0);
    return { from: isoDate(start), to: isoDate(end) };
  }
  if (preset === "this-year") {
    const start = new Date(today.getFullYear(), 0, 1);
    return { from: isoDate(start), to: isoDate(today) };
  }
  if (preset === "last-year") {
    const start = new Date(today.getFullYear() - 1, 0, 1);
    const end = new Date(today.getFullYear() - 1, 11, 31);
    return { from: isoDate(start), to: isoDate(end) };
  }
  return null;
}

function getAsOfPreset(preset) {
  const today = new Date();
  if (preset === "today") return isoDate(today);
  if (preset === "end-last-month") {
    const end = new Date(today.getFullYear(), today.getMonth(), 0);
    return isoDate(end);
  }
  if (preset === "end-last-year") {
    const end = new Date(today.getFullYear() - 1, 11, 31);
    return isoDate(end);
  }
  return null;
}

router.get("/audit-log", requireAuth, requireRole(["OWNER"]), async (req, res) => {
  const logs = await AuditLog.findAll({
    include: [{ model: User, attributes: ['name', 'email'] }],
    order: [['createdAt', 'DESC']],
    limit: 100
  });
  res.render("reports/audit_log", { logs });
});

/**
 * Profit & Loss (P&L)
 * -------------------
 * For a date range:
 * - Income accounts: net = credits - debits
 * - Expense accounts: net = debits - credits
 */
router.get("/pnl", requireAuth, async (req, res) => {
  const preset = req.query.preset;
  const presetRange = preset ? getPresetRange(preset) : null;
  const from = (presetRange && presetRange.from) || req.query.from || "2000-01-01";
  const to = (presetRange && presetRange.to) || req.query.to || "2999-12-31";

  const [rows] = await sequelize.query(
    `
    SELECT
      a.type as accountType,
      a.code as accountCode,
      a.name as accountName,
      SUM(tl.debit) as totalDebit,
      SUM(tl.credit) as totalCredit
    FROM TransactionLines tl
    JOIN Accounts a ON a.id = tl.accountId
    JOIN Transactions t ON t.id = tl.transactionId
    WHERE t.txnDate BETWEEN :from AND :to
      AND a.type IN ('INCOME', 'EXPENSE')
    GROUP BY a.type, a.code, a.name
    ORDER BY a.type, a.code
    `,
    { replacements: { from, to } }
  );

  let incomeTotal = 0;
  let expenseTotal = 0;

  const lines = rows.map(r => {
    const debit = Number(r.totalDebit || 0);
    const credit = Number(r.totalCredit || 0);

    // Net logic:
    // - Income increases with credits
    // - Expense increases with debits
    const net =
      r.accountType === "INCOME" ? (credit - debit) : (debit - credit);

    if (r.accountType === "INCOME") incomeTotal += net;
    if (r.accountType === "EXPENSE") expenseTotal += net;

    return { ...r, net };
  });

  const profit = incomeTotal - expenseTotal;

  res.render("reports/pnl", { from, to, lines, incomeTotal, expenseTotal, profit });
});

/**
 * Balance Sheet
 * -------------
 * As of a single date:
 * - Asset accounts: balance = debits - credits
 * - Liability/Equity accounts: balance = credits - debits
 *
 * NOTE:
 * - This is a simple balance sheet view.
 * - It shows account balances as of the date; it does NOT (yet) roll net income
 *   into retained earnings like a full closing process would.
 */
router.get("/balance-sheet", requireAuth, async (req, res) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const preset = req.query.preset;
  const presetAsOf = preset ? getAsOfPreset(preset) : null;
  const asOf = presetAsOf || req.query.asOf || todayIso;

  const [rows] = await sequelize.query(
    `
    SELECT
      a.type as accountType,
      a.code as accountCode,
      a.name as accountName,
      SUM(tl.debit) as totalDebit,
      SUM(tl.credit) as totalCredit
    FROM TransactionLines tl
    JOIN Accounts a ON a.id = tl.accountId
    JOIN Transactions t ON t.id = tl.transactionId
    WHERE t.txnDate <= :asOf
      AND a.type IN ('ASSET', 'LIABILITY', 'EQUITY')
    GROUP BY a.type, a.code, a.name
    ORDER BY a.type, a.code
    `,
    { replacements: { asOf } }
  );

  const assetLines = [];
  const liabilityLines = [];
  const equityLines = [];

  let assetsTotal = 0;
  let liabilitiesTotal = 0;
  let equityTotal = 0;

  rows.forEach(r => {
    const debit = Number(r.totalDebit || 0);
    const credit = Number(r.totalCredit || 0);

    let balance = 0;

    if (r.accountType === "ASSET") {
      balance = debit - credit; // normal debit balance
      assetsTotal += balance;
    } else if (r.accountType === "LIABILITY" || r.accountType === "EQUITY") {
      balance = credit - debit; // normal credit balance
      if (r.accountType === "LIABILITY") liabilitiesTotal += balance;
      if (r.accountType === "EQUITY") equityTotal += balance;
    }

    const line = { ...r, balance };

    if (r.accountType === "ASSET") assetLines.push(line);
    if (r.accountType === "LIABILITY") liabilityLines.push(line);
    if (r.accountType === "EQUITY") equityLines.push(line);
  });

  const totalLiabEquity = liabilitiesTotal + equityTotal;

  res.render("reports/balance_sheet", {
    asOf,
    assetLines,
    liabilityLines,
    equityLines,
    assetsTotal,
    liabilitiesTotal,
    equityTotal,
    totalLiabEquity
  });
});

module.exports = router;
