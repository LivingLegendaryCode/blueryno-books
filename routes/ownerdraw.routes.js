// routes/ownerdraw.routes.js

const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { OwnerDraw, AuditLog } = require("../models");
const ledger = require("../services/ledgerService");

const router = express.Router();

// List all owner draws
router.get("/", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const draws = await OwnerDraw.findAll({
    order: [["drawDate", "DESC"]]
  });
  res.render("ownerdraw/list", { draws });
});

// New owner draw form
router.get("/new", requireAuth, requireRole(["OWNER", "ADMIN"]), (req, res) => {
  res.render("ownerdraw/new", { draw: null });
});

// Edit owner draw form
router.get("/edit/:id", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const draw = await OwnerDraw.findByPk(req.params.id);
  if (!draw) return res.status(404).send("Draw not found");
  res.render("ownerdraw/edit", { draw });
});

// Create owner draw + ledger entry
router.post("/", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const { drawDate, amount, notes } = req.body;

  const draw = await OwnerDraw.create({
    drawDate,
    amount,
    notes
  });

  await ledger.recordOwnerDraw({
    ownerDrawId: draw.id,
    date: drawDate,
    amount: Number(amount),
    memo: notes || "Owner draw"
  });

  await AuditLog.create({
    userId: req.session.user.id,
    action: "CREATE",
    entity: "OWNER_DRAW",
    entityId: draw.id,
    details: `Owner draw $${amount} on ${drawDate}`
  });

  res.redirect("/owner-draw");
});

// Update owner draw
router.post("/edit/:id", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const { drawDate, amount, notes } = req.body;
  const draw = await OwnerDraw.findByPk(req.params.id);
  if (!draw) return res.status(404).send("Draw not found");

  await draw.update({ drawDate, amount, notes });

  // Delete old ledger entries and record new ones
  const { Transaction } = require("../models");
  const oldTxns = await Transaction.findAll({
    where: { referenceType: "PAYMENT", referenceId: draw.id }
  });
  for (const txn of oldTxns) {
    await txn.destroy(); // Cascades to TransactionLine
  }

  await ledger.recordOwnerDraw({
    ownerDrawId: draw.id,
    date: drawDate,
    amount: Number(amount),
    memo: notes || "Owner draw (updated)"
  });

  await AuditLog.create({
    userId: req.session.user.id,
    action: "UPDATE",
    entity: "OWNER_DRAW",
    entityId: draw.id,
    details: `Updated owner draw to $${amount} on ${drawDate}`
  });

  res.redirect("/owner-draw");
});

// Delete owner draw
router.post("/delete/:id", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const draw = await OwnerDraw.findByPk(req.params.id);
  if (!draw) return res.status(404).send("Draw not found");

  // Delete ledger entries
  const { Transaction } = require("../models");
  const oldTxns = await Transaction.findAll({
    where: { referenceType: "PAYMENT", referenceId: draw.id }
  });
  for (const txn of oldTxns) {
    await txn.destroy();
  }

  await draw.destroy();

  await AuditLog.create({
    userId: req.session.user.id,
    action: "DELETE",
    entity: "OWNER_DRAW",
    entityId: req.params.id,
    details: `Deleted owner draw of $${draw.amount}`
  });

  res.redirect("/owner-draw");
});

module.exports = router;
