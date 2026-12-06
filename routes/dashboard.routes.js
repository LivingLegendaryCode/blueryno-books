// routes/dashboard.routes.js

const express = require("express");
const path = require("path");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { createBackup } = require("../services/backupService");
const {
  Expense,
  Vendor,
  Invoice,
  Customer,
  Paystub,
  Employee,
  OwnerDraw,
  Payment,
  Account,
  Transaction,
  TransactionLine,
  AuditLog,
  sequelize
} = require("../models");
const { Op } = require("sequelize");

const router = express.Router();

// Landing Page (Public)
router.get("/", async (req, res) => {
  if (req.session.user) {
    return res.redirect("/dashboard");
  }
  res.redirect("/login");
});

/**
 * Dashboard
 * ---------
 * - Shows current month Income, Expenses, Profit
 * - Lists recent Expenses, Invoices, and Payroll
 */
router.get("/dashboard", requireAuth, async (req, res) => {
  const backupFile = req.query.backup || null;
  const exportJson = req.query.exportJson || null;
  // Current month date range
  const today = new Date();
  const to = today.toISOString().slice(0, 10);
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const from = startOfMonth.toISOString().slice(0, 10);

  // Income & Expenses for current month (summary)
  const [summaryRows] = await sequelize.query(
    `
    SELECT
      a.type as accountType,
      SUM(CASE WHEN a.type = 'INCOME' THEN tl.credit - tl.debit ELSE 0 END) as totalIncome,
      SUM(CASE WHEN a.type = 'EXPENSE' THEN tl.debit - tl.credit ELSE 0 END) as totalExpenses
    FROM TransactionLines tl
    JOIN Accounts a ON a.id = tl.accountId
    JOIN Transactions t ON t.id = tl.transactionId
    WHERE t.txnDate BETWEEN :from AND :to
      AND a.type IN ('INCOME', 'EXPENSE')
    GROUP BY a.type
  `,
    { replacements: { from, to } }
  );

  // The above query groups by type, so we massage it into totals
  let incomeThisMonth = 0;
  let expensesThisMonth = 0;

  (summaryRows || []).forEach(r => {
    if (r.accountType === "INCOME") {
      incomeThisMonth += Number(r.totalIncome || 0);
    }
    if (r.accountType === "EXPENSE") {
      expensesThisMonth += Number(r.totalExpenses || 0);
    }
  });

  const profitThisMonth = incomeThisMonth - expensesThisMonth;

  // Recent activity
  const recentExpenses = await Expense.findAll({
    include: [Vendor],
    order: [["expenseDate", "DESC"]],
    limit: 5
  });

  const recentInvoices = await Invoice.findAll({
    include: [Customer],
    order: [["issuedDate", "DESC"]],
    limit: 5
  });

  const recentPaystubs = await Paystub.findAll({
    include: [Employee],
    order: [["payDate", "DESC"]],
    limit: 5
  });

  // Unpaid invoices summary
  // "Unpaid" = any invoice with status != 'PAID'
  const unpaidInvoices = await Invoice.findAll({
    where: {
      status: {
        [Op.ne]: "PAID"
      }
    },
    include: [Customer]
  });

  let totalUnpaid = 0;
  const customerTotals = {};

  unpaidInvoices.forEach(inv => {
    const amt = Number(inv.amount || 0);
    totalUnpaid += amt;

    const name = inv.Customer ? inv.Customer.name : "Unknown Customer";

    if (!customerTotals[name]) {
      customerTotals[name] = 0;
    }
    customerTotals[name] += amt;
  });

  const unpaidByCustomer = Object.entries(customerTotals)
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5); // top 5 customers by unpaid balance

  // Overdue invoices (due date before today, not paid)
  const overdueInvoices = await Invoice.findAll({
    where: {
      status: {
        [Op.ne]: "PAID"
      },
      dueDate: {
        [Op.lt]: to
      }
    },
    include: [Customer],
    order: [["dueDate", "ASC"]],
    limit: 5
  });

  const overdueTotal = overdueInvoices.reduce((sum, inv) => sum + Number(inv.amount || 0), 0);

  res.render("dashboard/index", {
    from,
    to,
    incomeThisMonth,
    expensesThisMonth,
    profitThisMonth,
    recentExpenses,
    recentInvoices,
    recentPaystubs,
    totalUnpaid,
    unpaidByCustomer,
    overdueTotal,
    overdueInvoices,
    backupFile,
    exportJson,
    receipt: req.query.receipt,
    receiptError: req.query.receiptError
  });
});

// Create a local SQLite backup (Owner/Admin only)
router.post("/backup", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  try {
    const storagePath = sequelize.options.storage;
    const result = await createBackup(storagePath);
    if (result.skipped) {
      return res.redirect("/dashboard?backup=already_today");
    }
    res.redirect(`/dashboard?backup=${encodeURIComponent(result.fileName)}`);
  } catch (err) {
    console.error("Backup failed:", err);
    res.status(500).send("Backup failed");
  }
});

// Export all data to a single JSON file (Owner/Admin only)
router.post("/export-json", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  try {
    const exportDir = path.resolve("./data/exports");
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }

    const now = new Date();
    const stamp = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0")
    ].join("-") + "_" + [
      String(now.getHours()).padStart(2, "0"),
      String(now.getMinutes()).padStart(2, "0"),
      String(now.getSeconds()).padStart(2, "0")
    ].join("-");

    const data = {
      exportedAt: now.toISOString(),
      expenses: await Expense.findAll({ include: [Vendor] }),
      invoices: await Invoice.findAll({ include: [Customer] }),
      payments: await Payment.findAll(),
      ownerDraws: await OwnerDraw.findAll(),
      paystubs: await Paystub.findAll({ include: [Employee] }),
      employees: await Employee.findAll(),
      vendors: await Vendor.findAll(),
      customers: await Customer.findAll(),
      accounts: await Account.findAll(),
      transactions: await Transaction.findAll({ include: [TransactionLine] }),
      auditLogs: await AuditLog.findAll()
    };

    const fileName = `bluaryno-export-${stamp}.json`;
    const filePath = path.join(exportDir, fileName);
    await fs.promises.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");

    res.redirect(`/dashboard?exportJson=${encodeURIComponent(fileName)}`);
  } catch (err) {
    console.error("JSON export failed:", err);
    res.status(500).send("Export failed");
  }
});

// Export data to CSV files (Owner/Admin only)

module.exports = router;
