// models/Invoice.js

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

/**
 * Invoice
 * -------
 * A bill you send to a customer (for a fence job).
 *
 * Example:
 * - invoiceNo: BR-1001
 * - amount: 4500.00
 */
const Invoice = sequelize.define("Invoice", {
  invoiceNo: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  issuedDate: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  dueDate: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  amount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false
  },
  status: {
    type: DataTypes.ENUM("DRAFT", "SENT", "PARTIAL", "PAID"),
    allowNull: false,
    defaultValue: "DRAFT"
  }
});

module.exports = Invoice;
