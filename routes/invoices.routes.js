// routes/invoices.routes.js

const express = require("express");

const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");

const { Invoice, Customer, AuditLog, Transaction } = require("../models");
const ledger = require("../services/ledgerService");

const router = express.Router();

// List all invoices
router.get("/", requireAuth, async (req, res) => {
  const invoices = await Invoice.findAll({
    include: [Customer],
    order: [["issuedDate", "DESC"]]
  });
  res.render("invoices/list", { invoices });
});

// New invoice form
router.get("/new", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const customers = await Customer.findAll({ order: [["name", "ASC"]] });
  res.render("invoices/new", { customers });
});

// Create invoice + ledger entry (status defaults to SENT)
router.post("/", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const { customerName, invoiceNo, issuedDate, dueDate, amount } = req.body;

  let customer = await Customer.findOne({ where: { name: customerName.trim() } });
  if (!customer) {
    customer = await Customer.create({ name: customerName.trim() });
  }

  const invoice = await Invoice.create({
    customerId: customer.id,
    invoiceNo,
    issuedDate,
    dueDate: dueDate || null,
    amount,
    status: "SENT"
  });

  await ledger.recordInvoiceIssued({
    invoiceId: invoice.id,
    date: issuedDate,
    amount: Number(amount),
    memo: `Invoice ${invoiceNo}`
  });

  await AuditLog.create({
    userId: req.session.user.id,
    action: "CREATE",
    entity: "INVOICE",
    entityId: invoice.id,
    details: `Invoice ${invoiceNo} $${amount}`
  });

  res.redirect(`/invoices/${invoice.id}`);
});

// Edit invoice form
router.get("/:id/edit", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const invoice = await Invoice.findByPk(req.params.id, { include: [Customer] });
  if (!invoice) return res.status(404).send("Invoice not found");

  res.render("invoices/edit", { invoice });
});

// Update invoice (and refresh ledger entry based on status)
router.post("/:id/edit", requireAuth, requireRole(["OWNER", "ADMIN"]), async (req, res) => {
  const { customerName, invoiceNo, issuedDate, dueDate, amount, status } = req.body;

  const invoice = await Invoice.findByPk(req.params.id, { include: [Customer] });
  if (!invoice) return res.status(404).send("Invoice not found");

  // Update or create customer
  let customer = await Customer.findOne({ where: { name: customerName.trim() } });
  if (!customer) {
    customer = await Customer.create({ name: customerName.trim() });
  }

  invoice.customerId = customer.id;
  invoice.invoiceNo = invoiceNo;
  invoice.issuedDate = issuedDate;
  invoice.dueDate = dueDate || null;
  invoice.amount = amount;
  invoice.status = status || invoice.status;
  await invoice.save();

  // Remove old ledger entries for this invoice
  const txns = await Transaction.findAll({
    where: { referenceType: "INVOICE", referenceId: invoice.id }
  });
  for (const t of txns) {
    await t.destroy(); // removes TransactionLines via CASCADE
  }

  // Only recreate ledger entry if NOT a draft
  if (invoice.status !== "DRAFT") {
    await ledger.recordInvoiceIssued({
      invoiceId: invoice.id,
      date: issuedDate,
      amount: Number(amount),
      memo: `Invoice ${invoiceNo} (${invoice.status})`
    });
  }

  await AuditLog.create({
    userId: req.session.user.id,
    action: "UPDATE",
    entity: "INVOICE",
    entityId: invoice.id,
    details: `Edited invoice ${invoiceNo} $${amount}, status ${invoice.status}`
  });

  res.redirect(`/invoices/${invoice.id}`);
});

// View a single invoice (printable page)
router.get("/:id", requireAuth, async (req, res) => {
  const invoice = await Invoice.findByPk(req.params.id, {
    include: [Customer]
  });

  if (!invoice) return res.status(404).send("Invoice not found");

  res.render("invoices/show", { invoice });
});

// List all invoices for a single customer (printable)
router.get("/customer/:customerId", requireAuth, async (req, res) => {
  const customer = await Customer.findByPk(req.params.customerId);
  if (!customer) return res.status(404).send("Customer not found");

  const invoices = await Invoice.findAll({
    where: { customerId: customer.id },
    order: [["issuedDate", "DESC"]]
  });

  const totalInvoiced = invoices.reduce((sum, i) => sum + Number(i.amount || 0), 0);
  const totalUnpaid = invoices
    .filter(i => i.status !== "PAID")
    .reduce((sum, i) => sum + Number(i.amount || 0), 0);

  res.render("invoices/customer_invoices", { customer, invoices, totalInvoiced, totalUnpaid });
});

module.exports = router;
