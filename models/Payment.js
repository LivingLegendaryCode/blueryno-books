// models/Payment.js

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

/**
 * Payment
 * -------
 * Represents money moving in or out tied to an invoice or expense.
 *
 * For MVP:
 * - paymentDate: when the payment happened
 * - amount: how much was paid
 * - method: cash/check/transfer, etc.
 *
 * Relations (defined in models/index.js):
 * - payment belongsTo Invoice
 * - payment belongsTo Expense
 */
const Payment = sequelize.define("Payment", {
  paymentDate: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  amount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false
  },
  method: {
    type: DataTypes.STRING,
    allowNull: true // e.g., "cash", "check", "Zelle"
  }
});

module.exports = Payment;
