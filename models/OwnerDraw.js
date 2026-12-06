// models/OwnerDraw.js

const { DataTypes } = require("sequelize");
const db = require("../config/db");
const sequelize = db.sequelize || db;

/**
 * OwnerDraw
 * ---------
 * Records money taken out of the business by the owner.
 * Accounting: not an expense, reduces equity.
 */

const OwnerDraw = sequelize.define("OwnerDraw", {
  drawDate: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  amount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false
  },
  notes: {
    type: DataTypes.STRING,
    allowNull: true
  }
});

module.exports = OwnerDraw;
