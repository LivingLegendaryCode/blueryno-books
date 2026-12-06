// models/index.js

// Get the Sequelize instance (DB connection)
const db = require("../config/db");
const sequelize = db.sequelize || db;

// Import models
const User = require("./User");
const Account = require("./Account");
const Transaction = require("./Transaction");
const TransactionLine = require("./TransactionLine");
const Vendor = require("./Vendor");
const Customer = require("./Customer");
const Expense = require("./Expense");
const Invoice = require("./Invoice");
const Payment = require("./Payment");
const Attachment = require("./Attachment");
const AuditLog = require("./AuditLog");
const Employee = require("./Employee");
const Paystub = require("./Paystub");
const OwnerDraw = require("./OwnerDraw");

// --- Relationships ---

// Ledger core
Transaction.hasMany(TransactionLine, {
  foreignKey: "transactionId",
  onDelete: "CASCADE"
});
TransactionLine.belongsTo(Transaction, { foreignKey: "transactionId" });

Account.hasMany(TransactionLine, { foreignKey: "accountId" });
TransactionLine.belongsTo(Account, { foreignKey: "accountId" });

// Business objects
Vendor.hasMany(Expense, { foreignKey: "vendorId" });
Expense.belongsTo(Vendor, { foreignKey: "vendorId" });

Customer.hasMany(Invoice, { foreignKey: "customerId" });
Invoice.belongsTo(Customer, { foreignKey: "customerId" });

// Payments
Invoice.hasMany(Payment, { foreignKey: "invoiceId" });
Payment.belongsTo(Invoice, { foreignKey: "invoiceId" });

Expense.hasMany(Payment, { foreignKey: "expenseId" });
Payment.belongsTo(Expense, { foreignKey: "expenseId" });

// Attachments
Expense.hasMany(Attachment, { foreignKey: "expenseId" });
Attachment.belongsTo(Expense, { foreignKey: "expenseId" });

Invoice.hasMany(Attachment, { foreignKey: "invoiceId" });
Attachment.belongsTo(Invoice, { foreignKey: "invoiceId" });

// Audit logs
User.hasMany(AuditLog, { foreignKey: "userId" });
AuditLog.belongsTo(User, { foreignKey: "userId" });

// Payroll
Employee.hasMany(Paystub, { foreignKey: "employeeId" });
Paystub.belongsTo(Employee, { foreignKey: "employeeId" });

// OwnerDraw has no special relations (we link via AuditLog + ledger)

// --- Seed helper ---

async function seedIfRequested(argv) {
  const shouldSeed = argv.includes("--seed");
  if (!shouldSeed) return;

  const bcrypt = require("bcryptjs");

  const email = process.env.DEMO_EMAIL || 'owner@example.com';
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 12) throw new Error('Set DEMO_PASSWORD to at least 12 characters before seeding.');
  const [owner, created] = await User.findOrCreate({where:{email},defaults:{name:'Demo Owner',email,passwordHash:await bcrypt.hash(password,12),role:'OWNER'}});
  // Existing passwords are never reset by seeding.

  // If this is a fresh DB, create full chart of accounts
  const acctCount = await Account.count();
  if (acctCount === 0) {
    await Account.bulkCreate([
      // Assets
      { code: "1000", name: "Cash", type: "ASSET" },
      { code: "1010", name: "Bank Checking", type: "ASSET" },
      { code: "1200", name: "Accounts Receivable", type: "ASSET" },

      // Liabilities
      { code: "2000", name: "Accounts Payable", type: "LIABILITY" },

      // Equity
      { code: "3000", name: "Owner's Equity", type: "EQUITY" },

      // Income
      { code: "4000", name: "Fencing Revenue", type: "INCOME" },

      // Expenses
      { code: "5000", name: "Materials & Supplies", type: "EXPENSE" },
      { code: "5010", name: "Tools & Equipment", type: "EXPENSE" },
      { code: "5020", name: "Fuel", type: "EXPENSE" },
      { code: "5030", name: "Vehicle Maintenance", type: "EXPENSE" },
      { code: "5040", name: "Subcontractors", type: "EXPENSE" },
      { code: "5050", name: "Marketing", type: "EXPENSE" },
      { code: "5060", name: "Insurance", type: "EXPENSE" }
      // 5070 will be ensured below even if DB isn't fresh
    ]);
  }

  // ✅ ALWAYS ensure Payroll & Wages (5070) exists
  await Account.findOrCreate({
    where: { code: "5070" },
    defaults: {
      name: "Payroll & Wages",
      type: "EXPENSE"
    }
  });

  // ✅ ALWAYS ensure Owner's Draw (3100) exists
  await Account.findOrCreate({
    where: { code: "3100" },
    defaults: {
      name: "Owner's Draw",
      type: "EQUITY"
    }
  });

  console.log("✅ Seed complete: Demo account and chart of accounts ensured.");
}

module.exports = {
  sequelize,
  User,
  Account,
  Transaction,
  TransactionLine,
  Vendor,
  Customer,
  Expense,
  Invoice,
  Payment,
  Attachment,
  AuditLog,
  Employee,
  Paystub,
  OwnerDraw,
  seedIfRequested
};
