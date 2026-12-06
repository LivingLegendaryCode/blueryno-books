// models/TransactionLine.js

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

/**
 * TransactionLine (journal line)
 * ------------------------------
 * Double-entry accounting line item.
 * Each line belongs to:
 * - a Transaction (header)
 * - an Account (chart of accounts)
 *
 * Exactly one of debit/credit should be > 0 on each line.
 */
const TransactionLine = sequelize.define("TransactionLine", {
  debit: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.0
  },
  credit: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.0
  }
});

module.exports = TransactionLine;
