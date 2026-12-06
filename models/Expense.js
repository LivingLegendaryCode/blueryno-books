// models/Expense.js

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

/**
 * Expense
 * -------
 * A business expense record (e.g., $300 at Home Depot).
 *
 * IMPORTANT:
 * - This holds the "business view" of the expense.
 * - The actual accounting impact (debits/credits) is stored
 *   in the ledger tables: Transaction + TransactionLine.
 */
const Expense = sequelize.define("Expense", {
  expenseDate: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  amount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false
  },
  description: {
    type: DataTypes.STRING,
    allowNull: true
  },
  status: {
    type: DataTypes.ENUM("PAID", "UNPAID"),
    allowNull: false,
    defaultValue: "PAID"
  }
});

module.exports = Expense;
