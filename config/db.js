// config/db.js

/**
 * Database configuration
 * ----------------------
 * Uses SQLite for a simple, file-based local database.
 * For BlueRyno Books, this means:
 * - No separate DB server to install
 * - Easy backups (just copy the .sqlite file)
 */

const { Sequelize } = require("sequelize");
const path = require("path");

const sqlitePath = process.env.SQLITE_PATH || "./data/bluaryno.sqlite";

const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: path.resolve(sqlitePath),
  logging: false // change to console.log to see SQL while debugging
});

module.exports = { sequelize };
