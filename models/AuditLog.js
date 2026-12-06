// models/AuditLog.js

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

/**
 * AuditLog
 * --------
 * Simple "who did what" log for internal tracking.
 *
 * Examples:
 * - action: "CREATE"
 *   entity: "EXPENSE"
 *   entityId: 12
 *   details: "Expense $300 on 2026-01-25"
 */
const AuditLog = sequelize.define("AuditLog", {
  action: {
    type: DataTypes.STRING,
    allowNull: false
  },
  entity: {
    type: DataTypes.STRING,
    allowNull: false
  },
  entityId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  details: {
    type: DataTypes.TEXT,
    allowNull: true
  }
});

module.exports = AuditLog;
