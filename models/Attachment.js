// models/Attachment.js

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

/**
 * Attachment
 * ----------
 * Stores receipts or other files tied to an Expense or Invoice.
 *
 * filePath is the URL we serve (e.g., "/uploads/12345.png").
 */
const Attachment = sequelize.define("Attachment", {
  fileName: {
    type: DataTypes.STRING,
    allowNull: false
  },
  filePath: {
    type: DataTypes.STRING,
    allowNull: false
  }
});

module.exports = Attachment;
