// models/User.js

const { DataTypes } = require("sequelize");
const db = require("../config/db");
const sequelize = db.sequelize || db;

/**
 * User
 * ----
 * Application users for BlueRyno Books.
 * We store a bcrypt hash in `passwordHash`.
 */

const User = sequelize.define("User", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  passwordHash: {
    type: DataTypes.STRING,
    allowNull: false
  },
  role: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: "ADMIN" // OWNER / ADMIN
  }
}, {
  tableName: "Users"
});

module.exports = User;
