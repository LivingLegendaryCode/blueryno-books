// models/Employee.js

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

/**
 * Employee
 * --------
 * Represents someone you pay (installer, helper, etc.).
 */
const Employee = sequelize.define("Employee", {
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  role: {
    type: DataTypes.STRING,
    allowNull: true // e.g., "Installer", "Helper"
  },
  active: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true
  }
});

module.exports = Employee;
