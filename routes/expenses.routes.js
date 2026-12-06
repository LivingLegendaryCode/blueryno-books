// routes/expenses.routes.js

const express = require("express");
const fs = require("fs");
const path = require("path");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const {
  Expense,
  Vendor,
  Attachment,
  AuditLog,
  Transaction
} = require("../models");
const ledger = require("../services/ledgerService");

const router = express.Router();

async function removeAttachments(expenseId) {
  await Attachment.destroy({ where: { expenseId } });
}

// List all expenses
router.get("/", requireAuth, async (req, res) => {
  const expenses = await Expense.findAll({
    include: [Vendor],
    order: [["expenseDate", "DESC"]]
  });
  res.render("expenses/list", { expenses });
});

// New expense form
router.get("/new", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  res.render("expenses/new", { error: null });
});

// Create new expense + ledger entry
router.post("/", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  try {
    const vendorName = (req.body.vendorName || req.body.vendor || "").trim();
    const { expenseDate, amount, description } = req.body;

    if (!vendorName) {
      console.log("Expense create missing vendorName. Body:", req.body);
      return res.render("expenses/new", {
        error: "Vendor name is required (server did not receive vendorName)"
      });
    }

    let vendor = await Vendor.findOne({ where: { name: vendorName } });
    if (!vendor) {
      vendor = await Vendor.create({ name: vendorName });
    }

    const expense = await Expense.create({
      vendorId: vendor.id,
      expenseDate,
      amount,
      description
    });

    await ledger.recordPaidExpense({
      expenseId: expense.id,
      date: expenseDate,
      amount: Number(amount),
      memo: description || `Expense with ${vendor.name}`
    });

    await AuditLog.create({
      userId: req.session.user.id,
      action: "CREATE",
      entity: "EXPENSE",
      entityId: expense.id,
      details: `Expense $${amount} with ${vendor.name} on ${expenseDate}`
    });

    res.redirect("/expenses");
  } catch (err) {
    console.error("Expense creation error:", err);
    res.render("expenses/new", { error: "Failed to create expense" });
  }
});

// Edit expense form
router.get("/:id/edit", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const expense = await Expense.findByPk(req.params.id, {
    include: [Vendor, Attachment]
  });
  if (!expense) return res.status(404).send("Expense not found");

  res.render("expenses/edit", { expense });
});

// Update expense + refresh ledger entry
router.post("/:id/edit", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const { vendorName, expenseDate, amount, description } = req.body;

  const expense = await Expense.findByPk(req.params.id, {
    include: [Vendor, Attachment]
  });
  if (!expense) return res.status(404).send("Expense not found");

  let vendor = await Vendor.findOne({ where: { name: vendorName.trim() } });
  if (!vendor) {
    vendor = await Vendor.create({ name: vendorName.trim() });
  }

  expense.vendorId = vendor.id;
  expense.expenseDate = expenseDate;
  expense.amount = amount;
  expense.description = description;
  await expense.save();

  // Remove old ledger entries for this expense
  const txns = await Transaction.findAll({
    where: { referenceType: "EXPENSE", referenceId: expense.id }
  });
  for (const t of txns) {
    await t.destroy(); // CASCADE removes TransactionLines
  }

  // Recreate ledger entry with updated values
  await ledger.recordPaidExpense({
    expenseId: expense.id,
    date: expenseDate,
    amount: Number(amount),
    memo: description || `Edited expense with ${vendor.name}`
  });

  await AuditLog.create({
    userId: req.session.user.id,
    action: "UPDATE",
    entity: "EXPENSE",
    entityId: expense.id,
    details: `Edited expense $${amount} with ${vendor.name} on ${expenseDate}`
  });

  res.redirect("/expenses");
});

// Delete expense + remove ledger entry
router.post("/:id/delete", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const expense = await Expense.findByPk(req.params.id);
  if (!expense) return res.redirect("/expenses");

  const txns = await Transaction.findAll({
    where: { referenceType: "EXPENSE", referenceId: expense.id }
  });
  for (const t of txns) {
    await t.destroy();
  }

  await removeAttachments(expense.id);
  await expense.destroy();

  await AuditLog.create({
    userId: req.session.user.id,
    action: "DELETE",
    entity: "EXPENSE",
    entityId: expense.id,
    details: `Deleted expense ID ${expense.id}`
  });

  res.redirect("/expenses");
});

module.exports = router;
