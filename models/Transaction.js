// models/Transaction.js

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

/**
 * Transaction (journal header)
 * ----------------------------
 * Represents a single accounting event (expense, invoice, payment, etc.).
 * Each Transaction will have multiple TransactionLine rows (debits/credits).
 */
const Transaction = sequelize.define("Transaction", {
  txnDate: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  memo: {
    type: DataTypes.STRING,
    allowNull: true
  },
  referenceType: {
    type: DataTypes.ENUM("EXPENSE", "INVOICE", "PAYMENT"),
    allowNull: false
  },
  referenceId: {
    type: DataTypes.INTEGER,
    allowNull: false
  }
});

module.exports = Transaction;
