// models/Paystub.js

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

/**
 * Paystub
 * -------
 * One pay record for an employee.
 * Used to display/print their pay stub.
 */
const Paystub = sequelize.define("Paystub", {
  payDate: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  grossPay: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false
  },
  netPay: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false
  },
  notes: {
    type: DataTypes.STRING,
    allowNull: true
  }
});

module.exports = Paystub;
