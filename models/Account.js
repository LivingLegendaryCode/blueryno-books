const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

/**
 * Chart of Accounts
 * -----------------
 * This defines how money is categorized and how reports work.
 *
 * Types:
 * - ASSET: what the business owns (cash, bank, receivables)
 * - LIABILITY: what the business owes (payables)
 * - EQUITY: owner investment / retained earnings
 * - INCOME: revenue
 * - EXPENSE: costs
 */
module.exports = sequelize.define("Account", {
  code: { type: DataTypes.STRING, allowNull: false, unique: true },
  name: { type: DataTypes.STRING, allowNull: false },
  type: { type: DataTypes.ENUM("ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"), allowNull: false }
});
