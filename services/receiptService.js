const fs = require("fs");
const path = require("path");

const dataFile = path.resolve("./data/receipts.json");

function readAll() {
  if (!fs.existsSync(dataFile)) return [];
  try {
    const raw = fs.readFileSync(dataFile, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_err) {
    return [];
  }
}

function writeAll(list) {
  fs.writeFileSync(dataFile, JSON.stringify(list, null, 2), "utf8");
}

function addReceipt(receipt) {
  const list = readAll();
  list.unshift(receipt);
  writeAll(list);
  return receipt;
}

function deleteReceipt(id) {
  const list = readAll();
  const index = list.findIndex((r) => r.id === id);
  if (index === -1) return null;
  const [removed] = list.splice(index, 1);
  writeAll(list);
  return removed;
}

function listReceipts(limit = 10) {
  const list = readAll();
  return list.slice(0, limit);
}

module.exports = { addReceipt, deleteReceipt, listReceipts };
