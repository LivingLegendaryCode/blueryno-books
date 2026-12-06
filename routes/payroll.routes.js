// routes/payroll.routes.js

const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { Employee, Paystub, AuditLog, Transaction } = require("../models");
const ledger = require("../services/ledgerService");

const router = express.Router();

// List paystubs, optionally filtered by employee
router.get("/", requireAuth, async (req, res) => {
  const { employeeId } = req.query;

  const where = {};
  if (employeeId) {
    where.employeeId = employeeId;
  }

  const paystubs = await Paystub.findAll({
    where,
    include: [Employee],
    order: [["payDate", "DESC"]]
  });

  const employees = await Employee.findAll({
    order: [["name", "ASC"]]
  });

  res.render("payroll/list", {
    paystubs,
    employees,
    selectedEmployeeId: employeeId || ""
  });
});

// New paystub form
router.get("/new", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const employees = await Employee.findAll({ order: [["name", "ASC"]] });
  res.render("payroll/new", { employees });
});

// Create paystub + ledger entry
router.post("/", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const { employeeName, role, payDate, grossPay, netPay, notes } = req.body;

  let employee = await Employee.findOne({ where: { name: employeeName.trim() } });
  if (!employee) {
    employee = await Employee.create({
      name: employeeName.trim(),
      role: role || null
    });
  }

  const paystub = await Paystub.create({
    employeeId: employee.id,
    payDate,
    grossPay,
    netPay,
    notes
  });

  await ledger.recordPayrollExpense({
    paystubId: paystub.id,
    date: payDate,
    amount: Number(netPay),
    memo: notes || `Payroll for ${employee.name}`
  });

  await AuditLog.create({
    userId: req.session.user.id,
    action: "CREATE",
    entity: "PAYSTUB",
    entityId: paystub.id,
    details: `Paystub for ${employee.name} $${netPay} on ${payDate}`
  });

  res.redirect(`/payroll/payslip/${paystub.id}`);
});

// Edit paystub form
router.get("/:id/edit", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const paystub = await Paystub.findByPk(req.params.id, { include: [Employee] });
  if (!paystub) return res.status(404).send("Paystub not found");

  res.render("payroll/edit", { paystub });
});

// Update paystub + refresh ledger entry
router.post("/:id/edit", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const { employeeName, role, payDate, grossPay, netPay, notes } = req.body;

  const paystub = await Paystub.findByPk(req.params.id, { include: [Employee] });
  if (!paystub) return res.status(404).send("Paystub not found");

  let employee = await Employee.findOne({ where: { name: employeeName.trim() } });
  if (!employee) {
    employee = await Employee.create({
      name: employeeName.trim(),
      role: role || null
    });
  }

  paystub.employeeId = employee.id;
  paystub.payDate = payDate;
  paystub.grossPay = grossPay;
  paystub.netPay = netPay;
  paystub.notes = notes;
  await paystub.save();

  // Remove old ledger entries for this paystub
  const txns = await Transaction.findAll({
    where: { referenceType: "PAYMENT", referenceId: paystub.id }
  });
  for (const t of txns) {
    await t.destroy();
  }

  // Recreate ledger entry with updated values
  await ledger.recordPayrollExpense({
    paystubId: paystub.id,
    date: payDate,
    amount: Number(netPay),
    memo: notes || `Edited payroll for ${employee.name}`
  });

  await AuditLog.create({
    userId: req.session.user.id,
    action: "UPDATE",
    entity: "PAYSTUB",
    entityId: paystub.id,
    details: `Edited paystub for ${employee.name} $${netPay} on ${payDate}`
  });

  res.redirect(`/payroll/payslip/${paystub.id}`);
});

// Delete paystub + ledger entry
router.post("/:id/delete", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const paystub = await Paystub.findByPk(req.params.id);
  if (!paystub) return res.redirect("/payroll");

  const txns = await Transaction.findAll({
    where: { referenceType: "PAYMENT", referenceId: paystub.id }
  });
  for (const t of txns) {
    await t.destroy();
  }

  await paystub.destroy();

  await AuditLog.create({
    userId: req.session.user.id,
    action: "DELETE",
    entity: "PAYSTUB",
    entityId: paystub.id,
    details: `Deleted paystub ID ${paystub.id}`
  });

  res.redirect("/payroll");
});

// View single paystub (printable)
router.get("/payslip/:id", requireAuth, async (req, res) => {
  const paystub = await Paystub.findByPk(req.params.id, { include: [Employee] });
  if (!paystub) return res.status(404).send("Paystub not found");

  res.render("payroll/payslip", { paystub });
});

module.exports = router;
