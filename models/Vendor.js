// models/Vendor.js

const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

/**
 * Vendor
 * ------
 * Represents a company or person you pay money to
 * (Home Depot, Lowe's, steel supplier, etc.).
 *
 * For BlueRyno Fencing, this will usually be where you
 * buy materials, tools, or services.
 */
const Vendor = sequelize.define("Vendor", {
  name: {
    type: DataTypes.STRING,
    allowNull: false
  }
});

module.exports = Vendor;
