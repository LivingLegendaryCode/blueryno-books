// models/Customer.js

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

/**
 * Customer
 * --------
 * Represents someone you send an invoice to
 * (the person or business that hires BlueRyno).
 */
const Customer = sequelize.define("Customer", {
  name: {
    type: DataTypes.STRING,
    allowNull: false
  }
});

module.exports = Customer;
